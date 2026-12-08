import { motion } from 'motion/react';
import { Check, X, ArrowRight } from 'lucide-react';
import { EditorialImage } from './EditorialImage';

interface AtsGuideSectionProps {
  onGoToAnalyzer: () => void;
}

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];
const GUIDE_HERO_IMG = '/src/assets/images/guide_ats_optics_1796242802665.jpg';

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Metin Çıkarma (Parse)',
    body: "CV'yi yüklediğinde ATS önce dosyadaki ham metni satır satır ayrıştırır. Tablo, çoklu sütun veya taranmış görseller bu aşamada bozulur.",
  },
  {
    step: '02',
    title: 'Bölümlere Ayırma',
    body: 'Çıkarılan metin standart başlıklara göre iletişim, deneyim, eğitim ve yetenekler alanlarına eşleştirilir.',
  },
  {
    step: '03',
    title: 'İlan Eşleştirme ve Sıralama',
    body: 'İlandaki anahtar terimler ve gereksinimler CV metninle karşılaştırılarak işe alımcıya sıralı aday listesi sunulur.',
  },
];

const DO_LIST = [
  {
    lead: 'Tek sütun ve yukarıdan aşağı akış:',
    detail: 'Karmaşık tasarım yerine doğrusal okuma düzeni kullan.',
  },
  {
    lead: 'Standart başlıklar:',
    detail: 'Özet, İş Deneyimi, Eğitim, Yetenekler, Sertifikalar, Projeler, Diller.',
  },
  {
    lead: 'Tutarlı tarih biçimi:',
    detail: '03/2022 - 08/2024 veya Mart 2022 - Ağustos 2024.',
  },
  {
    lead: 'Düz tire (-) kullan:',
    detail: 'Uzun tire (– —) yerine düz tire kullan; bazı sistemler tarihi içe aktaramayabilir.',
  },
  {
    lead: 'Her deneyim için net yapı:',
    detail: 'Pozisyon, Şirket, Şehir, Tarih ve sonucu gösteren 3–6 madde.',
  },
  {
    lead: 'Eylem ve ölçülebilir sonuç:',
    detail: '"Sipariş işleme süresini %30 azalttım" gibi somut ifadeler yaz.',
  },
  {
    lead: 'İlandaki terimleri doğal biçimde geçir:',
    detail: 'Örneğin "Proje Yönetimi", "SQL", "Agile" ve kısaltmalarda açılım: "Arama Motoru Optimizasyonu (SEO)".',
  },
  {
    lead: 'Dosya formatı ve adı:',
    detail: 'Belirtilmemişse metin tabanlı PDF veya .docx gönder; dosya adı Ad_Soyad_CV.pdf olsun.',
  },
  {
    lead: 'Okunaklı tipografi ve uzunluk:',
    detail: 'Arial, Calibri, Times New Roman; 10–12 pt. 0–8 yıl için 1 sayfa, en fazla 2 sayfa.',
  },
  {
    lead: 'İletişim bilgisi sayfa gövdesinde:',
    detail: 'E-posta, telefon, şehir ve LinkedIn üst/alt bilgiye değil ana gövdeye yazılmalı.',
  },
];

const DONT_LIST = [
  'Tablo, çoklu sütun ve metin kutusu (text box) kullanmak.',
  "Header/footer içine iletişim bilgisi koymak (bazı ATS'ler üst/alt bilgiyi okumaz).",
  'Fotoğraf, ikon, grafik ve seviye çubukları ("Python ●●●●○").',
  'Resim olarak taranmış veya metni seçilemeyen PDF yüklemek.',
  "Süslü madde işaretleri yerine sade '-' veya '•' kullanmamak.",
  'Yaratıcı ama belirsiz başlıklar ("Yolculuğum", "Neler Yapabilirim").',
  'Anahtar kelime doldurma (beyaz yazı, gizli metin) — sistem ve İK tarafından elenir.',
  'Doğum tarihi, medeni hal ve TC kimlik no gibi gereksiz veya riskli kişisel veriler.',
];

