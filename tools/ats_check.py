#!/usr/bin/env python3
"""CV'yi ATS açısından kontrol eder ve ilan anahtar kelimeleriyle karşılaştırır.

Kullanım: python tools/ats_check.py cv.(md|txt|pdf|docx) [ilan.txt] [--top 25]
Temel kullanım için bağımlılık yok. PDF için `pypdf` (pip install pypdf) veya
`pdftotext` (poppler) gerekir; DOCX yalnızca standart kütüphaneyle okunur.
Sonuç bir ön tahmindir; gerçek ATS'ler farklı çalışır.
"""
import argparse
import html
import re
import shutil
import subprocess
import sys
import unicodedata
import zipfile
from collections import Counter
from pathlib import Path

MAX_DOCX_XML_BYTES = 10 * 1024 * 1024  # ZIP bombasına karşı açılmış XML üst sınırı (10 MB)

SECTIONS = {
    "Deneyim": ["deneyim", "tecrübe", "experience", "employment", "work history", "iş geçmişi"],
    "Eğitim": ["eğitim", "egitim", "education", "öğrenim"],
    "Yetenekler": ["yetenek", "beceri", "yetkinlik", "uzmanlık", "skills", "competenc", "expertise"],
}

_STOP_TR = """
ve veya ile için bir bu şu o da de ki mi olan olarak daha çok en gibi ya her tüm
ayrıca ise ancak fakat hem gerek kadar sonra önce üzerine hakkında yeni
artı değerdir olmak olmuş sahip sahipseniz tercihen aranan aradığımız arıyoruz aranıyor
aranmaktadır arayan nitelikler nitelik bilgisi deneyimi deneyim hakimiyet yatkın güçlü
benzeri neler bekliyor birlikte almak katılmak istiyoruz ekibimize ekibimizde takımımıza
başvuru başvurun başvurabilirsiniz ilan pozisyon pozisyonu şirket şirketimiz tercih
avantaj avantajdır edilir olacak yapabilen yapabilecek konusunda alanında ilgili konularda
sorumluluklar sorumlulukları görevler sizi büyümek istediğimiz özellikler özellik beceri becerisi
"""
_STOP_EN = """
the and or for with a an to of in on is are be as at by we you our your will
have has experience knowledge ability work working years year plus strong
this level seniority looking join team role position candidate candidates must should responsibilities
requirements qualifications about us what offer benefits
"""


def lower_tr(text: str) -> str:
    # "I"→"ı" yapılmaz: İngilizce terimler (API, FastAPI) bozulur.
    # Büyük harfli Türkçe ("SATIŞ") için karşılaştırmada ı→i katlanır (bkz. fold).
    return text.replace("İ", "i").lower()


def fold(text: str) -> str:
    """ı ile i'yi eşitler: 'SATIŞ'→'satış', 'satış' ile aynı anahtara iner."""
    return text.replace("ı", "i")


def stem(t: str) -> str:
    """Basit kök bulma: uzun kelimeleri ilk 5 harfe indirir (Türkçe ekler için).
    'yönetimi/yönetim', 'hedefleri/hedef' eşleşir. Sembollü terimler (c++, ci/cd) aynen kalır."""
    return t[:5] if len(t) > 5 and t.isalpha() else t


STOPWORDS = {fold(w) for w in (_STOP_TR + _STOP_EN).split()}
STOP_STEMS = {w[:5] for w in STOPWORDS if len(w) > 5}
# Kök üzerinden engellenirse gerçek İK terimlerini (çalışan, çalışma) götürecek genel fiiller
EXACT_STOPWORDS = {fold(w) for w in ("çalışmış", "çalışmak")}


def is_stop(t: str) -> bool:
    return t in STOPWORDS or t in EXACT_STOPWORDS or stem(t) in STOP_STEMS


