#!/usr/bin/env python3
"""CV analizi: puan dökümü, ATS Röntgeni (okunan metin ve alanlar) ve gizlilik taraması.

Web sitesi bunu Pyodide ile çalıştırır; sonuç JSON'a çevrilebilir bir sözlüktür.
Kullanım: python tools/analyze.py cv.(md|txt|pdf|docx) [ilan.txt]
Puan bu aracın kurallarına göre bir tahmindir; gerçek ATS'lerin ortak bir puanı yoktur.
"""
import json
import re
import sys
import unicodedata
import zipfile
from datetime import date
from pathlib import Path

import ats_check
from ats_check import fold, lower_tr

CATEGORIES = {"okunabilirlik": ("Okunabilirlik", 0.4), "yapi": ("Yapı", 0.3), "icerik": ("İçerik gücü", 0.3)}
CRITICAL_CAP = 49  # kritik sorun varken genel puan bunu geçemez

# ats_check uyarıları: mesajda geçen parça → (kategori, kesilen puan, düzeltme)
STRUCTURE_RULES = [
    ("E-posta adresi", "okunabilirlik", 40, "E-postanı sayfanın gövdesine, en üste düz metin olarak yaz."),
    ("Telefon numarası", "okunabilirlik", 30, "Telefonunu iletişim satırına ekle."),  # İK önce telefonla arar
    ("Tablo var", "okunabilirlik", 35, "Tabloyu kaldır; bilgileri tek sütunda alt alta yaz."),
    ("tablo var", "okunabilirlik", 35, "Tabloyu kaldır; bilgileri tek sütunda alt alta yaz."),
    ("Görsel var", "okunabilirlik", 20, "Görseli kaldır; içindeki bilgiyi metin olarak yaz."),
    ("görsel/şekil", "okunabilirlik", 20, "Görsel ve şekilleri kaldır; içindeki bilgiyi metin olarak yaz."),
    ("başlığı bulunamadı", "yapi", 25, "Standart başlık kullan: İş Deneyimi, Eğitim, Yetenekler."),
    ("Süslü simgeler", "yapi", 10, "Sade '-' madde işareti kullan; yıldız veya daireyle seviye gösterme."),
    ("sayfa; en fazla", "yapi", 15, "En az ilgili deneyimleri kısaltarak 2 sayfaya indir."),
    ("Çok uzun", "yapi", 15, "Metni kısalt."),
    ("Çok kısa", "icerik", 30, "Deneyim maddeleri, yetenekler ve eğitim bilgisi ekle."),
    ("uzun tireyle", "yapi", 8, "Tarih aralıklarında düz tire (-) kullan."),
    ("yalnız kalmış", "yapi", 8, "Başlığı sonraki sayfaya taşı."),
    ("sayfa tarih içeren", "yapi", 5, "PDF'i açıp sayfa geçişini kontrol et."),
    ("ortasında başlıyor", "yapi", 5, "PDF'i açıp sayfa geçişini kontrol et."),
    ("neredeyse boş", "yapi", 8, "Metni kısaltıp sayfa sayısını azalt."),
]

HEADINGS = [  # (tür, başlıkta aranan ifadeler) — sıra önemli
    ("ozet", ["özet", "summary", "profil", "profile", "hakkımda", "about me", "kariyer hedefi", "objective"]),
    ("deneyim", ats_check.SECTIONS["Deneyim"]),
    ("egitim", ats_check.SECTIONS["Eğitim"]),
    ("yetenek", ats_check.SECTIONS["Yetenekler"]),
    ("sertifika", ["sertifika", "certific", "kurslar", "courses"]),
    ("proje", ["projeler", "projects"]),  # tekil "proje" unvanları da yakalar: "Proje Takım Lideri"
    ("dil", ["diller", "yabancı dil", "languages"]),
    ("referans", ["referans", "reference"]),
    ("diger", ["ek bilgi", "additional", "ilgi alan", "hobi", "interests", "gönüllü", "volunteer", "ödül", "award", "iletişim", "contact"]),
]

_MONTH = (r"(?:ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık|"
          r"january|february|march|april|may|june|july|august|september|october|november|december|"
          r"jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\.?")
