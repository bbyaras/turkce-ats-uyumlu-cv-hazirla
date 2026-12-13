"""Kullanım: python -m unittest discover -s tools"""
import tempfile
import unittest
import zipfile
from pathlib import Path

import analyze

ROOT = Path(__file__).resolve().parent.parent


def run(text: str, job: str = "", items=None) -> dict:
    with tempfile.TemporaryDirectory() as d:
        p = Path(d) / "cv.md"
        p.write_text(text, encoding="utf-8")
        return analyze.analyze(str(p), job, items)


def messages(result: dict) -> str:
    return "\n".join(f["message"] for f in result["findings"])


class AnalyzeTest(unittest.TestCase):
    def test_templates_score_high(self):
        for name in ("cv-tr.md", "cv-satis-tr.md", "cv-en.md"):
            r = analyze.analyze(str(ROOT / "templates" / name))
            self.assertGreaterEqual(r["score"], 85, f"{name}: {messages(r)}")
            self.assertFalse(r["capped"])
            self.assertEqual(len(r["fields"]["experiences"]), 2, name)
            self.assertEqual(r["privacy"], [], name)

    def test_fields(self):
        f = analyze.analyze(str(ROOT / "templates" / "cv-tr.md"))["fields"]
        self.assertEqual(f["name"], "Ad Soyad")
        self.assertEqual(f["email"], "ad.soyad@eposta.com")
        self.assertIsNone(f["phone"])  # şablondaki XX'li numara gerçek numara değil
        self.assertTrue(f["experiences"][0]["title"].startswith("Kıdemli"))
        self.assertEqual([s["kind"] for s in f["sections"]],
                         ["ozet", "deneyim", "egitim", "yetenek", "sertifika", "dil"])

    def test_pdf_like_text_without_bullet_marks(self):
        text = ("Ada Deneme\nada@example.com | +90 532 111 22 33\nİŞ DENEYİMİ\nUzman — Deneme AŞ\n03/2022 - Günümüz\n"
                "Günlük raporları hazırlayan sistemi kurdum ve ekipteki herkesin kullanmasını\nsağladım.\n"
                "Müşteri taleplerini takip eden süreci baştan sona yeniden düzenledim.\nEĞİTİM\nÜniversite\n"
                "Diller: Python, SQL")
        r = run(text)
        bullets = analyze.experience_bullets(r["lines"], r["fields"])
        self.assertEqual(len(bullets), 2)
        self.assertEqual(r["fields"]["phone"], "+90 532 111 22 33")
        self.assertNotIn("dil", [s["kind"] for s in r["fields"]["sections"]])

    def test_critical_caps_score(self):
        text = (ROOT / "templates" / "cv-tr.md").read_text(encoding="utf-8").replace("ad.soyad@eposta.com", "")
        r = run(text)
        self.assertTrue(r["capped"])
        self.assertEqual(r["score"], analyze.CRITICAL_CAP)

    def test_every_structure_warning_has_a_rule(self):
        r = run("| a | b |\n|---|---|\n![x](y.png) ★\nkısa 2020 – 2021")
        r2 = run("kelime " * 25)
        for f in r["findings"] + r2["findings"]:
            self.assertTrue(f["fix"], f["message"])

    def test_empty_is_unreadable(self):
        r = run("")
        self.assertEqual(r["score"], 0)
        self.assertIn("metin okunamadı", messages(r))

    def test_weak_and_cliche(self):
        text = (ROOT / "templates" / "cv-tr.md").read_text(encoding="utf-8")
        text = text.replace("## Eğitim", "- Raporlamadan sorumluydum, dinamik bir takım oyuncusu olarak çalıştım.\n\n## Eğitim")
        r = run(text)
        self.assertIn("görev anlatıyor", messages(r))
        self.assertIn("takım oyuncusu", messages(r))

    def test_privacy(self):
        r = run("Ada Deneme\nTC: 10000000146\nTelefon 12345678901\nDoğum Tarihi: 01.01.1990\nMedeni Durum: Bekar\n"
                "Çınar Mah. Gül Sok. No: 5\n## Referanslar\nAli Veli - ali@example.com\n" + "kelime " * 30)
        labels = [p["label"] for p in r["privacy"]]
        self.assertEqual(len(labels), 5, labels)
        self.assertEqual(r["privacy"][0]["lines"], [2])
        self.assertNotIn("10000000146", str(r["privacy"]))

    def test_job_match_is_separate_from_score(self):
        cv = (ROOT / "templates" / "cv-tr.md").read_text(encoding="utf-8")
        self.assertIsNone(run(cv)["job"])
        with_job = run(cv, "Kubernetes Terraform Golang")
        self.assertEqual(with_job["job"]["percent"], 0)
        self.assertEqual(with_job["score"], run(cv)["score"])

    def test_docx_contact_only_in_header(self):
        def xml(*paragraphs):
            return "".join(f"<w:p><w:r><w:t>{t}</w:t></w:r></w:p>" for t in paragraphs)

        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "cv.docx"
            with zipfile.ZipFile(p, "w") as z:
                z.writestr("word/document.xml", xml("Ada Deneme", "kelime " * 30))
                z.writestr("word/header1.xml", xml("ada@example.com"))
            found = messages(analyze.analyze(str(p)))
            self.assertIn("üst/alt bilgisinde", found)
            self.assertNotIn("E-posta adresi bulunamadı", found)

    def test_spaced_headings_and_leading_page_number(self):
        r = run("1 / 5\nAda Deneme\nada@example.com\n\nP R O F E S Y O N E L Ö Z E T\nMetin.\n"
                "İ Ş D E N E Y İ M İ\nUzman\nOcak 2021 - Günümüz\nE Ğ İ T İ M\nLisans\n"
                "Y E T E N E K L E R\nPython\nY A B A N C I D İ L\n" + "kelime " * 30)
        self.assertEqual(r["fields"]["name"], "Ada Deneme")
        self.assertEqual([s["kind"] for s in r["fields"]["sections"]], ["ozet", "deneyim", "egitim", "yetenek", "dil"])
        self.assertNotIn("başlığı bulunamadı", messages(r))

    def test_partly_joined_spaced_heading_and_project_title(self):
        r = run("Ada Deneme\nada@example.com\nİŞ D E N E Y İ M İ\nProje Takım Lideri\nOcak 2021 - Günümüz\n"
                "G Ö R E V  A L I N A N  P R O J E L E R\n" + "kelime " * 30)
        self.assertEqual([s["kind"] for s in r["fields"]["sections"]], ["deneyim", "proje"])
        self.assertEqual(r["fields"]["experiences"][0]["title"], "Proje Takım Lideri")
        self.assertNotIn("'Deneyim' başlığı", messages(r))

    def test_columns(self):
        two = [[1, x, 800 - 15 * i, 180, 600, "sütun metni burada yazıyor"] for i in range(20) for x in (40, 320)]
        one = [[1, 40, 800 - 15 * i, 500, 600, "tek sütun uzun satır metni"] for i in range(30)]
        dates = one + [[1, 480, 800 - 150 * i - 7, 60, 600, "2020-2022"] for i in range(4)]
        self.assertEqual(analyze.column_pages(two), [1])
        self.assertEqual(analyze.column_pages(one), [])
        self.assertEqual(analyze.column_pages(dates), [])

    def test_phone_placeholder_named(self):
        self.assertIn("yer tutucu", messages(analyze.analyze(str(ROOT / "templates" / "cv-tr.md"))))
        no_phone = (ROOT / "templates" / "cv-tr.md").read_text(encoding="utf-8").replace("+90 5XX XXX XX XX | ", "")
        self.assertIn("Telefon numarası bulunamadı", messages(run(no_phone)))

    def test_plain_text_to_pdf_markdown(self):
        import build_pdf
        md = build_pdf.plain_to_md("Ada Deneme\nada@ornek.com\n\nİş Deneyimi:\n• API yazdım\nProje Yöneticisi, Şirket A\n")
        self.assertEqual(md.splitlines(), ["# Ada Deneme", "ada@ornek.com", "", "## İş Deneyimi", "- API yazdım",
                                           "Proje Yöneticisi, Şirket A"])
        self.assertEqual(build_pdf.plain_to_md("# Ad\n## Eğitim"), "# Ad\n## Eğitim")  # Markdown'a dokunmaz
        self.assertIn("<h2>İŞ DENEYİMİ</h2>", build_pdf.md_to_html("Ada\n\nİş Deneyimi\n- x", "t", lang="tr"))

    def test_missing_keyword_shown_without_suffix(self):
        import ats_check
        for w, base in [("iletişimi", "iletişim"), ("yönetimi", "yönetim"), ("akademi", "akademi"),
                        ("compiler", "compiler"), ("kubernetes", "kubernetes")]:
            self.assertEqual(ats_check.base_form(w), base)
        _, missing, _ = ats_check.keyword_match("Python", "Güçlü iletişimi olan, Kubernetes ve takım iletişim becerisi")
        self.assertIn("iletişim", missing)
        self.assertNotIn("iletişimi", missing)

    def test_exact_stopwords_preserve_valid_stems(self):
        import ats_check
        _, missing, _ = ats_check.keyword_match(
            "Python",
            "Agile takımlarında çalışmış olmak ve uzaktan çalışmak; çalışan bağlılığı ve çalışma kültürü",
        )
        self.assertNotIn("çalışmış", missing)
        self.assertNotIn("çalışmak", missing)
        self.assertIn("çalışan", missing)

    def test_phone_missing_weighs_more(self):
        no_phone = (ROOT / "templates" / "cv-tr.md").read_text(encoding="utf-8").replace("+90 5XX XXX XX XX | ", "")
        r = run(no_phone)
        self.assertEqual(next(f["points"] for f in r["findings"] if f["message"].startswith("Telefon")), 30)
        self.assertLessEqual(r["score"], 88)

    def test_kariyer_net_dates(self):
        cv = ("Ayşe Yılmaz\nİş Deneyimleri\nUzman\nÖrnek A.Ş. | Mayıs 2014 - Aralık\n2021\n"
              "Yönetici\nÖrnek Holding | Ocak 2022 - Hala çalışıyorum\n")
        result = run(cv)
        self.assertEqual([e["date"] for e in result["fields"]["experiences"]],
                         ["Mayıs 2014 - Aralık 2021", "Ocak 2022 - Hala çalışıyorum"])
        self.assertNotIn("boşluk", messages(result))

    def test_date_gap_and_reversed(self):
        cv = ("Ada Deneme\nada@ornek.com | +90 532 000 00 00\n\nÖzet\nBackend geliştirici.\n\nİş Deneyimi\n"
              "Geliştirici, A\n03/2022 - Günümüz\n- API yazdım, süreyi %30 kısalttım\n"
              "Geliştirici, B\n01/2019 - 06/2021\n- Rapor süresini 2 saatten 10 dakikaya indirdim\n"
              "Stajyer, C\nHaziran 2018 - Mart 2018\n- Test yazdım ve 40 hatayı düzelttim\n\nEğitim\nLisans\n\nYetenekler\nPython")
        msgs = messages(run(cv))
        self.assertIn("1 deneyimde bitiş tarihi başlangıçtan önce", msgs)
        self.assertIn("1 boşluk var (en uzunu 8 ay)", msgs)  # 07/2021 - 02/2022
        self.assertNotIn("boşluk", messages(run(cv.replace("01/2019 - 06/2021", "01/2019 - 12/2021"))))

    def test_nfd_turkish_cv_normalized_to_nfc(self):
        import unicodedata
        cv = (
            "Ahmet Yılmaz\nahmet@ornek.com | +90 532 111 22 33\n\n"
            "Özet\nKıdemli yazılım geliştirici.\n\n"
            "İş Deneyimi\nYazılım Mühendisi — Örnek A.Ş.\n01/2022 - Günümüz\n"
            "- REST API yanıt süresini %35 düşürdüm ve 2M istek işledim.\n"
            "- PostgreSQL sorgularını hızlandırarak rapor süresini 40 dk'dan 6 dk'ya indirdim.\n"
            "- 4 kişilik ekiple üretim hatalarını %20 azalttım.\n\n"
            "Eğitim\nBilgisayar Mühendisliği — Örnek Üniversitesi, 2016 - 2020\n\n"
            "Yetenekler\nPython, PostgreSQL, Docker, Güvenlik\n"
        ) + "deneme " * 90
        nfd_cv = unicodedata.normalize("NFD", cv)
        nfd_job = unicodedata.normalize("NFD", "Güvenlik, PostgreSQL, Python, Docker")
        r = run(nfd_cv, nfd_job)
        self.assertFalse(r["capped"], messages(r))
        self.assertIn("egitim", [s["kind"] for s in r["fields"]["sections"]])
        self.assertEqual(len(r["fields"]["experiences"]), 1)
        self.assertIsNotNone(r["job"])
        self.assertEqual(r["job"]["percent"], 100)

    def test_docx_xml_size_limit_blocks_zip_bomb(self):
        import ats_check
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "bomb.docx"
            with zipfile.ZipFile(p, "w", compression=zipfile.ZIP_DEFLATED) as z:
                z.writestr("word/document.xml", "<w:p>" + ("a" * 2048) + "</w:p>")
            with zipfile.ZipFile(p) as z:
                with self.assertRaises(ValueError):
                    ats_check.read_zip_xml(z, "word/document.xml", limit=1024)


if __name__ == "__main__":
    unittest.main()