const TURKEY_NOTES = [
  {
    title: 'Fotoğraf',
    text: "ATS'ye yüklenecek CV'de fotoğraf kullanma (okunmaz, düzeni bozabilir). Doğrudan İK'ya e-postayla gönderdiğin CV'de fotoğraf Türkiye'de hâlâ yaygındır; istersen iki sürüm tut: ATS için fotoğrafsız, e-posta için fotoğraflı. Yurt dışı başvurularında fotoğraf koyma.",
  },
  {
    title: 'Askerlik, sürücü belgesi, seyahat engeli',
    text: 'Özellikle saha/satış ilanlarında sık sorulur. İlan istiyorsa kısa bir "Ek Bilgiler" bölümüne yaz (ör. Askerlik: Yapıldı | Sürücü belgesi: B | Seyahat engeli: Yok). İlan sormuyorsa ekleme.',
  },
  {
    title: 'Başvuru formundaki ön eleme soruları',
    text: '"Çalışma izniniz var mı", "en az X yıl deneyim", "maaş beklentisi" gibi sorular birçok sistemde ilk elemeyi yapar. Dürüst ve dikkatli yanıtla.',
  },
  {
    title: 'Workday, SuccessFactors gibi sistemler',
    text: 'CV yüklemek bazı alanları otomatik doldurur; yüklemeden sonra açılan formda unvan, şirket ve tarihleri mutlaka kontrol edip düzelt.',
  },
  {
    title: 'Kariyer.net',
    text: 'İK uzmanları şehir, sektör, askerlik gibi filtrelerle arama yapabilir; platform profilindeki bu alanları eksiksiz doldur.',
  },
];

