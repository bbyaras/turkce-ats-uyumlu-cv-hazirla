import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CircleDashed,
  LayoutList,
} from 'lucide-react';
import type { StructureBand, StructureEvaluation } from '../engine/structureScore';

interface StructureGaugeCardProps {
  evaluation: StructureEvaluation;
  onJumpToLine: (lineNum: number) => void;
}

const BAND_THEME: Record<
  StructureBand,
  { text: string; softBg: string; ring: string }
> = {
  strong: {
    text: 'text-[#0F766E]',
    softBg: 'bg-teal-50/75',
    ring: 'ring-teal-200/80',
  },
  moderate: {
    text: 'text-[#B45309]',
    softBg: 'bg-amber-50/80',
    ring: 'ring-amber-200/80',
  },
  weak: {
    text: 'text-rose-700',
    softBg: 'bg-rose-50/80',
    ring: 'ring-rose-200/80',
  },
};

export function StructureGaugeCard({
  evaluation,
  onJumpToLine,
}: StructureGaugeCardProps) {
  const theme = BAND_THEME[evaluation.band];

  return (
    <section
      aria-labelledby="structure-gauge-heading"
      className="rounded-2xl border border-[#DFD9CC] bg-white p-6 sm:p-7 shadow-[0_14px_40px_-24px_rgba(12,33,39,0.14)]"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2.5">
          <div
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1 ${theme.softBg} ${theme.text} ${theme.ring}`}
          >
            <LayoutList className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3
                id="structure-gauge-heading"
                className="text-base font-bold tracking-tight text-[#0C2127] sm:text-lg"
              >
                Bölüm ve Başlık Yapısı
              </h3>
              <span className="font-mono text-xs text-stone-500 tabular-nums whitespace-nowrap">
                {evaluation.coreFoundCount}/{evaluation.coreTotalCount} temel bölüm ·{' '}
                {evaluation.detectedHeadingCount} başlık algılandı
              </span>
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-stone-600 sm:text-sm">
              {evaluation.summary}
            </p>
          </div>
        </div>

        {/* Standard sections checklist grid */}
        <ul
          aria-label="Standart CV bölümleri durumu"
          className="grid gap-2 sm:grid-cols-2"
        >
          {evaluation.sections.map((sec) => (
            <li
              key={sec.kind}
              className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                sec.kind === 'ek' ? 'sm:col-span-2' : ''
              } ${
                sec.found
                  ? 'border-[#E6E1D6] bg-[#FAF8F4]'
                  : sec.required
                    ? 'border-rose-200/80 bg-rose-50/40'
                    : 'border-[#ECE7DC] bg-[#FAF8F4]/55'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {sec.found ? (
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-[#0F766E]"
                    aria-hidden="true"
                  />
                ) : sec.required ? (
                  <AlertCircle
                    className="h-4 w-4 shrink-0 text-rose-600"
                    aria-hidden="true"
                  />
                ) : (
                  <CircleDashed
                    className="h-4 w-4 shrink-0 text-stone-400"
                    aria-hidden="true"
                  />
                )}

                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#0C2127]">{sec.label}</p>
                  <p className="truncate text-[11px] text-stone-500">
                    {sec.found
                      ? `Okunan: "${sec.detectedTitle}"`
                      : sec.required
                        ? 'Eksik · Temel ATS bölümü'
                        : 'Bulunmadı · Önerilen'}
                  </p>
                </div>
              </div>

              {sec.found && sec.line !== null ? (
                <button
                  type="button"
                  onClick={() => onJumpToLine(sec.line!)}
                  aria-label={`${sec.label} başlığı için ${sec.line}. satıra git`}
                  className="inline-flex shrink-0 items-center gap-1 rounded border border-[#DDD7C9] bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-[#0F766E] transition-colors hover:border-teal-400 hover:bg-teal-50 cursor-pointer tabular-nums"
                >
                  S.{sec.line}
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </button>
              ) : (
                <span
                  className={`shrink-0 text-[11px] font-medium ${
                    sec.required ? 'text-rose-700' : 'text-stone-400'
                  }`}
                >
                  {sec.required ? 'Eksik' : 'Opsiyonel'}
                </span>
              )}
            </li>
          ))}
        </ul>

        {evaluation.headingIssues.length > 0 && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/60 px-3.5 py-2.5 text-xs text-amber-950">
            <AlertTriangle
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309]"
              aria-hidden="true"
            />
            <span>
              <strong className="font-semibold">Yapı netliği uyarısı:</strong>{' '}
              {evaluation.headingIssues.join(' · ')}.
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