_POINT = rf"(?:(?:{_MONTH}\s+)|(?:\d{{1,2}}[./]))?(?:19|20)\d{{2}}"
_PRESENT = r"günümüz|halen|h[aâ]l[aâ] çalışıyorum|devam(?: ediyor)?|present|current|now"  # "Hala çalışıyorum": Kariyer.net
DATE_RANGE = re.compile(rf"{_POINT}\s*[-–—]\s*(?:{_POINT}|{_PRESENT})", re.I)

# Uzunluklar sınırlı ve alan adı parçaları noktayla ayrık: uzun satırlarda geri izleme patlamaz.
EMAIL = re.compile(r"(?<![\w.+-])[\w.+-]{1,64}@[\w-]{1,63}(?:\.[\w-]{1,63}){1,8}")
PHONE = re.compile(r"(?<![\w.])\+?\(?\d[\d ().\-]{8,}\d(?!\w)")
LINK = re.compile(r"(?:https?://|www\.)[^\s|,]+|(?:linkedin\.com|github\.com|gitlab\.com|behance\.net)/[^\s|,]+", re.I)
BULLET = re.compile(r"^\s*(?:[-•*▪►●◦‣]|\d{1,2}[.)])\s+")

WEAK_STARTS = ["sorumluydum", "sorumlu oldum", "görevliydim", "yardımcı oldum", "yardım ettim", "destek verdim",
               "responsible for", "duties included", "helped", "assisted", "worked on", "involved in"]
WEAK_ANYWHERE = ["den sorumlu", "dan sorumlu", "ten sorumlu", "tan sorumlu"]
CLICHES = ["takım oyuncusu", "takım çalışmasına yatkın", "dinamik", "sonuç odaklı", "çözüm odaklı", "detay odaklı",
           "kendini geliştirmeye açık", "team player", "hard-working", "hardworking", "results-driven",
           "detail-oriented", "self-motivated", "go-getter"]


def clean(line: str) -> str:
    """Markdown işaretlerini atar (alan ayıklama için)."""
    return re.sub(r"^\s*#{1,6}\s+", "", line).replace("**", "").strip()


def norm(text: str) -> str:
    return fold(lower_tr(text))


def finding(category, severity, message, fix, points=0, lines=()):
    return {"category": category, "severity": severity, "message": message, "fix": fix,
            "points": points, "lines": list(lines)}


def heading_kind(line: str) -> str | None:
    if BULLET.match(line):
        return None
    raw = clean(line).rstrip(" :")
    text = ats_check.unspace(raw)
    if not text or len(text.split()) > 4 or re.search(r"[\d@|,.:()—]", text):
        return None
    low = norm(text)
    for kind, keys in HEADINGS:
        if any((norm(k) if text == raw else norm(k).replace(" ", "")) in low for k in keys):
            return kind
    return None


def parse_fields(lines: list[str]) -> dict:
    """Basit kurallarla ad, iletişim, bölümler ve deneyim kayıtları. Satır numaraları 1'den başlar."""
    text = "\n".join(clean(l) for l in lines)
    fields = {"name": None, "email": None, "phone": None, "links": [], "sections": [], "experiences": []}

    # PDF'te alt bilgideki sayfa numarası ("1 / 5") metnin başına düşebilir.
    page_no = r"\s*\d{1,2}\s*/\s*\d{1,2}\s*"
    first = next((clean(l) for l in lines if l.strip() and not re.fullmatch(page_no, l)), "")
    if 2 <= len(first.split()) <= 5 and not re.search(r"[\d@|:/]", first) and not heading_kind(first):
        fields["name"] = first
    if m := EMAIL.search(text):
        fields["email"] = m.group()
    for line in text.splitlines():
        m = PHONE.search(DATE_RANGE.sub(" ", line))
        if m and 10 <= len(re.sub(r"\D", "", m.group())) <= 15:
            fields["phone"] = m.group().strip()
            break
    fields["links"] = list(dict.fromkeys(m.group().rstrip(".);") for m in LINK.finditer(text)))

    for i, line in enumerate(lines, 1):
        if kind := heading_kind(line):
            if fields["sections"]:
                fields["sections"][-1]["end"] = i - 1
            fields["sections"].append({"kind": kind, "title": clean(line).rstrip(" :"), "start": i, "end": len(lines)})

    for sec in fields["sections"]:
        if sec["kind"] != "deneyim":
            continue
        for i in range(sec["start"] + 1, sec["end"] + 1):
            line = clean(lines[i - 1])
            m = DATE_RANGE.search(line)
            if not m and i < sec["end"]:  # PDF'te aralık iki satıra bölünebilir: "... Aralık" / "2021"
                joined = f"{line} {clean(lines[i])}"
                m = DATE_RANGE.search(joined)
                if m and m.start() < len(line) < m.end():
                    line = joined
                else:
                    m = None
            if not m or BULLET.match(lines[i - 1]):
                continue
            title = (line[:m.start()] + line[m.end():]).strip(" |,()-–—")
            title_line = None
            if not title:  # unvan tarihten önceki satırda
                for j in range(i - 1, sec["start"], -1):
                    if clean(lines[j - 1]):
                        title, title_line = clean(lines[j - 1]), j
                        break
            fields["experiences"].append({"title": title, "date": m.group(), "line": i, "titleLine": title_line})
    return fields


