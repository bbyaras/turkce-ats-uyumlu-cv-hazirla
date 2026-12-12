import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, Copy, Download, Eye, ScanSearch, X } from 'lucide-react';
import { CV_TEMPLATES, type CvTemplateItem, type TemplateCategory } from '../data/content';
import { EditorialImage } from './EditorialImage';

interface TemplatesSectionProps {
  onLoadIntoAnalyzer: (template: CvTemplateItem) => void;
}

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];
const TEMPLATES_BANNER_IMG = '/src/assets/images/templates_paper_craft_1796242805228.jpg';

const CATEGORY_TABS: Array<{ id: TemplateCategory; label: string }> = [
  { id: 'all', label: 'Tümü' },
  { id: 'tech', label: 'Teknoloji & Veri' },
  { id: 'business', label: 'İş, Ürün & Finans' },
  { id: 'marketing-design', label: 'Pazarlama & Tasarım' },
  { id: 'entry', label: 'Yeni Mezun & Staj' },
  { id: 'global-html', label: 'İngilizce & HTML' },
];

const MINI_PREVIEWS: Record<string, { heading: string; role: string; accent: string }> = {
  'cv-tr': { heading: 'AD SOYAD', role: 'Kıdemli Yazılım Mühendisi · Python · AWS', accent: 'bg-[#0F766E]' },
  'cv-yeni-mezun-tr': { heading: 'AD SOYAD', role: 'Bilgisayar Müh. Yeni Mezun · Staj & Projeler', accent: 'bg-[#0D9488]' },
  'cv-urun-tr': { heading: 'AD SOYAD', role: 'Kıdemli Ürün Yöneticisi · ARR · A/B Testi', accent: 'bg-[#0C2127]' },
  'cv-veri-tr': { heading: 'AD SOYAD', role: 'Kıdemli Veri Analisti · SQL · Power BI · Python', accent: 'bg-[#0F766E]' },
  'cv-pazarlama-tr': { heading: 'AD SOYAD', role: 'Dijital Pazarlama Uzmanı · ROAS · SEO · GA4', accent: 'bg-[#C26D2D]' },
  'cv-tasarim-tr': { heading: 'AD SOYAD', role: 'UI/UX Ürün Tasarımcısı · Figma · Design System', accent: 'bg-[#115E59]' },
  'cv-finans-tr': { heading: 'AD SOYAD', role: 'Kıdemli Finans Uzmanı · FP&A · UFRS · SAP', accent: 'bg-[#1E3A4C]' },
  'cv-satis-tr': { heading: 'AD SOYAD', role: 'Bölge Satış Müdürü · CRM · Bayi Ağı', accent: 'bg-[#B45309]' },
  'cv-en': { heading: 'FIRST LAST', role: 'Senior Software Engineer · FastAPI · AWS', accent: 'bg-[#0C2127]' },
  'cv-html': { heading: 'A4 YAZDIRMA HTML', role: 'Tek Sütunlu Temiz Baskı CSS Düzeni', accent: 'bg-[#115E59]' },
};