_TOKEN = re.compile(r"[a-zçğıöşü0-9][a-zçğıöşü0-9+#./-]*[a-zçğıöşü0-9+#]|[a-zçğıöşü]")
KEEP_SLASH = {"ci/cd", "tcp/ip", "pl/sql", "a/b", "i/o"}  # bölünmeyen terimler
SHORT_OK = {"ai", "ml", "ux", "ui", "bi", "hr", "it", "qa", "ar", "vr", "pm"}  # 2 harfli terimler (yalnız BÜYÜK yazıldığında)


def tokens_surface(text: str) -> list[tuple[str, str, bool]]:
    """(karşılaştırma_anahtarı, gösterim, büyük_harf_mi) üçlüleri.
    c++, c#, ci/cd gibi terimler korunur; "Satış/Pazarlama" gibi eğik çizgili ifadeler bölünür.
    Gösterim, metindeki orijinal yazılıştır (büyük harfli kelimelerde katlanmış hâl)."""
    folded = fold(lower_tr(text))
    out = []
    for m in _TOKEN.finditer(folded):
        raw = text[m.start():m.end()]
        if "/" in m.group() and m.group() not in KEEP_SLASH:
            pairs = zip(m.group().split("/"), raw.split("/"))
        else:
            pairs = [(m.group(), raw)]
        for key, r in pairs:
            if key:
                up = r.isupper()
                out.append((key, key if up else lower_tr(r), up))
    return out


def tokens(text: str) -> list[str]:
    return [k for k, _, _ in tokens_surface(text)]


# ---------- Dosya okuma ----------

def read_pdf(p: Path) -> tuple[str, int | None]:
    try:
        from pypdf import PdfReader
        r = PdfReader(str(p))
        return "\f".join((pg.extract_text() or "") for pg in r.pages), len(r.pages)  # \f: sayfa sınırı
    except ImportError:
        pass
    exe = shutil.which("pdftotext")
    if exe:
        out = subprocess.run([exe, str(p), "-"], capture_output=True, check=True).stdout.decode("utf-8", "replace")
        return out, out.count("\f") or None
    sys.exit("PDF okumak için `pip install pypdf` veya poppler'ın `pdftotext` aracı gerekir.")


def read_zip_xml(z: zipfile.ZipFile, name: str, limit: int = MAX_DOCX_XML_BYTES) -> str:
    """DOCX içindeki XML dosyasını boyut sınırı ve güvenli UTF-8 çözümlemesiyle okur."""
    info = z.getinfo(name)
    if info.file_size > limit:
        raise ValueError("DOCX içeriği çok büyük (10 MB sınırı aşıldı).")
    with z.open(info) as fh:
        raw = fh.read(limit + 1)
    if len(raw) > limit:
        raise ValueError("DOCX içeriği çok büyük (10 MB sınırı aşıldı).")
    return raw.decode("utf-8", "replace")


def read_docx(p: Path) -> tuple[str, list[tuple[bool, str]]]:
    with zipfile.ZipFile(p) as z:
        xml = read_zip_xml(z, "word/document.xml")
    extra = []
    if "<w:tbl>" in xml or "<w:tbl " in xml:
        extra.append((True, "Word dosyasında tablo var; ATS tabloları yanlış okuyabilir."))
    if "<w:drawing" in xml or "<w:pict" in xml:
        extra.append((True, "Word dosyasında görsel/şekil var; ATS bunları okuyamaz."))
    text = re.sub(r"</w:p>", "\n", xml)
    text = html.unescape(re.sub(r"<[^>]+>", "", text))
    return text, extra


def load(path: str) -> tuple[str, int | None, list[tuple[bool, str]]]:
    """(metin, sayfa sayısı veya None, dosyaya özgü uyarılar)"""
    p = Path(path)
    ext = p.suffix.lower()
    if ext == ".pdf":
        text, pages = read_pdf(p)
        return unicodedata.normalize("NFC", text), pages, []
    if ext == ".docx":
        text, extra = read_docx(p)
        return unicodedata.normalize("NFC", text), None, extra
    return unicodedata.normalize("NFC", p.read_text(encoding="utf-8-sig", errors="replace")), None, []


