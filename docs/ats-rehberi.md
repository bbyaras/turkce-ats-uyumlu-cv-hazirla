# ATS Rehberi

ATS yazılımları estetik tasarımı değil, temiz metin yapısını ödüllendirir. Parse bozulursa (tablo, sütun, görsel) en güçlü deneyim bile yanlış alana düşebilir veya kaybolabilir.

## ATS nasıl çalışır?

1. **Metin çıkarma (parse):** CV'yi yüklediğinde ATS önce dosyadaki ham metni satır satır ayrıştırır. Tablo, çok sütun veya taranmış görseller bu aşamada bozulur.
2. **Bölümlere ayırma:** Çıkarılan metin standart başlıklara göre iletişim, deneyim, eğitim ve yetenekler alanlarına eşleştirilir.
3. **İlan eşleştirme ve sıralama:** İlandaki anahtar terimler ve gereksinimler CV metniyle karşılaştırılır; işe alımcıya sıralı aday listesi sunulur.

## Yapılması gerekenler

- **Tek sütun ve yukarıdan aşağı akış:** Karmaşık tasarım yerine doğrusal okuma düzeni kullan.
- **Standart başlıklar:** Özet, İş Deneyimi, Eğitim, Yetenekler, Sertifikalar, Projeler, Diller.
- **Tutarlı tarih biçimi:** `03/2022 - 08/2024` veya `Mart 2022 - Ağustos 2024`.
- **Düz tire kullan:** Tarih aralığında `-` kullan, uzun tire (– —) değil; bazı sistemler tarihi içe aktaramayabilir.
- **Her deneyim için net yapı:** Pozisyon, Şirket, Şehir, Tarih ve 3–6 madde.
- **Eylem ve ölçülebilir sonuç:** Maddeler eylemle başlasın ve sayı içersin: "Sipariş işleme süresini %30 azalttım".
- **İlandaki terimleri aynen kullan:** Örneğin "Proje Yönetimi", "SQL", "Agile". Kısaltmanın yanında açılımını da yaz: "Arama Motoru Optimizasyonu (SEO)".
- **Dosya formatı ve adı:** İlan hangi formatı istiyorsa onu gönder. Belirtilmemişse metin tabanlı PDF (veya `.docx`). Dosya adı: `Ad_Soyad_CV.pdf`.
- **Okunaklı yazı tipi ve uzunluk:** Arial, Calibri, Times New Roman; 10–12 pt, başlıklar 12–14 pt. 1 sayfa (0–8 yıl), en fazla 2 sayfa.
- **İletişim bilgisi sayfa gövdesinde:** E-posta, telefon, şehir ve LinkedIn üst/alt bilgiye değil ana gövdeye yazılmalı.

## Önce ve sonra

Örnekler kurgudur; yalnız kendi gerçek rakamlarını yaz.

- Satış raporlarından sorumluydum. => Haftalık satış raporunu otomatikleştirip hazırlık süresini 4 saatten 1 saate indirdim.
- Müşteri şikâyetleriyle ilgilendim. => Ayda ortalama 60 müşteri talebini yanıtladım; çözüm süresini 3 günden 1 güne düşürdüm.

## Kaçınılması gerekenler

- Tablo, çok sütun, metin kutusu.
- Header/footer içine iletişim bilgisi koymak (bazı ATS'ler üst/alt bilgiyi okumaz, sistemden sisteme değişir).
- Fotoğraf, ikon, grafik, ilerleme çubuğu ("Python ●●●●○").
- Resim olarak taranmış PDF.
- Süslü madde işaretleri; sade `-` veya `•` kullan.
- Yaratıcı başlıklar ("Yolculuğum", "Neler Yapabilirim").
- Anahtar kelime doldurma (beyaz yazı, gizli metin) — elenir.
- Doğum tarihi, medeni hal, TC kimlik no (başvuru ülkesine göre gereksiz veya riskli).

## Anahtar kelime stratejisi

1. İlanı oku, tekrar eden teknik terimleri, araçları ve sorumlulukları işaretle.
2. Gerçekten sahip olduğun becerileri CV'ne ilanın kullandığı yazımla ekle.
3. Terimleri hem **Yetenekler** bölümünde hem **Deneyim** maddelerinde kullan (bağlam gösterir).
4. Her ilan için CV'ni küçük ölçüde uyarla; sahip olmadığın beceriyi yazma, mülakatta ortaya çıkar.

### Yankı tuzakları

- Araç, yöntem, sertifika ve unvan adlarını aynen kullan; ilanın **cümlelerini kopyalama**. 5 ve daha fazla ardışık kelime kopyaysa cümleyi kendi deneyiminden yeniden yaz. İşe alımcı kendi cümlesini tanır.
- %100 anahtar kelime eşleşmesini hedefleme; yalnız skor için eklenen klişe ifadeler CV'yi zayıflatır.

## Türkçe CV notları

- Türkçe karakterler (ç, ğ, ı, ö, ş, ü) UTF-8 PDF/DOCX'te sorun çıkarmaz; dosya adında yine de kullanma.
- İngilizce ilana İngilizce CV gönder. Türkçe ve İngilizce terimi birlikte geçirmek eşleşmeyi artırır: `Veri Analizi (Data Analysis)`.

## Türkiye'ye özgü notlar

- **Fotoğraf:** ATS'ye yüklenecek CV'de fotoğraf kullanma (okunmaz, düzeni bozabilir). Doğrudan İK'ya e-postayla gönderdiğin CV'de fotoğraf Türkiye'de hâlâ yaygındır; istersen iki sürüm tut: ATS için fotoğrafsız, e-posta için fotoğraflı. Yurt dışı başvurularında fotoğraf koyma.
- **Askerlik, sürücü belgesi, seyahat engeli:** Özellikle saha/satış ilanlarında sık sorulur. İlan istiyorsa kısa bir "Ek Bilgiler" bölümüne yaz (ör. `Askerlik: Yapıldı | Sürücü belgesi: B | Seyahat engeli: Yok`). İlan sormuyorsa ekleme.
- **Başvuru formundaki ön eleme soruları:** "Çalışma izniniz var mı", "en az X yıl deneyim", "maaş beklentisi" gibi sorular birçok sistemde ilk elemeyi yapar (sistemden sisteme değişir). Dürüst ve dikkatli yanıtla.
- **Workday, SuccessFactors gibi sistemler:** CV yüklemek bazı alanları otomatik doldurur; yüklemeden sonra açılan formda unvan, şirket ve tarihleri kontrol edip düzelt.
- **Kariyer.net:** İK'lar şehir, sektör, askerlik gibi filtrelerle arama yapabilir; profildeki bu alanları doldur.
