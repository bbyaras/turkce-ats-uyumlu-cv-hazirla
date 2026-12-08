import { useMemo, useState } from 'react';
import { ChevronDown, HelpCircle, MessageSquare, Search } from 'lucide-react';

type FaqCategory = 'all' | 'ats' | 'privacy' | 'files';

interface FaqItem {
  id: string;
  category: Exclude<FaqCategory, 'all'>;
  question: string;
  answer: string;
}

const FAQ_CATEGORIES: Array<{ id: FaqCategory; label: string }> = [
  { id: 'all', label: 'Tümü' },
  { id: 'ats', label: 'ATS ve Puanlama' },
  { id: 'privacy', label: 'Gizlilik ve Hesap' },
  { id: 'files', label: 'Dosya ve Özellikler' },
];

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'what-is-ats',
    category: 'ats',
    question: 'ATS (Başvuru Takip Sistemi) nedir ve CV’mi neden okuyamayabilir?',
    answer:
      'ATS, şirketlerin iş başvurularını topladığı, metne dönüştürdüğü ve adayları deneyim, eğitim ve anahtar kelimelere göre süzdüğü yazılımlardır. Çok sütunlu tasarımlar, tablolar, metin kutuları, üstbilgi/altbilgi içindeki iletişim bilgileri veya görsel olarak kaydedilmiş PDF dosyaları ayrıştırıcıların okuma sırasını bozabilir.',
  },
  {
    id: 'score-meaning',
    category: 'ats',
    question: 'CV Röntgeni puanı ne anlama geliyor? Gerçek ATS puanı mı?',
    answer:
      'ATS yazılımlarının ortak, standart bir puanı yoktur. CV Röntgeni’ndeki 0–100 puanı; okunabilirlik (%40), bölüm/başlık yapısı (%30) ve içerik gücü (%30) kurallarına dayanan şeffaf bir hazırlık göstergesidir. Amaç sayı kovalamak değil, kritik okuma engellerini ve eksik standart bölümleri başvuru öncesinde fark etmektir.',
  },
  {
    id: 'no-ai',
    category: 'ats',
    question: 'Analiz sırasında yapay zekâ kullanılıyor mu?',
    answer:
      'Hayır. CV Röntgeni kural tabanlı ve deterministik bir ayrıştırıcı kullanır. Aynı CV’yi bugün de yarın da yükleseniz aynı bulguları ve aynı puanı alırsınız; rastgele veya tahminî yapay zekâ yorumları üretilmez.',
  },
  {
    id: 'turkish-support',
    category: 'ats',
    question: 'Türkçe başlıkları ve ekleri doğru algılıyor mu?',
    answer:
      'Evet. Araç özellikle Türkçe İK terminolojisi ve Türkçe harfler (ç, ğ, ı, İ, ö, ş, ü) için tasarlanmıştır. "İş Deneyimi", "Eğitim", "Yetenekler", "Özet" gibi standart Türkçe ve İngilizce başlıkları tanır; iş ilanı eşleştirmesinde ek almış kökleri yakalar.',
  },
  {
    id: 'privacy-local',
    category: 'privacy',
    question: 'CV dosyam ve iş ilanı metni sunucuya yükleniyor mu?',
    answer:
      'Hesapsız kullandığınızda CV dosyanız ve iş ilanı metniniz cihazınızdan hiç çıkmaz; PDF/DOCX okuma ve analiz motoru tamamen tarayıcınızda çalışır. Son 3 analiz oturumu varsayılan olarak yalnızca kendi tarayıcınızın yerel depolama alanında (localStorage) tutulur.',
  },
  {
    id: 'account-sync',
    category: 'privacy',
    question: 'Kayıt olup giriş yaparsam ne değişir?',
    answer:
      'Google hesabınızla giriş yaptığınızda profil adınız, hedef pozisyonunuz ve son 3 analiz oturumunuz yalnızca size özel güvenli hesabınızla eşzamanlanır. Böylece farklı bir bilgisayardan girdiğinizde CV metninizi tekrar yüklemeden devam edebilirsiniz. İstediğiniz zaman geçmişi silebilir veya çıkış yapabilirsiniz.',
  },
  {
    id: 'kvkk-photo',
    category: 'privacy',
    question: 'CV’mde fotoğraf, T.C. kimlik no veya doğum tarihi olmalı mı?',
    answer:
      'T.C. kimlik numarası, medeni durum, tam ev adresi ve askerlik belgesi detayları KVKK açısından gereksiz kişisel veri paylaşımıdır ve ATS’ler için değer taşımaz. CV Röntgeni bu tür hassas alanları tespit ettiğinde Gizlilik Uyarıları bölümünde sizi uyarır.',
  },
  {
    id: 'supported-formats',
    category: 'files',
    question: 'Hangi dosya formatları destekleniyor? PDF mi DOCX mi daha iyi?',
    answer:
      'PDF, DOCX, Markdown (.md) ve düz metin (.txt) dosyalarını analiz edebilirsiniz. Metin katmanı düzgün oluşturulmuş tek sütunlu PDF veya DOCX dosyaları çoğu ATS tarafından sorunsuz okunur. Taranmış görüntü (resim) PDF’ler metin içermediği için kritik uyarı verir.',
  },
  {
    id: 'compare-feature',
    category: 'files',
    question: 'CV Karşılaştırma özelliği nasıl çalışır?',
    answer:
      'Üst menüdeki Karşılaştır sekmesinden eski ve güncellenmiş iki CV sürümünüzü aynı anda yükleyip isteğe bağlı ortak bir iş ilanıyla kıyaslayabilirsiniz. Sistem puan farkını, kapanan/yeni oluşan bulguları ve kazanılan anahtar kelimeleri yan yana tabloda gösterir.',
  },
  {
    id: 'pdf-report',
    category: 'files',
    question: 'Analiz sonuçlarımı PDF rapor olarak paylaşabilir miyim?',
    answer:
      'Evet. Analiz sonuç ekranındaki "PDF Raporu Al" düğmesiyle hangi bölümlerin rapora gireceğini seçebilir, dilerseniz e-posta ve telefon gibi kişisel bilgileri otomatik maskeleyerek temiz bir A4 özet raporu indirebilir veya yazdırabilirsiniz.',
  },
];

