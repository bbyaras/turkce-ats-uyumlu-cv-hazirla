import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Lightbulb,
} from 'lucide-react';
import type { ProTip, TipPriority, TipTargetTab } from '../engine/proTips';

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];
const INITIAL_VISIBLE = 4;

interface ProTipsPanelProps {
  tips: ProTip[];
  resultKey: string;
  onJumpToLine: (lineNum: number) => void;
  onSelectTab: (tab: TipTargetTab) => void;
}

const PRIORITY_STYLE: Record<
  TipPriority,
  { label: string; border: string; text: string }
> = {
  urgent: {
    label: 'Kritik engel',
    border: 'border-l-rose-600',
    text: 'text-rose-700',
  },
  high: {
    label: 'Yüksek etki',
    border: 'border-l-[#C26D2D]',
    text: 'text-[#B45309]',
  },
  polish: {
    label: 'İnce ayar',
    border: 'border-l-[#0F766E]',
    text: 'text-[#0F766E]',
  },
};

const TAB_LINK_LABEL: Record<TipTargetTab, string> = {
  xray: 'Röntgende incele',
  findings: 'Bulguları incele',
  job: 'İlan eşleşmesine git',
  privacy: 'Gizlilik sekmesine git',
};

export function ProTipsPanel({
  tips,
  resultKey,
  onJumpToLine,
  onSelectTab,
}: ProTipsPanelProps) {
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    setCompletedIds([]);
    setExpanded(false);
  }, [resultKey]);

  if (tips.length === 0) return null;

  const urgentCount = tips.filter((t) => t.priority === 'urgent').length;
  const visibleTips = expanded ? tips : tips.slice(0, INITIAL_VISIBLE);
  const hiddenCount = Math.max(0, tips.length - INITIAL_VISIBLE);

  const toggleDone = (id: string) => {
    setCompletedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <section
      aria-labelledby="pro-tips-heading"
      className="rounded-2xl border border-[#DFD9CC] bg-white p-6 sm:p-7 shadow-[0_14px_40px_-24px_rgba(12,33,39,0.14)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EAE5DA] pb-4">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ${
              urgentCount > 0
                ? 'bg-amber-50 text-[#B45309] ring-amber-200/80'
                : 'bg-teal-50 text-[#0F766E] ring-teal-200/80'
            }`}
          >
            <Lightbulb className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-baseline gap-2">
              <h3
                id="pro-tips-heading"
                className="text-base font-bold tracking-tight text-[#0C2127] sm:text-lg"
              >
                Pro İpuçları
              </h3>
              <span className="font-mono text-xs text-stone-400">
                · {tips.length} öneri
              </span>
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-stone-500 sm:text-sm">
              {urgentCount > 0
                ? 'Analiz sonucuna göre önce kritik engelleri kaldır, ardından diğer iyileştirmeleri uygula.'
                : 'Analiz çıktısına göre CV’ni güçlendirecek öncelikli ve somut aksiyonlar.'}
            </p>
          </div>
        </div>

        <span
          aria-live="polite"
          className="font-mono text-xs font-medium text-stone-500 tabular-nums whitespace-nowrap"
        >
          {completedIds.length} / {tips.length} uygulandı
        </span>
      </div>

      <div className="mt-5 grid gap-3.5 md:grid-cols-2">
        {visibleTips.map((tip, idx) => {
          const style = PRIORITY_STYLE[tip.priority];
          const isDone = completedIds.includes(tip.id);
          return (
            <motion.article
              key={tip.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: idx * 0.035, ease: EASE_OUT }}
              className={`flex flex-col justify-between rounded-xl border border-[#EAE5DA] border-l-[3px] ${style.border} p-4 transition-colors ${
                isDone ? 'bg-[#FAF8F4]/60 opacity-75' : 'bg-[#FAF8F4]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px]">
                      <span className={`font-semibold ${style.text}`}>{style.label}</span>
                      <span aria-hidden="true" className="text-stone-300">
                        ·
                      </span>
                      <span className="font-medium text-stone-600">{tip.categoryLabel}</span>
                      <span aria-hidden="true" className="text-stone-300">
                        ·
                      </span>
                      <span className="font-mono text-stone-500">{tip.impact}</span>
                    </div>

                    <h4
                      className={`mt-1.5 text-sm font-bold leading-snug text-[#0C2127] ${
                        isDone ? 'line-through decoration-stone-400' : ''
                      }`}
                    >
                      {tip.title}
                    </h4>
                  </div>

                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isDone}
                    aria-label={`"${tip.title}" ipucunu uygulandı olarak işaretle`}
                    onClick={() => toggleDone(tip.id)}
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                      isDone
                        ? 'border-[#0F766E] bg-[#0F766E] text-white'
                        : 'border-[#CFC8B9] bg-white text-transparent hover:border-[#0F766E]'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-stone-600">{tip.action}</p>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#ECE7DC] pt-2.5 text-xs">
                {tip.lines.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => onJumpToLine(tip.lines[0])}
                    aria-label={`${tip.title} için röntgende ${tip.lines[0]}. satıra git`}
                    className="inline-flex items-center gap-1 font-mono font-medium text-[#0F766E] transition-colors hover:text-[#115E59] cursor-pointer tabular-nums"
                  >
                    Satır {tip.lines[0]}
                    {tip.lines.length > 1 ? ` (+${tip.lines.length - 1})` : ''}
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectTab(tip.targetTab)}
                    className="inline-flex items-center gap-1 font-semibold text-[#0F766E] transition-colors hover:text-[#115E59] cursor-pointer"
                  >
                    {TAB_LINK_LABEL[tip.targetTab]}
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}

                {isDone && (
                  <span className="font-medium text-[#0F766E]">Uygulandı</span>
                )}
              </div>
            </motion.article>
          );
        })}
      </div>

      {hiddenCount > 0 && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD7C9] bg-[#FAF8F4] px-3.5 py-1.5 text-xs font-semibold text-[#0C2127] transition-colors hover:border-[#BDB6A6] hover:bg-white cursor-pointer"
          >
            {expanded ? (
              <>
                Daha az göster
                <ChevronUp className="h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
              </>
            ) : (
              <>
                Tüm ipuçlarını göster (+{hiddenCount})
                <ChevronDown className="h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      )}
    </section>
  );
}
