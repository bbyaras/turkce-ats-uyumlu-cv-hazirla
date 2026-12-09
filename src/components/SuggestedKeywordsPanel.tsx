import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Check,
  CheckCircle2,
  Copy,
  Heading2,
  Plus,
  RefreshCw,
  Tag,
} from 'lucide-react';
import type { AnalysisResult } from '../engine/types';
import {
  buildSuggestedKeywords,
  type SuggestedKeywordItem,
  type SuggestionCategory,
} from '../engine/keywordSuggestions';

interface SuggestedKeywordsPanelProps {
  result: AnalysisResult;
  hasJobInput: boolean;
  canApplyToCvText: boolean;
  onApplyKeyword: (item: SuggestedKeywordItem) => void;
}

type FilterKey = 'all' | SuggestionCategory;

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

const CATEGORY_META: Record<
  SuggestionCategory,
  {
    label: string;
    shortLabel: string;
    accentText: string;
    accentBorder: string;
    accentBg: string;
  }
> = {
  missing_job: {
    label: 'Eksik ilan kelimesi',
    shortLabel: 'Eksik İlan Kelimeleri',
    accentText: 'text-[#0F766E]',
    accentBorder: 'border-l-[#0F766E]',
    accentBg: 'bg-teal-50/70',
  },
  replace: {
    label: 'Düzeltilecek ifade',
    shortLabel: 'Düzeltilecek İfadeler',
    accentText: 'text-[#B45309]',
    accentBorder: 'border-l-[#B45309]',
    accentBg: 'bg-amber-50/70',
  },
  heading: {
    label: 'Eksik standart başlık',
    shortLabel: 'Standart Başlıklar',
    accentText: 'text-[#0C2127]',
    accentBorder: 'border-l-[#0C2127]',
    accentBg: 'bg-stone-100/80',
  },
};