interface FaqSectionProps {
  onGoToContact: () => void;
  onGoToAnalyzer: () => void;
}

export function FaqSection({ onGoToContact, onGoToAnalyzer }: FaqSectionProps) {
  const [category, setCategory] = useState<FaqCategory>('all');
  const [search, setSearch] = useState('');
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({
    'what-is-ats': true,
    'privacy-local': true,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR');
    return FAQ_ITEMS.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.question.toLocaleLowerCase('tr-TR').includes(q) ||
        item.answer.toLocaleLowerCase('tr-TR').includes(q)
      );
    });
  }, [category, search]);

  const toggleItem = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="max-w-3xl">
        <p className="text-xs font-semibold tracking-wide text-[#0F766E]">
          Yardım Merkezi · Sıkça Sorulan Sorular
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0C2127] sm:text-4xl">
          Sıkça Sorulan Sorular (SSS)
        </h1>
        <p className="mt-3 text-base leading-relaxed text-stone-600">
          ATS uyumluluk kuralları, gizlilik yaklaşımımız, desteklenen dosya türleri ve hesap
          özellikleri hakkında en çok merak edilen yanıtlar.
        </p>
      </section>

      {/* Search & Category Filter */}
      <section
        aria-label="Soru filtreleme"
        className="flex flex-col gap-4 rounded-2xl border border-[#DFD9CC] bg-white p-5 sm:flex-row sm:items-center sm:justify-between shadow-[0_10px_28px_-24px_rgba(12,33,39,0.14)]"
      >
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="SSS kategorileri">
          {FAQ_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(cat.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0C2127] text-white'
                    : 'border border-[#E6E1D6] bg-[#FAF8F4] text-stone-700 hover:border-[#CFC8B9] hover:text-[#0C2127]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Sorularda ara"
            placeholder="Sorularda ara…"
            className="w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] py-2 pr-3 pl-9 text-sm text-[#0C2127] placeholder:text-stone-400 focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
          />
        </div>
      </section>

      {/* Accordion List */}
      <section aria-label="Soru ve yanıtlar" className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-[#DFD9CC] bg-white p-8 text-center">
            <HelpCircle className="mx-auto h-7 w-7 text-stone-400" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-[#0C2127]">
              Aramanızla eşleşen soru bulunamadı.
            </p>
            <p className="mt-1 text-xs text-stone-500">
              Farklı bir anahtar kelime deneyebilir veya doğrudan bize yazabilirsiniz.
            </p>
          </div>
        ) : (
          filtered.map((item) => {
            const isOpen = Boolean(openIds[item.id]);
            return (
              <div
                key={item.id}
                className={`overflow-hidden rounded-2xl border transition-colors ${
                  isOpen
                    ? 'border-[#0F766E]/45 bg-white shadow-[0_12px_28px_-24px_rgba(15,118,110,0.28)]'
                    : 'border-[#DFD9CC] bg-white/95 hover:border-[#CCC5B6]'
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleItem(item.id)}
                  className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-700"
                >
                  <span className="text-sm font-bold text-[#0C2127] sm:text-base">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-stone-500 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#0F766E]' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-[#EFECE4] px-6 py-4 text-sm leading-relaxed text-stone-600">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>

      {/* Bottom CTA Strip */}
      <section className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#DFD9CC] bg-[#FAF8F4] p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-bold text-[#0C2127]">Aradığın yanıtı bulamadın mı?</h2>
          <p className="mt-1 text-sm text-stone-600">
            Önerin, sorun veya kurumsal talebin için bize doğrudan ulaşabilirsin.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onGoToContact}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#115E59] cursor-pointer"
          >
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            Bize Ulaşın
          </button>
          <button
            type="button"
            onClick={onGoToAnalyzer}
            className="inline-flex items-center gap-2 rounded-xl border border-[#D4CEC0] bg-white px-4 py-2.5 text-sm font-semibold text-[#0C2127] transition-colors hover:bg-[#F5F2EB] cursor-pointer"
          >
            CV Analizine Dön
          </button>
        </div>
      </section>
    </div>
  );
}