# ---------- Kontroller ----------

def unspace(line: str) -> str:
    """Harf aralığı açılmış satırı birleştirir: 'E Ğ İ T İ M' → 'EĞİTİM'. Kelime sınırı geri gelmez.
    pypdf bazı harfleri bitişik verir ('İŞ D E N E Y İ M İ'); çoğunluk tek harfse yine aralıklı sayılır."""
    parts = line.split()
    spaced = len(parts) >= 4 and all(p.isalpha() and len(p) <= 2 for p in parts) \
        and 2 * sum(len(p) == 1 for p in parts) > len(parts)
    return "".join(parts) if spaced else line


def has_section(low: str, keys: list[str]) -> bool:
    """Kısa (<=5 kelime) bir satırda başlık anahtar kelimesi geçiyorsa başlık sayılır."""
    keys = [fold(k) for k in keys]
    for line in low.splitlines():
        text = re.sub(r"^[\s#*_>]+|[\s*_:]+$", "", line)
        joined = unspace(text)
        wanted = keys if joined == text else [k.replace(" ", "") for k in keys]
        if joined and not joined.startswith(("-", "•")) and len(joined.split()) <= 5 \
                and any(k in joined for k in wanted):
            return True
    return False


def structure_warnings(raw: str, pages: int | None = None) -> list[tuple[bool, str]]:
    """(kritik_mi, mesaj) listesi döndürür."""
    low = fold(lower_tr(raw))
    out = []
    if not re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", raw):
        out.append((True, "E-posta adresi bulunamadı."))
    if not re.search(r"\+?\d[\d\s()-]{8,}\d", raw):
        if re.search(r"\+?\d{0,3}\s*\d?[Xx]{2}[\sXx()-]{6,}", raw):
            out.append((False, "Telefon numarası şablondaki yer tutucu olarak kalmış (5XX...); kendi numaranı yaz."))
        else:
            out.append((False, "Telefon numarası bulunamadı."))
    for name, keys in SECTIONS.items():
        if not has_section(low, keys):
            out.append((True, f"Standart '{name}' başlığı bulunamadı."))
    if re.search(r"^\s*\|.*\|\s*$", raw, re.M) and re.search(r"^\s*\|?\s*:?-{3,}", raw, re.M):
        out.append((True, "Tablo var; ATS tabloları yanlış okuyabilir."))
    if "![" in raw or "<img" in low:
        out.append((True, "Görsel var; ATS görselleri okuyamaz."))
    if re.search(r"[●○◐★☆■□◆▪►]", raw):
        out.append((False, "Süslü simgeler/puan işaretleri var; sade '-' kullan."))
    words = len(raw.split())
    if pages is not None:
        if pages > 2:
            out.append((False, f"{pages} sayfa; en fazla 2 sayfa önerilir."))
    elif words > 900:
        out.append((False, f"Çok uzun ({words} kelime); 2 sayfayı aşabilir (sayfa sayısı bilinmiyor)."))
    if words < 150:
        out.append((False, f"Çok kısa ({words} kelime)."))
    return out


_DATE = re.compile(r"(?:19|20)\d{2}")
_DATE_DASH = re.compile(r"(?:19|20)\d{2}[ \t]*[–—]|[–—][ \t]*(?:[^\W\d_]+\.?[ \t]+|\d{2}/)?(?:19|20)\d{2}")


def date_dash_warnings(raw: str) -> list[tuple[bool, str]]:
    n = sum(1 for line in raw.splitlines() if _DATE_DASH.search(line))
    if n:
        return [(False, f"{n} satırda tarih uzun tireyle (– —) yazılmış; bazı sistemler tarihi içe aktaramayabilir, düz '-' kullan.")]
    return []


