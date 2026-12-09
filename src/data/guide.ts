export interface GuideLeadItem {
  lead: string;
  text: string;
}

export const GUIDE_INTRO =
  'ATS yazılımları estetik tasarımı değil, temiz metin yapısını ödüllendirir. Parse bozulursa (tablo, sütun, görsel) en güçlü deneyim bile yanlış alana düşebilir veya kaybolabilir.';

export const HOW_IT_WORKS: GuideLeadItem[] = [
  {
    lead: 'Metin çıkarma (parse)',
    text: "CV'yi yüklediğinde ATS önce dosyadaki ham metni satır satır ayrıştırır. Tablo, çok sütun veya taranmış görseller bu aşamada bozulur.",
  },
  {
    lead: 'Bölümlere ayırma',
    text: 'Çıkarılan metin standart başlıklara göre iletişim, deneyim, eğitim ve yetenekler alanlarına eşleştirilir.',
  },
  {
    lead: 'İlan eşleştirme ve sıralama',
    text: 'İlandaki anahtar terimler ve gereksinimler CV metniyle karşılaştırılır; işe alımcıya sıralı aday listesi sunulur.',
  },
];

export const DO_LIST: GuideLeadItem[] = [
  {
    lead: 'Tek sütun ve yukarıdan aşağı akış:',
    text: 'Karmaşık tasarım yerine doğrusal okuma düzeni kullan.',
  },
  {
    lead: 'Standart başlıklar:',
    text: 'Özet, İş Deneyimi, Eğitim, Yetenekler, Sertifikalar, Projeler, Diller.',
  },
  {
    lead: 'Tutarlı tarih biçimi:',
    text: '`03/2022 - 08/2024` veya `Mart 2022 - Ağustos 2024`.',
  },
  {
    lead: 'Düz tire kullan:',
    text: 'Tarih aralığında `-` kullan, uzun tire (– —) değil; bazı sistemler tarihi içe aktaramayabilir.',
  },
  {
    lead: 'Her deneyim için net yapı:',
    text: 'Pozisyon, Şirket, Şehir, Tarih ve 3–6 madde.',
  },
  {
    lead: 'Eylem ve ölçülebilir sonuç:',
    text: 'Maddeler eylemle başlasın ve sayı içersin: "Sipariş işleme süresini %30 azalttım".',
  },
  {
    lead: 'İlandaki terimleri aynen kullan:',
    text: 'Örneğin "Proje Yönetimi", "SQL", "Agile". Kısaltmanın yanında açılımını da yaz: "Arama Motoru Optimizasyonu (SEO)".',
  },
  {
    lead: 'Dosya formatı ve adı:',
    text: 'İlan hangi formatı istiyorsa onu gönder. Belirtilmemişse metin tabanlı PDF (veya `.docx`). Dosya adı: `Ad_Soyad_CV.pdf`.',
  },
  {
    lead: 'Okunaklı yazı tipi ve uzunluk:',
    text: 'Arial, Calibri, Times New Roman; 10–12 pt, başlıklar 12–14 pt. 1 sayfa (0–8 yıl), en fazla 2 sayfa.',
  },
  {
    lead: 'İletişim bilgisi sayfa gövdesinde:',
    text: 'E-posta, telefon, şehir ve LinkedIn üst/alt bilgiye değil ana gövdeye yazılmalı.',
  },
];

export const DONT_LIST: string[] = [
  'Tablo, çok sütun, metin kutusu.',
  "Header/footer içine iletişim bilgisi koymak (bazı ATS'ler üst/alt bilgiyi okumaz, sistemden sisteme değişir).",
  'Fotoğraf, ikon, grafik, ilerleme çubuğu ("Python ●●●●○").',
  'Resim olarak taranmış PDF.',
  'Süslü madde işaretleri; sade `-` veya `•` kullan.',
  'Yaratıcı başlıklar ("Yolculuğum", "Neler Yapabilirim").',
  'Anahtar kelime doldurma (beyaz yazı, gizli metin) — elenir.',
  'Doğum tarihi, medeni hal, TC kimlik no (başvuru ülkesine göre gereksiz veya riskli).',
];

export const KEYWORD_STEPS: string[] = [
  'İlanı oku, tekrar eden teknik terimleri, araçları ve sorumlulukları işaretle.',
  "Gerçekten sahip olduğun becerileri CV'ne ilanın kullandığı yazımla ekle.",
  'Terimleri hem **Yetenekler** bölümünde hem **Deneyim** maddelerinde kullan (bağlam gösterir).',
  "Her ilan için CV'ni küçük ölçüde uyarla; sahip olmadığın beceriyi yazma, mülakatta ortaya çıkar.",
];

export const ECHO_TRAPS: string[] = [
  'Araç, yöntem, sertifika ve unvan adlarını aynen kullan; ilanın **cümlelerini kopyalama**. 5 ve daha fazla ardışık kelime kopyaysa cümleyi kendi deneyiminden yeniden yaz. İşe alımcı kendi cümlesini tanır.',
  "%100 anahtar kelime eşleşmesini hedefleme; yalnız skor için eklenen klişe ifadeler CV'yi zayıflatır.",
];

export const TURKISH_NOTES: string[] = [
  "Türkçe karakterler (ç, ğ, ı, ö, ş, ü) UTF-8 PDF/DOCX'te sorun çıkarmaz; dosya adında yine de kullanma.",
  'İngilizce ilana İngilizce CV gönder. Türkçe ve İngilizce terimi birlikte geçirmek eşleşmeyi artırır: `Veri Analizi (Data Analysis)`.',
];

export const TURKEY_NOTES: GuideLeadItem[] = [
  {
    lead: 'Fotoğraf',
    text: "ATS'ye yüklenecek CV'de fotoğraf kullanma (okunmaz, düzeni bozabilir). Doğrudan İK'ya e-postayla gönderdiğin CV'de fotoğraf Türkiye'de hâlâ yaygındır; istersen iki sürüm tut: ATS için fotoğrafsız, e-posta için fotoğraflı. Yurt dışı başvurularında fotoğraf koyma.",
  },
  {
    lead: 'Askerlik, sürücü belgesi, seyahat engeli',
    text: 'Özellikle saha/satış ilanlarında sık sorulur. İlan istiyorsa kısa bir "Ek Bilgiler" bölümüne yaz (ör. `Askerlik: Yapıldı | Sürücü belgesi: B | Seyahat engeli: Yok`). İlan sormuyorsa ekleme.',
  },
  {
    lead: 'Başvuru formundaki ön eleme soruları',
    text: '"Çalışma izniniz var mı", "en az X yıl deneyim", "maaş beklentisi" gibi sorular birçok sistemde ilk elemeyi yapar (sistemden sisteme değişir). Dürüst ve dikkatli yanıtla.',
  },
  {
    lead: 'Workday, SuccessFactors gibi sistemler',
    text: 'CV yüklemek bazı alanları otomatik doldurur; yüklemeden sonra açılan formda unvan, şirket ve tarihleri kontrol edip düzelt.',
  },
  {
    lead: 'Kariyer.net',
    text: "İK'lar şehir, sektör, askerlik gibi filtrelerle arama yapabilir; profildeki bu alanları doldur.",
  },
];