function CategoryIcon({ category }: { category: SuggestionCategory }) {
  if (category === 'missing_job') {
    return <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
  if (category === 'replace') {
    return <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
  return <Heading2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
}

export function SuggestedKeywordsPanel({
  result,
  hasJobInput,
  canApplyToCvText,
  onApplyKeyword,
}: SuggestedKeywordsPanelProps) {
  const report = useMemo(() => buildSuggestedKeywords(result), [result]);
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAllMissing, setCopiedAllMissing] = useState(false);

  const effectiveFilter: FilterKey =
    activeFilter === 'missing_job' && report.missingJobCount === 0
      ? 'all'
      : activeFilter === 'replace' && report.replaceCount === 0
        ? 'all'
        : activeFilter === 'heading' && report.headingCount === 0
          ? 'all'
          : activeFilter;

  const visibleItems = useMemo(() => {
    if (effectiveFilter === 'all') return report.items;
    return report.items.filter((item) => item.category === effectiveFilter);
  }, [report.items, effectiveFilter]);

  const copyText = async (text: string, token: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for restricted iframe clipboard contexts
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(token);
    window.setTimeout(() => {
      setCopiedId((current) => (current === token ? null : current));
    }, 1600);
  };

  const handleCopyAllMissing = async () => {
    const missingTerms = report.items
      .filter((i) => i.category === 'missing_job')
      .map((i) => i.term);
    if (missingTerms.length === 0) return;
    await copyText(missingTerms.join(', '), '__all_missing__');
    setCopiedAllMissing(true);
    window.setTimeout(() => setCopiedAllMissing(false), 1800);
  };

  const filterTabs: Array<{ key: FilterKey; label: string; count: number }> = [
    { key: 'all', label: 'Tümü', count: report.items.length },
    { key: 'missing_job', label: 'Eksik İlan Kelimeleri', count: report.missingJobCount },
    { key: 'replace', label: 'Düzeltilecek İfadeler', count: report.replaceCount },
    { key: 'heading', label: 'Standart Başlıklar', count: report.headingCount },
  ];

  return (
    <motion.section
      aria-label="Önerilen Kelimeler"
      data-testid="suggested-keywords-panel"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: EASE_OUT }}
      className="rounded-2xl border border-[#DFD9CC] bg-white p-6 shadow-[0_14px_34px_-24px_rgba(12,33,39,0.18)]"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFECE4] pb-5">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-wide text-[#0F766E]">
            Analize Dayalı Kelime Rehberi
          </p>
          <h3 className="mt-1 text-xl font-bold tracking-tight text-[#0C2127]">
            Önerilen Kelimeler
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
            CV&apos;deki eksik ilan anahtar kelimeleri, güçlendirilmesi gereken klişe veya pasif
            ifadeler ve eksik standart ATS başlıkları aşağıda listelenir.
          </p>

          {/* Clean unboxed typographic summary */}
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-stone-500">
            <span>
              <strong className="font-semibold text-[#0F766E] tabular-nums">
                {report.missingJobCount}
              </strong>{' '}
              eksik ilan kelimesi
            </span>
            <span aria-hidden="true" className="text-stone-300">
              ·
            </span>
            <span>
              <strong className="font-semibold text-[#B45309] tabular-nums">
                {report.replaceCount}
              </strong>{' '}
              düzeltilecek ifade
            </span>
            <span aria-hidden="true" className="text-stone-300">
              ·
            </span>
            <span>
              <strong className="font-semibold text-[#0C2127] tabular-nums">
                {report.headingCount}
              </strong>{' '}
              standart başlık
            </span>
          </div>
        </div>

        {report.missingJobCount > 0 && (
          <button
            type="button"
            onClick={() => void handleCopyAllMissing()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CEC0] bg-[#FAF8F4] px-3.5 py-2 text-xs font-semibold text-[#0C2127] transition-colors hover:border-[#0F766E] hover:bg-teal-50/50 hover:text-[#0F766E] cursor-pointer whitespace-nowrap shrink-0"
          >
            {copiedAllMissing ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                Eksikler kopyalandı
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
                Tüm eksikleri kopyala ({report.missingJobCount})
              </>
            )}
          </button>
        )}
      </div>

      {/* Empty / All Clear State */}
      {report.items.length === 0 ? (
        <div className="mt-5 flex items-start gap-3 rounded-xl border border-teal-200/80 bg-teal-50/50 p-4">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#0F766E]" aria-hidden="true" />
          <div className="text-sm leading-relaxed text-[#0C2127]">
            <p className="font-semibold">
              Eksik veya düzeltilmesi gereken anahtar kelime tespit edilmedi.
            </p>
            <p className="mt-1 text-stone-600">
              {hasJobInput
                ? 'Temel ATS başlıkların, ifade gücün ve yapıştırdığın iş ilanındaki anahtar kelimeler uyumlu görünüyor.'
                : 'Temel ATS başlıkların ve ifadelerin temiz görünüyor. Bir iş ilanı metni yapıştırırsan ilana özel eksik anahtar kelimeler de burada listelenir.'}
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* Category Filter Bar */}
          <div
            role="tablist"
            aria-label="Önerilen kelime kategorileri"
            className="mt-5 flex flex-wrap items-center gap-2"
          >
            {filterTabs
              .filter((tab) => tab.key === 'all' || tab.count > 0)
              .map((tab) => {
                const isSelected = effectiveFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveFilter(tab.key)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'border-[#0C2127] bg-[#0C2127] text-white'
                        : 'border-[#DFD9CC] bg-[#FAF8F4] text-stone-700 hover:border-[#C7BFB0] hover:bg-white'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        isSelected ? 'text-teal-300' : 'text-stone-500'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
          </div>

          {/* Suggestions Grid */}
          <ul className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2" role="list">
            <AnimatePresence initial={false} mode="popLayout">
              {visibleItems.map((item) => {
                const meta = CATEGORY_META[item.category];
                const isCopied = copiedId === item.id;

                return (
                  <motion.li
                    key={item.id}
                    layout="position"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.2, ease: EASE_OUT }}
                    className={`flex flex-col justify-between rounded-xl border border-[#E5E0D5] border-l-[3px] ${meta.accentBorder} bg-[#FAF8F4]/80 p-4`}
                  >
                    <div>
                      {/* Category label + line numbers */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wide ${meta.accentText}`}
                        >
                          <CategoryIcon category={item.category} />
                          {meta.label}
                        </span>
                        {item.lines.length > 0 && (
                          <span className="font-mono text-[11px] text-stone-500 tabular-nums">
                            Satır {item.lines.slice(0, 4).join(', ')}
                            {item.lines.length > 4 ? '…' : ''}
                          </span>
                        )}
                      </div>

                      {/* Term */}
                      <p className="mt-2 font-mono text-sm font-bold text-[#0C2127] break-words">
                        {item.term}
                      </p>

                      {/* Reason */}
                      <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                        {item.reason}
                      </p>

                      {/* Replacement suggestions for weak / cliche / echo phrases */}
                      {item.category === 'replace' && item.replacements.length > 0 && (
                        <div className="mt-3 border-t border-[#E8E3D8] pt-2.5">
                          <p className="text-[11px] font-semibold text-stone-500">
                            Yerine kullanabileceğin güçlü ifadeler (kopyalamak için tıkla):
                          </p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {item.replacements.map((rep) => {
                              const repToken = `${item.id}:${rep}`;
                              const repCopied = copiedId === repToken;
                              return (
                                <button
                                  key={rep}
                                  type="button"
                                  onClick={() => void copyText(rep, repToken)}
                                  aria-label={`Önerilen ifadeyi kopyala: ${rep}`}
                                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                                    repCopied
                                      ? 'border-[#0F766E] bg-teal-50 text-[#0F766E]'
                                      : 'border-[#DFD9CC] bg-white text-[#0C2127] hover:border-[#0F766E] hover:text-[#0F766E]'
                                  }`}
                                >
                                  {repCopied ? (
                                    <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  ) : (
                                    <Copy className="h-3 w-3 shrink-0 text-stone-400" aria-hidden="true" />
                                  )}
                                  <span>{rep}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Action Row for insertable items */}
                    {item.canInsert && (
                      <div className="mt-3.5 flex flex-wrap items-center justify-end gap-2 border-t border-[#EAE5DA] pt-3">
                        <button
                          type="button"
                          onClick={() => void copyText(item.term, item.id)}
                          aria-label={`${item.term} ifadesini kopyala`}
                          className="inline-flex items-center gap-1 rounded-md border border-[#D4CEC0] bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 transition-colors hover:border-[#0C2127] hover:text-[#0C2127] cursor-pointer whitespace-nowrap"
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                              Kopyalandı
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
                              Kopyala
                            </>
                          )}
                        </button>

                        {canApplyToCvText && (
                          <button
                            type="button"
                            onClick={() => onApplyKeyword(item)}
                            aria-label={`${item.term} ifadesini CV metnine ekle`}
                            className="inline-flex items-center gap-1 rounded-md bg-[#0F766E] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#115E59] active:scale-[0.98] cursor-pointer whitespace-nowrap"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            CV&apos;ye ekle
                          </button>
                        )}
                      </div>
                    )}
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>

          {/* Helpful footer hint */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFECE4] pt-3.5 text-xs text-stone-500">
            <span>
              Yalnızca gerçekten sahip olduğun beceri ve deneyimleri CV&apos;ne ekle; aksi mülakatta
              hemen anlaşılır.
            </span>
            {!canApplyToCvText && (report.missingJobCount > 0 || report.headingCount > 0) && (
              <span className="font-medium text-[#0C2127]">
                Tek tıkla eklemek için metin yapıştırma alanını kullanabilirsin.
              </span>
            )}
          </div>
        </>
      )}
    </motion.section>
  );
}