def experience_bullets(lines: list[str], fields: dict) -> list[tuple[str, list[int]]]:
    """Deneyim bölümündeki maddeler. PDF'te madde işareti kaybolabildiği için kayan satırlar birleştirilir."""
    skip = {e["line"] for e in fields["experiences"]} | {e["titleLine"] for e in fields["experiences"]}
    out: list[tuple[str, list[int]]] = []
    for sec in fields["sections"]:
        if sec["kind"] != "deneyim":
            continue
        open_item, prev_len = False, 0
        for i in range(sec["start"] + 1, sec["end"] + 1):
            raw = lines[i - 1].strip()
            if i in skip or not raw or raw.startswith("#") or raw.startswith("**"):
                open_item = False
                continue
            marked = bool(BULLET.match(raw))
            body = clean(BULLET.sub("", raw))
            wrapped = open_item and not marked and (
                body[:1].islower() or (prev_len > 70 and not out[-1][0].endswith((".", "!", "?"))))
            if wrapped:
                out[-1] = (out[-1][0] + " " + body, out[-1][1] + [i])
            else:
                out.append((body, [i]))
                open_item = True
            prev_len = len(raw)
    # işaretsiz kısa satırlar (şirket adı, şehir) madde sayılmaz
    return [(t, n) for t, n in out if BULLET.match(lines[n[0] - 1].strip()) or len(t.split()) >= 6]


_MONTH_NO = {k: i for i, ks in enumerate(
    ["oca jan", "şub feb", "mar", "nis apr", "may", "haz jun", "tem jul", "ağu aug", "eyl sep", "eki oct", "kas nov", "ara dec"], 1)
    for k in ks.split()}
GAP_MONTHS = 6  # bundan uzun boşluk İK'nın dikkatini çeker


def month_index(point: str, is_end: bool) -> int | None:
    """'03/2022', 'Mart 2020', '2019', 'Günümüz' → yıl*12+ay. Ayı yazılmamışsa başlangıç Ocak, bitiş Aralık sayılır."""
    low = lower_tr(point.strip(" ."))
    if re.fullmatch(_PRESENT, low):
        today = date.today()
        return today.year * 12 + today.month - 1
    if not (y := re.search(r"(?:19|20)\d{2}", low)):
        return None
    month = None
    if m := re.match(r"(\d{1,2})[./]", low):
        month = int(m.group(1)) if 1 <= int(m.group(1)) <= 12 else None
    elif m := re.match(r"([a-zçğıöşü]{3})", low):
        month = _MONTH_NO.get(m.group(1))
    return int(y.group()) * 12 + ((month or (12 if is_end else 1)) - 1)


def date_findings(fields: dict) -> list[dict]:
    spans, reversed_lines = [], []
    for e in fields["experiences"]:
        parts = re.split(r"\s*[-–—]\s*", e["date"], maxsplit=1)
        if len(parts) != 2:
            continue
        start, end = month_index(parts[0], False), month_index(parts[1], True)
        if start is None or end is None:
            continue
        if end < start:
            reversed_lines.append(e["line"])
        else:
            spans.append((start, end, e["line"]))
    out = []
    if reversed_lines:
        out.append(finding("yapi", "minor", f"{len(reversed_lines)} deneyimde bitiş tarihi başlangıçtan önce.",
                           "Tarihleri kontrol et: önce başlangıç, sonra bitiş (03/2022 - 08/2024).", 8, reversed_lines))
    gaps, latest_end = [], None
    for start, end, line in sorted(spans):
        if latest_end is not None and start - latest_end - 1 > GAP_MONTHS:
            gaps.append((start - latest_end - 1, line))
        latest_end = end if latest_end is None else max(latest_end, end)
    if gaps:
        out.append(finding("icerik", "minor",
                           f"Deneyimler arasında {len(gaps)} boşluk var (en uzunu {max(g for g, _ in gaps)} ay).",
                           f"{GAP_MONTHS} aydan uzun boşluklar İK'nın dikkatini çeker; eğitim, askerlik, serbest çalışma gibi "
                           "bir açıklaman varsa kısa bir satırla yaz.", 5, [n for _, n in gaps]))
    return out