def layout_warnings(raw: str) -> list[tuple[bool, str]]:
    """PDF sayfa yerleşimi için metne dayalı, yaklaşık kontrol (sayfalar form feed ile ayrılır)."""
    pages = [[l.strip() for l in p.split("\n") if l.strip()] for p in raw.split("\f")]
    pages = [p for p in pages if p]
    if len(pages) < 2:
        return []

    def is_heading(line: str) -> bool:
        return line.isupper() and len(unspace(line).split()) <= 5

    out = []
    for i in range(len(pages) - 1):
        last, nxt = pages[i][-1], pages[i + 1]
        if is_heading(last):
            out.append((False, f"{i + 1}. sayfanın sonunda '{last}' başlığı yalnız kalmış."))
        elif any(_DATE.search(l) for l in pages[i][-2:]):
            out.append((False, f"{i + 1}. sayfa tarih içeren bir satırla bitiyor; maddeleri sonraki sayfada kalmış olabilir, PDF'e bak."))
        elif not (is_heading(nxt[0]) or any(_DATE.search(l) for l in nxt[:3])):
            out.append((False, f"{i + 2}. sayfa bir bölümün veya rolün ortasında başlıyor olabilir; PDF'e bak."))
    words = [len(" ".join(p).split()) for p in pages]
    if words[-1] < 0.15 * max(words):
        out.append((False, f"Son sayfa neredeyse boş ({words[-1]} kelime); kısaltıp sayfa sayısını azalt."))
    return out


ECHO_WORDS = 5  # ilandan bu kadar ardışık kelime kopyalanırsa uyar


def echo_phrases(cv: str, ilan: str, n: int = ECHO_WORDS) -> list[str]:
    """İlandan n+ ardışık kelimeyle kopyalanmış ifadeler. Noktalama (virgül dahil) diziyi böler,
    böylece araç listeleri sayılmaz."""
    def segments(text: str):
        for seg in re.split(r"[.,;:!?()|•\n\f]+", text):
            toks = tokens_surface(seg)
            if toks:
                yield toks

    grams = {tuple(k for k, _, _ in seg[i:i + n]) for seg in segments(ilan) for i in range(len(seg) - n + 1)}
    found: list[str] = []
    # PDF'teki satır kaydırması ifadeyi bölmesin: küçük harfle başlayan satır öncekine eklenir
    for seg in segments(re.sub(r"\n(?=[a-zçğıöşü])", " ", cv)):
        keys = tuple(k for k, _, _ in seg)
        i = 0
        while i <= len(keys) - n:
            if keys[i:i + n] not in grams:
                i += 1
                continue
            end = i + n
            while end < len(keys) and keys[end - n + 1:end + 1] in grams:
                end += 1
            phrase = " ".join(shown for _, shown, _ in seg[i:end])
            if phrase not in found:
                found.append(phrase)
            i = end
    return found


def base_form(word: str) -> str:
    """Gösterim için belirtme ekini atar: 'iletişimi'→'iletişim', 'yönetimi'→'yönetim'.
    Yalnız -im/-ım/-um/-üm ile biten köklerde ('akademi' bozulmaz). Çoğul eki atılmaz: 'compiler' gibi
    İngilizce kelimeler bozulurdu; ilanda eksiz hâl de geçiyorsa kısa olan zaten seçilir."""
    if not word.isalpha() or len(word) < 6:
        return word
    if m := re.fullmatch(r"(.{3,}(?:im|ım|um|üm))[iıuü]", word):
        return m.group(1)
    return word


MIN_ESLESME = 50  # % — sezgisel eşik; altı "riskli"


