import { motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CircleDashed,
  LayoutList,
} from 'lucide-react';
import type { StructureBand, StructureEvaluation } from '../engine/structureScore';

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface StructureGaugeCardProps {
  evaluation: StructureEvaluation;
  onJumpToLine: (lineNum: number) => void;
}

const BAND_THEME: Record<
  StructureBand,
  { stroke: string; text: string; softBg: string; ring: string }
> = {
  strong: {
    stroke: '#0F766E',
    text: 'text-[#0F766E]',
    softBg: 'bg-teal-50/75',
    ring: 'ring-teal-200/80',
  },
  moderate: {
    stroke: '#C26D2D',
    text: 'text-[#B45309]',
    softBg: 'bg-amber-50/80',
    ring: 'ring-amber-200/80',
  },
  weak: {
    stroke: '#BE123C',
    text: 'text-rose-700',
    softBg: 'bg-rose-50/80',
    ring: 'ring-rose-200/80',
  },
};

const GAUGE_CX = 130;
const GAUGE_CY = 124;
const GAUGE_R = 92;
const ARC_PATH = `M ${GAUGE_CX - GAUGE_R} ${GAUGE_CY} A ${GAUGE_R} ${GAUGE_R} 0 0 1 ${GAUGE_CX + GAUGE_R} ${GAUGE_CY}`;
const ARC_LENGTH = Math.PI * GAUGE_R;
const SCALE_TICKS = [0, 0.25, 0.5, 0.75, 1];

function polarOnGauge(fraction: number, radius: number): { x: number; y: number } {
  const angle = Math.PI * (1 - fraction);
  return {
    x: GAUGE_CX + radius * Math.cos(angle),
    y: GAUGE_CY - radius * Math.sin(angle),
  };
}

export function StructureGaugeCard({
  evaluation,
  onJumpToLine,
}: StructureGaugeCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const theme = BAND_THEME[evaluation.band];
  const clampedScore = Math.max(0, Math.min(100, evaluation.score));
  const fraction = clampedScore / 100;
  const dashOffset = ARC_LENGTH * (1 - fraction);
  const indicatorPos = polarOnGauge(fraction, GAUGE_R);

  return (
    <section
      aria-labelledby="structure-gauge-heading"
      className="rounded-2xl border border-[#DFD9CC] bg-white p-6 sm:p-7 shadow-[0_14px_40px_-24px_rgba(12,33,39,0.14)]"
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:gap-8">
        {/* Left: Precision Semi-Circular SVG Gauge */}
        <div className="flex flex-col items-center justify-center rounded-xl border border-[#EAE5DA] bg-[#FAF8F4] px-5 py-4 lg:w-[292px] lg:shrink-0">
          <svg
            viewBox="0 0 260 152"
            role="img"
            aria-label={`CV yapı puanı: 100 üzerinden ${clampedScore} (${evaluation.bandLabel})`}
            className="w-full max-w-[252px] overflow-visible"
          >
            {/* Outer subtle scale ticks */}
            {SCALE_TICKS.map((tick) => {
              const p1 = polarOnGauge(tick, GAUGE_R + 11);
              const p2 = polarOnGauge(tick, GAUGE_R + 16);
              return (
                <line
                  key={tick}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke="#CFC8B9"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              );
            })}

            {/* Scale labels */}
            <text
              x="28"
              y="142"
              textAnchor="middle"
              className="fill-stone-400 font-mono text-[10px]"
            >
              0
            </text>
            <text
              x={GAUGE_CX}
              y="14"
              textAnchor="middle"
              className="fill-stone-400 font-mono text-[10px]"
            >
              50
            </text>
            <text
              x="232"
              y="142"
              textAnchor="middle"
              className="fill-stone-400 font-mono text-[10px]"
            >
              100
            </text>

            {/* Background arc track */}
            <path
              d={ARC_PATH}
              fill="none"
              stroke="#E6E1D6"
              strokeWidth="12"
              strokeLinecap="round"
            />

            {/* Animated progress arc */}
            <motion.path
              d={ARC_PATH}
              fill="none"
              stroke={theme.stroke}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={ARC_LENGTH}
              initial={{ strokeDashoffset: prefersReducedMotion ? dashOffset : ARC_LENGTH }}
              animate={{ strokeDashoffset: dashOffset }}
              transition={{ duration: 0.9, ease: EASE_OUT }}
            />

            {/* Indicator marker dot on the arc */}
            <motion.g
              initial={{ opacity: prefersReducedMotion ? 1 : 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.35, delay: prefersReducedMotion ? 0 : 0.45 }}
            >
              <circle
                cx={indicatorPos.x}
                cy={indicatorPos.y}
                r="7.5"
                fill="#FFFFFF"
                stroke={theme.stroke}
                strokeWidth="2.5"
              />
              <circle cx={indicatorPos.x} cy={indicatorPos.y} r="3" fill={theme.stroke} />
            </motion.g>

            {/* Centered numerical readout */}
            <text
              x={GAUGE_CX}
              y="98"
              textAnchor="middle"
              data-testid="structure-gauge-score"
              className="fill-[#0C2127] font-mono text-[34px] font-bold tabular-nums"
            >
              {clampedScore}
            </text>
            <text
              x={GAUGE_CX}
              y="116"
              textAnchor="middle"
              className="fill-stone-500 font-mono text-[11px]"
            >
              / 100 yapı puanı
            </text>
          </svg>

          <div className="mt-1 flex items-center gap-2 text-xs">
            <span className={`font-semibold ${theme.text}`}>{evaluation.bandLabel}</span>
            <span aria-hidden="true" className="text-stone-300">
              ·
            </span>
            <span className="font-mono text-stone-500 tabular-nums">
              {evaluation.coreFoundCount}/{evaluation.coreTotalCount} temel bölüm
            </span>
          </div>
        </div>

        {/* Right: Heading & Standard Sections Breakdown */}
        <div className="min-w-0 flex-1 space-y-4">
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
      </div>
    </section>
  );
}