def has_number(text: str) -> bool:
    return bool(re.search(r"\d", re.sub(r"\b(?:19|20)\d{2}\b", "", text)))


def content_findings(lines: list[str], fields: dict) -> list[dict]:
    out = []
    kinds = {s["kind"] for s in fields["sections"]}
    if "ozet" not in kinds:
        out.append(finding("icerik", "minor", "Özet bölümü bulunamadı.",
                           "En üste hedef rolünü ve en güçlü yanlarını anlatan 2-3 cümlelik bir Özet ekle.", 10))

    bullets = experience_bullets(lines, fields)
    out += date_findings(fields)
    if "deneyim" in kinds:
        if len(bullets) < 3:
            out.append(finding("icerik", "minor", f"Deneyim bölümünde {len(bullets)} madde okunabildi.",
                               "Her rol için ne yaptığını ve sonucunu anlatan 3-6 madde yaz.", 25))
        else:
            plain = [(t, n) for t, n in bullets if not has_number(t)]
            share = len(plain) / len(bullets)
            if share > 0.5:
                nums = [x for _, n in plain for x in n]
                out.append(finding(
                    "icerik", "minor", f"{len(bullets)} deneyim maddesinin {len(plain)} tanesinde sayı yok.",
                    "Gerçek rakamların varsa ekle: kaç kişi, ne kadar süre, yüzde kaç? Rakamın yoksa uydurma.",
                    round(40 * (share - 0.5) / 0.5) + 5, nums))

        weak = [(t, n) for t, n in bullets
                if any(norm(t).startswith(norm(w)) for w in WEAK_STARTS) or any(norm(w) in norm(t) for w in WEAK_ANYWHERE)]
        if weak:
            out.append(finding("icerik", "minor", f"{len(weak)} madde görev anlatıyor, yaptığını veya sonucu göstermiyor.",
                               "'...den sorumluydum' yerine yaptığın işi ve sonucunu yaz.",
                               min(20, 7 * len(weak)), [x for _, n in weak for x in n]))
        long = [(t, n) for t, n in bullets if len(t.split()) > 35]
        if long:
            out.append(finding("icerik", "minor", f"{len(long)} madde 35 kelimeden uzun.",
                               "Maddeyi bölerek veya kısaltarak 1-2 satıra indir.",
                               min(15, 5 * len(long)), [x for _, n in long for x in n]))

    hits, nums = [], []
    for i, line in enumerate(lines, 1):
        found = [c for c in CLICHES if re.search(rf"(?<!\w){re.escape(norm(c))}(?!\w)", norm(line))]
        if found:
            hits += found
            nums.append(i)
    if hits:
        hits = list(dict.fromkeys(hits))
        out.append(finding("icerik", "minor", "Klişe ifadeler: " + ", ".join(hits) + ".",
                           "İfadeyi silip o özelliği gösteren somut bir örnek yaz.", min(15, 5 * len(hits)), nums))
    return out


# ---------- Sayfa düzeni ----------

def column_pages(items: list) -> list[int]:
    """items: [[sayfa, x, y, genişlik, sayfa_genişliği, metin], ...] (PDF koordinatı, y yukarı doğru artar).
    Sayfanın ortasında hiçbir metnin aşmadığı bir boşluk ve sağında yoğun metin varsa sütunlu düzen sayılır.
    Sağa yaslı tarihler az karakterli olduğu için sayılmaz. Yaklaşık bir kontroldür."""
    pages: dict[int, list] = {}
    for it in items:
        if str(it[5]).strip():
            pages.setdefault(it[0], []).append(it)
    flagged = []
    for page, its in sorted(pages.items()):
        width = its[0][4]
        total = sum(len(i[5]) for i in its)
        for step in range(28, 73, 2):
            gx = width * step / 100
            right = [i for i in its if i[1] >= gx]
            left = [i for i in its if i[1] + i[3] <= gx]
            crossing = [i for i in its if i[1] < gx < i[1] + i[3]]
            if not right or not left:
                continue
            lo, hi = min(i[2] for i in right), max(i[2] for i in right)
            beside_left = [i for i in left if lo <= i[2] <= hi]
            beside_cross = [i for i in crossing if lo <= i[2] <= hi]
            if (not beside_cross
                    and len({round(i[2] / 4) for i in right}) >= 8
                    and len({round(i[2] / 4) for i in beside_left}) >= 8
                    and sum(len(i[5]) for i in right) >= 0.15 * total):
                flagged.append(page)
                break
    return flagged