def keyword_match(cv: str, ilan: str, top: int = 25) -> tuple[list[str], list[str], int | None]:
    """(bulunan, eksik, yüzde). İlanda anlamlı kelime yoksa yüzde None olur."""
    surface: dict[str, str] = {}  # kök → ilandaki ilk yazılış (gösterim için)
    counts: Counter = Counter()
    for t, shown, upper in tokens_surface(ilan):
        if (len(t) > 2 or (upper and t in SHORT_OK)) and not is_stop(t):
            k = stem(t)
            # Gösterimde eksiz hâli ve "ı" içeren (doğru Türkçe) yazılışı tercih et
            shown = base_form(shown)
            if (k not in surface or len(shown) < len(surface[k])
                    or (len(shown) == len(surface[k]) and "ı" in shown and "ı" not in surface[k])):
                surface[k] = shown
            counts[k] += 1
    keywords = [k for k, _ in counts.most_common(top)]
    if not keywords:
        return [], [], None
    cv_stems = {stem(t) for t in tokens(cv)}
    found = [surface[k] for k in keywords if k in cv_stems]
    missing = [surface[k] for k in keywords if k not in cv_stems]
    return found, missing, round(100 * len(found) / len(keywords))


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cv")
    ap.add_argument("ilan", nargs="?", help="İlan metni (isteğe bağlı; verilmezse yalnızca yapı kontrol edilir)")
    ap.add_argument("--top", type=int, default=25, help="İlandan alınacak anahtar kelime sayısı")
    a = ap.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")  # Windows konsolunda Türkçe karakterler için

    cv, pages, extra = load(a.cv)

    print("== Yapı kontrolü ==")
    warns = extra + structure_warnings(cv, pages) + date_dash_warnings(cv) + layout_warnings(cv)
    critical = [m for c, m in warns if c]
    minor = [m for c, m in warns if not c]
    for m in critical:
        print(f"- [KRİTİK] {m}")
    for m in minor:
        print(f"- [uyarı] {m}")
    if not warns:
        print("- Sorun bulunamadı.")
    if pages is not None:
        print(f"- Sayfa sayısı: {pages}")

    pct = None
    if a.ilan:
        ilan = load(a.ilan)[0]
        found, missing, pct = keyword_match(cv, ilan, a.top)
        if pct is None:
            print("\n== İlan anahtar kelime eşleşmesi ==\nİlan dosyası boş veya anlamlı kelime içermiyor; eşleşme hesaplanamadı.")
        else:
            print(f"\n== İlan anahtar kelime eşleşmesi: %{pct} ({len(found)}/{len(found) + len(missing)}) ==")
            print("Bulunan :", ", ".join(found) or "-")
            print("Eksik   :", ", ".join(missing) or "-")
            print("\nNot: Eksik kelimeleri yalnızca gerçekten sahipsen ekle.")

        echoes = echo_phrases(cv, ilan)
        if echoes:
            print(f"\n== İlandan kopyalanmış ifadeler ({ECHO_WORDS}+ kelime) ==")
            for e in echoes:
                print(f'- "{e}"')
            print("Araç ve yöntem adları aynen kalsın; cümleleri kendi deneyiminle yeniden yaz.")

    if critical:
        verdict, code = "GEÇEMEZ", 1
        reason = "Kritik yapı sorunları ATS'nin CV'yi yanlış okumasına neden olur."
    elif pct is not None and pct < MIN_ESLESME:
        verdict, code = "RİSKLİ", 1
        reason = f"Anahtar kelime eşleşmesi %{MIN_ESLESME} altında; ilan gereksinimleri CV'de yeterince görünmüyor."
    elif minor:
        verdict, code = "GEÇER (küçük düzeltmelerle)", 0
        reason = "Kritik sorun yok; uyarıları gidermen önerilir."
    else:
        verdict, code = "GEÇER", 0
        reason = "Yapı ve anahtar kelime kontrolleri temiz."
    print(f"\n== ATS sonucu: {verdict} ==\n{reason}")
    print("Bu bir ön tahmindir; gerçek ATS'ler farklı çalışabilir ve geçiş garantisi vermez.")
    return code


if __name__ == "__main__":
    sys.exit(main())