export function AtsGuideSection({ onGoToAnalyzer }: AtsGuideSectionProps) {
  return (
    <div className="space-y-10">
      {/* Editorial Hero Banner with Measured Scrim */}
      <header className="relative overflow-hidden rounded-2xl border border-[#DFD9CC] bg-[#0C2127] min-h-[280px] sm:min-h-[320px] flex items-end">
        <EditorialImage
          src={GUIDE_HERO_IMG}
          alt="Optik cam prizma altında temiz CV sayfaları"
          fallbackTitle="ATS Rehberi"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0C2127]/92 via-[#0C2127]/72 to-[#0C2127]/25"
        />
        <div className="relative z-10 max-w-2xl p-7 sm:p-10">
          <p className="text-xs font-semibold tracking-wide text-teal-300">ATS Rehberi</p>
          <h1
            style={{ textWrap: 'balance' }}
            className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl"
          >
            Başvuru takip sistemleri CV&apos;ni nasıl okur?
          </h1>
          <p className="mt-3.5 text-sm leading-relaxed text-teal-50/90 sm:text-base">
            ATS yazılımları estetik tasarımı değil, temiz metin yapısını ödüllendirir. Parse süreci
            bozulursa en güçlü deneyimin bile yanlış alana düşebilir veya tamamen kaybolabilir.
          </p>
        </div>
      </header>

      {/* 3-Step Visual Pipeline */}
      <section aria-label="ATS çalışma adımları" className="grid gap-5 md:grid-cols-3">
        {HOW_IT_WORKS.map((item, idx) => (
          <motion.div
            key={item.step}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: idx * 0.06, ease: EASE_OUT }}
            className="rounded-2xl border border-[#DFD9CC] bg-white p-6"
          >
            <span className="font-mono text-xs font-semibold text-[#B45309]">{item.step}.</span>
            <h2 className="mt-2 text-lg font-bold text-[#0C2127]">{item.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">{item.body}</p>
          </motion.div>
        ))}
      </section>

      {/* Side-by-Side Do / Don't Comparison */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#DFD9CC] bg-white p-6 sm:p-7">
          <div className="flex items-center gap-2 border-b border-[#EAE5DA] pb-4">
            <Check className="h-5 w-5 text-[#0F766E]" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#0C2127]">Yapılması gerekenler</h2>
          </div>
          <ul className="mt-5 space-y-3.5 text-sm leading-relaxed text-stone-700">
            {DO_LIST.map((item) => (
              <li key={item.lead} className="flex items-start gap-2.5">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F766E]" />
                <span>
                  <strong className="font-semibold text-[#0C2127]">{item.lead}</strong>{' '}
                  {item.detail}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-[#DFD9CC] bg-white p-6 sm:p-7">
          <div className="flex items-center gap-2 border-b border-[#EAE5DA] pb-4">
            <X className="h-5 w-5 text-rose-600" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#0C2127]">Kaçınılması gerekenler</h2>
          </div>
          <ul className="mt-5 space-y-3.5 text-sm leading-relaxed text-stone-700">
            {DONT_LIST.map((text) => (
              <li key={text} className="flex items-start gap-2.5">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-600" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Keyword Strategy & Echo Traps */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#DFD9CC] bg-white p-6 sm:p-7 lg:col-span-7">
          <h2 className="text-lg font-bold text-[#0C2127]">Anahtar kelime stratejisi</h2>
          <ol className="mt-4 space-y-3 text-sm leading-relaxed text-stone-700">
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#0F766E] pt-0.5">01</span>
              <span>İlanı dikkatle oku; tekrar eden teknik terimleri, araçları ve sorumlulukları işaretle.</span>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#0F766E] pt-0.5">02</span>
              <span>Gerçekten sahip olduğun becerileri CV&apos;ne ilanın kullandığı yazımla ekle.</span>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#0F766E] pt-0.5">03</span>
              <span>
                Terimleri hem <strong className="font-semibold text-[#0C2127]">Yetenekler</strong>{' '}
                bölümünde hem <strong className="font-semibold text-[#0C2127]">Deneyim</strong>{' '}
                maddelerinde geçirerek gerçek bağlam göster.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#0F766E] pt-0.5">04</span>
              <span>Her ilan için CV&apos;ni küçük ölçüde uyarla; sahip olmadığın beceriyi asla yazma.</span>
            </li>
          </ol>
        </div>

        <div className="xray-dark-grid rounded-2xl border border-[#193A44] bg-[#0C2127] p-6 sm:p-7 text-teal-50 lg:col-span-5">
          <h2 className="text-lg font-bold text-white">Yankı tuzakları ve Türkçe notlar</h2>
          <div className="mt-4 space-y-3.5 text-sm leading-relaxed text-teal-100/85">
            <p>
              Araç, yöntem, sertifika ve unvan adlarını aynen kullan; ancak ilanın{' '}
              <strong className="font-semibold text-white">cümlelerini kopyalama</strong>. 5 ve
              üzeri ardışık kelime kopyaysa işe alımcı kendi cümlesini anında fark eder.
            </p>
            <p>
              %100 anahtar kelime eşleşmesini hedefleme; yalnızca skor için eklenen klişe ifadeler
              CV&apos;nin inandırıcılığını zayıflatır.
            </p>
            <p>
              Türkçe karakterler (ç, ğ, ı, ö, ş, ü) UTF-8 PDF/DOCX&apos;te sorun çıkarmaz; ancak
              dosya adında kullanma. İngilizce terimi parantezde belirtmek eşleşmeyi artırır:{' '}
              <span className="font-mono text-xs text-amber-300">Veri Analizi (Data Analysis)</span>.
            </p>
          </div>
        </div>
      </section>

      {/* Turkey-specific HR Notes */}
      <section className="rounded-2xl border border-[#DFD9CC] bg-white p-6 sm:p-8">
        <h2 className="text-xl font-bold text-[#0C2127]">Türkiye&apos;ye özgü başvuru notları</h2>
        <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {TURKEY_NOTES.map((note) => (
            <div key={note.title} className="space-y-1.5">
              <h3 className="text-sm font-bold text-[#0C2127]">{note.title}</h3>
              <p className="text-sm leading-relaxed text-stone-600">{note.text}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#EAE5DA] pt-6">
          <p className="text-sm text-stone-600">
            CV&apos;nin bu kurallara ne kadar uyduğunu hemen kontrol etmek ister misin?
          </p>
          <button
            type="button"
            onClick={onGoToAnalyzer}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#115E59] cursor-pointer whitespace-nowrap shrink-0"
          >
            Analiz aracına dön
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