def docx_header_only(path: str, body: str) -> list[dict]:
    remaining = ats_check.MAX_DOCX_XML_BYTES
    parts: list[str] = []
    with zipfile.ZipFile(path) as z:
        for n in z.namelist():
            if not re.match(r"word/(header|footer)\d*\.xml$", n):
                continue
            chunk = ats_check.read_zip_xml(z, n, limit=remaining)
            remaining -= len(chunk.encode("utf-8"))
            if remaining < 0:
                raise ValueError("DOCX içeriği çok büyük (10 MB sınırı aşıldı).")
            parts.append(chunk)
    xml = "".join(parts)
    head = unicodedata.normalize("NFC", re.sub(r"<[^>]+>", "", re.sub(r"</w:p>", "\n", xml)))
    out = []
    for label, pattern in (("E-posta", EMAIL), ("Telefon", PHONE)):
        if pattern.search(head) and not pattern.search(body):
            out.append(finding("okunabilirlik", "critical",
                               f"{label} yalnızca Word üst/alt bilgisinde; bazı sistemler burayı okumaz.",
                               "İletişim bilgisini sayfanın gövdesine taşı.", 30))
    return out


# ---------- Gizlilik ----------

def valid_tckn(s: str) -> bool:
    d = [int(c) for c in s]
    return len(d) == 11 and d[0] != 0 and (sum(d[0:9:2]) * 7 - sum(d[1:8:2])) % 10 == d[9] and sum(d[:10]) % 10 == d[10]


def mask(s: str) -> str:
    return s[:3] + "*" * max(0, len(s) - 5) + s[-2:]


def privacy_scan(lines: list[str], fields: dict) -> list[dict]:
    """Paylaşmadan önce gözden geçirilecek kişisel bilgiler. Puanı etkilemez; ülkeye ve ilana göre karar kullanıcınındır."""
    found: dict[str, dict] = {}

    def add(key, label, advice, line, sample=""):
        item = found.setdefault(key, {"label": label, "advice": advice, "lines": [], "sample": sample})
        if line not in item["lines"]:
            item["lines"].append(line)

    refs = {i for s in fields["sections"] if s["kind"] == "referans" for i in range(s["start"], s["end"] + 1)}
    for i, line in enumerate(lines, 1):
        low = norm(clean(line))
        for m in re.finditer(r"(?<!\d)\d{11}(?!\d)", line):
            if valid_tckn(m.group()):
                add("tckn", "TC kimlik numarası", "CV'de gerekmez; mutlaka çıkar.", i, mask(m.group()))
        if m := re.search(r"\bTR\d{2}(?: ?\d{4}){5} ?\d{2}\b", line):
            add("iban", "IBAN", "CV'de gerekmez; mutlaka çıkar.", i, mask(m.group()))
        if re.search(norm(r"doğum (tarihi|yılı|yeri)|d\. ?tarihi|date of birth|birth ?date|\bdob\b"), low):
            add("dogum", "Doğum bilgisi", "İlan veya ülke özellikle istemiyorsa çıkar.", i)
        if re.search(norm(r"medeni (hal|durum)|marital status"), low):
            add("medeni", "Medeni hal", "İşe alımla ilgisi yoktur; çıkar.", i)
        if re.search(norm(r"\b((mah|sok|sk|cad|cd|apt)\.|(mahallesi|sokak|sokağı|caddesi|apartmanı)\b).*\d|\b(daire|kapı no)\b ?:? ?\d"), low):
            add("adres", "Açık ev adresi", "Şehir ve ülke yeterli.", i)
        if i in refs and (PHONE.search(DATE_RANGE.sub(" ", line)) or EMAIL.search(line)):
            add("referans", "Referans kişinin iletişim bilgisi",
                "Üçüncü kişinin bilgisi; istenince ayrıca paylaş.", i)
    return list(found.values())