// Önizlemede şablonun gerçek bölüm sırası gösterilir (Markdown "## " ya da HTML <h2>).
const sectionTitles = (content: string) =>
  [...content.matchAll(/^## (.+?)\s*$|<h2[^>]*>(.*?)<\/h2>/gm)].map((m) => m[1] ?? m[2]);

export function TemplatesSection({ onLoadIntoAnalyzer }: TemplatesSectionProps) {
  const [activeCategory, setActiveCategory] = useState<TemplateCategory>('all');
  const [previewItem, setPreviewItem] = useState<CvTemplateItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visibleTemplates = useMemo(
    () =>
      activeCategory === 'all'
        ? CV_TEMPLATES
        : CV_TEMPLATES.filter((t) => t.category === activeCategory),
    [activeCategory],
  );

  const handleDownload = (tpl: CvTemplateItem) => {
    const mime = tpl.format === 'HTML' ? 'text/html;charset=utf-8' : 'text/markdown;charset=utf-8';
    const blob = new Blob([tpl.content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = tpl.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async (tpl: CvTemplateItem) => {
    try {
      await navigator.clipboard.writeText(tpl.content);
      setCopiedId(tpl.id);
      setTimeout(() => setCopiedId((curr) => (curr === tpl.id ? null : curr)), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="space-y-8">
      {/* Editorial Showcase Banner */}
      <header className="relative overflow-hidden rounded-2xl border border-[#DFD9CC] bg-[#0C2127] min-h-[250px] sm:min-h-[280px] flex items-end">
        <EditorialImage
          src={TEMPLATES_BANNER_IMG}
          alt="Bakır ataç ve deniz camı ile katmanlı A4 CV şablon kağıtları"
          fallbackTitle="ATS Uyumlu Şablonlar"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0C2127]/92 via-[#0C2127]/72 to-[#0C2127]/20"
        />
        <div className="relative z-10 max-w-2xl p-7 sm:p-10">
          <p className="text-xs font-semibold tracking-wide text-amber-300">ATS Uyumlu Şablonlar</p>
          <h1
            style={{ textWrap: 'balance' }}
            className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl"
          >
            Temiz, tek sütunlu CV şablonları
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-teal-50/90 sm:text-base">
            Dilediğin şablonu
            önizleyebilir, indirebilir veya tek tıkla analiz aracında deneyebilirsin.
          </p>
        </div>
      </header>

      {/* Category filter bar */}
      <div
        role="tablist"
        aria-label="Şablon kategorileri"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFD9CC] bg-white px-5 py-3.5"
      >
        <div className="flex flex-wrap gap-2">
          {CATEGORY_TABS.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(cat.id)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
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
        <span className="font-mono text-xs text-stone-500 tabular-nums">
          {visibleTemplates.length} şablon
        </span>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {visibleTemplates.map((tpl, idx) => {
          const mini = MINI_PREVIEWS[tpl.id] ?? {
            heading: tpl.title,
            role: tpl.roleArea,
            accent: 'bg-[#0F766E]',
          };
          return (
            <motion.article
              key={tpl.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: idx * 0.05, ease: EASE_OUT }}
              className="flex flex-col justify-between rounded-2xl border border-[#DFD9CC] bg-white p-6 transition-colors hover:border-[#C7BFB0]"
            >
              <div>
                {/* Miniature visual A4 document sheet preview */}
                <div className="mb-5 rounded-xl border border-[#EAE5DA] bg-[#FAF8F4] p-4">
                  <div className="rounded-lg border border-[#E5E0D5] bg-white p-3.5 shadow-2xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xs font-bold tracking-tight text-[#0C2127]">
                        {mini.heading}
                      </span>
                      <span className={`h-1.5 w-8 rounded-full ${mini.accent}`} aria-hidden="true" />
                    </div>
                    <p className="mt-1 truncate text-[11px] text-stone-500">{mini.role}</p>
                    <ol className="mt-2.5 flex flex-wrap gap-1" aria-label="Bölüm sırası">
                      {sectionTitles(tpl.content).map((title) => (
                        <li key={title} className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] text-stone-600">
                          {title}
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>

                {/* Quiet unboxed metadata */}
                <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                  <span className="font-medium text-[#0F766E]">{tpl.format}</span>
                  <span aria-hidden="true">·</span>
                  <span>{tpl.language}</span>
                  <span aria-hidden="true">·</span>
                  <span>{tpl.roleArea}</span>
                </div>

                <h2 className="mt-2 text-lg font-bold text-[#0C2127]">{tpl.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">{tpl.subtitle}</p>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-[#EFECE4] pt-4">
                {tpl.canAnalyzeDirectly && (
                  <button
                    type="button"
                    onClick={() => onLoadIntoAnalyzer(tpl)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#115E59] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <ScanSearch className="h-3.5 w-3.5" aria-hidden="true" />
                    Analizde Dene
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setPreviewItem(tpl)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CEC0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0C2127] transition-colors hover:bg-[#FAF8F4] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Eye className="h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
                  Önizle
                </button>

                <button
                  type="button"
                  onClick={() => handleDownload(tpl)} title={tpl.filename} aria-label={`${tpl.filename} dosyasını indir`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CEC0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0C2127] transition-colors hover:bg-[#FAF8F4] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
                  İndir
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopy(tpl)}
                  aria-label={`${tpl.title} içeriğini kopyala`}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-100 hover:text-[#0C2127] cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedId === tpl.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                      Kopyalandı
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Kopyala
                    </>
                  )}
                </button>
              </div>
            </motion.article>
          );
        })}
      </div>

      {/* Animated Template Preview Modal */}
      <AnimatePresence>
        {previewItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C2127]/55 p-4 backdrop-blur-xs"
            onClick={() => setPreviewItem(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="preview-dialog-title"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#DFD9CC] bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between gap-4 border-b border-[#EAE5DA] px-6 py-4">
                <div className="min-w-0">
                  <h3 id="preview-dialog-title" className="truncate text-base font-bold text-[#0C2127]">
                    {previewItem.title}
                  </h3>
                  <p className="text-xs text-stone-500">
                    {previewItem.filename} · {previewItem.format}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  aria-label="Önizlemeyi kapat"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-[#0C2127] cursor-pointer"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto bg-[#0C2127] p-5">
                <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-teal-50">
                  {previewItem.content}
                </pre>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#EAE5DA] bg-[#FAF8F4] px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => handleDownload(previewItem)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CEC0] bg-white px-4 py-2 text-xs font-semibold text-[#0C2127] hover:bg-stone-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  İndir
                </button>
                {previewItem.canAnalyzeDirectly && (
                  <button
                    type="button"
                    onClick={() => {
                      const chosen = previewItem;
                      setPreviewItem(null);
                      onLoadIntoAnalyzer(chosen);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59] cursor-pointer"
                  >
                    <ScanSearch className="h-3.5 w-3.5" aria-hidden="true" />
                    Analizde Dene
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