# ---------- Ana analiz ----------

def analyze(path: str, job: str = "", items: list | None = None) -> dict:
    cv, pages, extra = ats_check.load(path)
    ext = Path(path).suffix.lower()
    lines = cv.replace("\f", "\n").split("\n")
    fields = parse_fields(lines)
    findings: list[dict] = []
    unreadable = len(cv.split()) < 20

    if unreadable:
        findings.append(finding("okunabilirlik", "critical", "Dosyadan metin okunamadı (neredeyse boş).",
                                "Taranmış veya resim olan CV'yi ATS okuyamaz; metni seçilebilen PDF veya DOCX üret.", 100))
    else:
        warns = extra + ats_check.structure_warnings(cv, pages) + ats_check.date_dash_warnings(cv) \
            + ats_check.layout_warnings(cv)
        for critical, msg in warns:
            cat, pts, fix = next(((c, p, f) for key, c, p, f in STRUCTURE_RULES if key in msg),
                                 ("yapi", 25 if critical else 8, ""))
            findings.append(finding(cat, "critical" if critical else "minor", msg, fix, pts))

        broken = [i for i, l in enumerate(lines, 1) if re.search(r"[�-]|\(cid:\d+\)", l)]
        if broken:
            findings.append(finding("okunabilirlik", "critical", f"{len(broken)} satırda bozuk veya okunamayan karakter var.",
                                    "Standart bir yazı tipiyle (Arial, Calibri) yeniden dışa aktar.", 30, broken))
        spaced = [i for i, l in enumerate(lines, 1) if re.search(r"(?:\b[^\W\d_] ){5,}", l)]
        if spaced:
            findings.append(finding("okunabilirlik", "minor", f"{len(spaced)} satırda harfler ayrı ayrı okunuyor.",
                                    "Harf aralığı açılmış başlıkları normale getir.", 15, spaced))
        if cols := column_pages(items or []):
            findings.append(finding("okunabilirlik", "critical",
                                    "Sütunlu düzen olabilir (sayfa " + ", ".join(map(str, cols)) + "); okuma sırası karışabilir.",
                                    "Tek sütuna geç ve Röntgen'de metin sırasını kontrol et.", 30))
        if not fields["name"]:
            findings.append(finding("okunabilirlik", "minor", "İlk satırdan ad soyad ayırt edilemedi.",
                                    "Adını tek başına en üst satıra yaz.", 10, [1]))
        if ext == ".docx":
            for extra_finding in docx_header_only(path, cv):  # aynı eksik için iki kez puan kesme
                label = "E-posta adresi" if extra_finding["message"].startswith("E-posta") else "Telefon numarası"
                findings = [f for f in findings if not f["message"].startswith(label)] + [extra_finding]
        if "deneyim" in {s["kind"] for s in fields["sections"]} and not fields["experiences"]:
            findings.append(finding("yapi", "minor", "Deneyim bölümünde tarih aralığı okunamadı.",
                                    "Her role '03/2022 - 08/2024' biçiminde tarih yaz.", 15))
        findings += content_findings(lines, fields)

    categories = []
    for key, (label, weight) in CATEGORIES.items():
        score = 0 if unreadable else max(0, 100 - sum(f["points"] for f in findings if f["category"] == key))
        categories.append({"key": key, "label": label, "weight": round(weight * 100), "score": score})
    total = round(sum(c["score"] * c["weight"] for c in categories) / 100)
    capped = any(f["severity"] == "critical" for f in findings) and total > CRITICAL_CAP
    findings.sort(key=lambda f: (f["severity"] != "critical", -f["points"]))

    match = None
    job = unicodedata.normalize("NFC", job)
    if job.strip() and not unreadable:
        found, missing, pct = ats_check.keyword_match(cv, job)
        if pct is not None:
            match = {"percent": pct, "found": found, "missing": missing, "echoes": ats_check.echo_phrases(cv, job)}

    return {"score": CRITICAL_CAP if capped else total, "uncapped": total, "capped": capped,
            "categories": categories, "findings": findings, "job": match,
            "privacy": [] if unreadable else privacy_scan(lines, fields),
            "pages": pages, "lines": lines, "fields": fields}


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    job_text = ats_check.load(sys.argv[2])[0] if len(sys.argv) > 2 else ""
    print(json.dumps(analyze(sys.argv[1], job_text), ensure_ascii=False, indent=2))
