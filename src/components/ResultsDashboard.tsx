import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileSearch,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Target,
} from 'lucide-react';
import {
  KIND_LABELS,
  type AnalysisResult,
  type Severity,
} from '../engine/types';
import type { RenderedPdfPage } from '../engine/fileLoader';
import { generateProTips } from '../engine/proTips';
import { evaluateCvStructure } from '../engine/structureScore';
import { KeywordDensityVisualizer } from './KeywordDensityVisualizer';
import { ProTipsPanel } from './ProTipsPanel';
import { ReportButton } from './ReportButton';
import { StructureGaugeCard } from './StructureGaugeCard';

export type ResultTab = 'xray' | 'findings' | 'job' | 'privacy';

interface ResultsDashboardProps {
  result: AnalysisResult;
  pdfPages: RenderedPdfPage[];
  pdfTotalPages: number;
  fileExt: 'pdf' | 'docx' | 'md' | 'txt';
  hasJobInput: boolean;
  jobText: string;
  sourceLabel: string;
}

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

function useAnimatedNumber(target: number, duration = 900) {
  const prefersReducedMotion = useReducedMotion();
  const [value, setValue] = useState(prefersReducedMotion ? target : 0);

  useEffect(() => {
    if (prefersReducedMotion) {
      setValue(target);
      return;
    }
    let raf = 0;
    let start: number | null = null;
    const step = (now: number) => {
      if (start === null) start = now;
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(target * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, prefersReducedMotion]);

  return value;
}

function scoreTone(score: number) {
  if (score >= 80) {
    return {
      label: 'Güçlü ATS Uyumu',
      stroke: '#0F766E',
      text: 'text-[#0F766E]',
      bar: 'bg-[#0F766E]',
    };
  }
  if (score >= 50) {
    return {
      label: 'İyileştirilebilir',
      stroke: '#C26D2D',
      text: 'text-[#B45309]',
      bar: 'bg-[#C26D2D]',
    };
  }
  return {
    label: 'Kritik Sorun Var',
    stroke: '#BE123C',
    text: 'text-rose-700',
    bar: 'bg-rose-600',
  };
}

export function ResultsDashboard({
  result,
  pdfPages,
  pdfTotalPages,
  fileExt,
  hasJobInput,
  jobText,
  sourceLabel,
}: ResultsDashboardProps) {
  const [activeTab, setActiveTab] = useState<ResultTab>('xray');
  const [showOrder, setShowOrder] = useState(true);
  const [severityFilter, setSeverityFilter] = useState<'all' | Severity>('all');
  const [highlightedLine, setHighlightedLine] = useState<number | null>(null);
  const lineRefs = useRef<Record<number, HTMLLIElement | null>>({});

  const animatedScore = useAnimatedNumber(result.score, 950);
  const tone = scoreTone(result.score);
  const structureEvaluation = evaluateCvStructure(result);
  const proTips = generateProTips(result, { hasJobInput, fileExt });
  const resultKey = `${result.score}-${result.wordCount}-${result.findings.length}-${result.job?.percent ?? 'none'}-${result.privacy.length}`;

  const criticalCount = result.findings.filter((f) => f.severity === 'critical').length;
  const minorCount = result.findings.length - criticalCount;

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (circumference * result.score) / 100;

  useEffect(() => {
    setActiveTab('xray');
    setSeverityFilter('all');
    setHighlightedLine(null);
  }, [result]);

  const jumpToLine = (lineNum: number) => {
    setActiveTab('xray');
    setHighlightedLine(null);
    requestAnimationFrame(() => {
      setHighlightedLine(lineNum);
      const targetEl = lineRefs.current[lineNum];
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  };

  const hasPdfViews = pdfPages.length > 0;
  let xrayNote =
    'Aşağıdaki metin, bu aracın dosyandan çıkardığı ham metindir. Her ATS farklı okuyabilir; eksik, birleşik veya sırası bozuk satır arıyorsan buraya bak.';
  if (hasPdfViews) {
    xrayNote +=
      " Soldaki numaralar PDF'in içindeki metin akışı sırasını gösterir; çizgi yukarı veya yana sıçrıyorsa sağdaki metni kontrol et.";
  }
  if (hasPdfViews && pdfTotalPages > pdfPages.length) {
    xrayNote += ` Yalnızca ilk ${pdfPages.length} sayfa çizildi.`;
  }
  if (fileExt === 'pdf' && !hasPdfViews) {
    xrayNote += ' PDF görüntüsü hazırlanamadı; okuma sırası ve sütun kontrolü yapılamadı.';
  }
  if (fileExt === 'docx') {
    xrayNote += ' DOCX için sayfa görüntüsü ve sütun kontrolü yoktur.';
  }

  const flaggedLines = new Set(result.findings.flatMap((f) => f.lines));
  const privacyLines = new Set(result.privacy.flatMap((p) => p.lines));
  const sectionStarts = new Map(result.fields.sections.map((s) => [s.start, KIND_LABELS[s.kind]]));

  const tabs: Array<{ id: ResultTab; label: string; icon: typeof Eye }> = [
    { id: 'xray', label: 'ATS Röntgeni', icon: Eye },
    { id: 'findings', label: `Bulgular (${result.findings.length})`, icon: FileSearch },
    {
      id: 'job',
      label: result.job ? `İlan eşleşmesi (%${result.job.percent})` : 'İlan eşleşmesi',
      icon: Target,
    },
    { id: 'privacy', label: `Gizlilik (${result.privacy.length})`, icon: Lock },
  ];

  const filteredFindings = result.findings.filter((f) =>
    severityFilter === 'all' ? true : f.severity === severityFilter,
  );

  return (
    <motion.section
      id="result"
      aria-label="Analiz sonuçları"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: EASE_OUT }}
      className="mt-10 space-y-6"
    >
      {/* Top Diagnostic Score Card */}
      <div className="rounded-2xl border border-[#DFD9CC] bg-white p-6 sm:p-8 shadow-[0_14px_40px_-24px_rgba(12,33,39,0.16)]">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-center">
          {/* Animated SVG Score Ring */}
          <div className="flex items-center gap-6 shrink-0">
            <div className="relative h-32 w-32 shrink-0">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
                <circle
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke="#EBE7DD"
                  strokeWidth="9"
                />
                <motion.circle
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke={tone.stroke}
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  initial={{ strokeDashoffset: circumference }}
                  animate={{ strokeDashoffset: dashOffset }}
                  transition={{ duration: 1, ease: EASE_OUT }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span
                  data-testid="score-value"
                  className="font-mono text-3xl font-bold tracking-tight text-[#0C2127] tabular-nums"
                >
                  {animatedScore}
                </span>
                <span className="font-mono text-xs text-stone-500">/100</span>
              </div>
            </div>

            <div className="lg:hidden">
              <p className={`text-sm font-semibold ${tone.text}`}>{tone.label}</p>
              <h2 className="mt-0.5 text-xl font-bold text-[#0C2127]">Tahmini hazırlık puanı</h2>
              <p className="mt-1 text-xs text-stone-500">{sourceLabel}</p>
            </div>
          </div>

          {/* Score explanation and Category Bars */}
          <div className="flex-1 min-w-0">
            <div className="hidden lg:flex lg:items-baseline lg:justify-between lg:gap-4">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-[#0C2127]">
                  Tahmini hazırlık puanı
                </h2>
                <p className="mt-1 text-xs text-stone-500">
                  {sourceLabel} · {result.wordCount} kelime
                  {result.pages !== null ? ` · ${result.pages} sayfa` : ''}
                </p>
              </div>
              <span className={`text-sm font-semibold whitespace-nowrap ${tone.text}`}>
                {tone.label}
              </span>
            </div>

            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              {result.capped && (
                <strong className="font-semibold text-rose-700">
                  Puan {result.score}&apos;da tutuldu.{' '}
                </strong>
              )}
              {result.capped &&
                `CV'de kritik sorun varken puan en fazla ${result.score} gösterilir. Bu sınır olmasaydı puanın ${result.uncapped} olurdu. Kritik sorunu düzeltince sınır kalkar. `}
              {criticalCount > 0 ? `${criticalCount} kritik, ` : 'Kritik sorun yok, '}
              {minorCount} küçük bulgu.{result.job ? '' : ' İlan eşleşmesi bu puana dahil değil.'}
            </p>

            {/* Staggered Category Progress Bars */}
            <div className="mt-5 grid gap-3.5 sm:grid-cols-3">
              {result.categories.map((cat, idx) => {
                const catTone = scoreTone(cat.score);
                return (
                  <div
                    key={cat.key}
                    className="rounded-xl border border-[#EAE5DA] bg-[#FAF8F4] p-3.5"
                  >
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-stone-700">
                        {cat.label} <span className="text-stone-400">(%{cat.weight})</span>
                      </span>
                      <span className={`font-mono font-semibold tabular-nums ${catTone.text}`}>
                        {cat.score}
                      </span>
                    </div>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#E8E3D8]">
                      <motion.div
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: cat.score / 100 }}
                        transition={{ duration: 0.75, delay: 0.12 * idx, ease: EASE_OUT }}
                        style={{ transformOrigin: 'left' }}
                        className={`h-full w-full rounded-full ${catTone.bar}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {result.job && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('job');
                  document
                    .getElementById('result-tabs')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="mt-3.5 flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-[#EAE5DA] bg-[#FAF8F4] p-3.5 text-left text-xs transition-colors hover:border-[#0F766E]/40 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 font-medium text-stone-700">
                  <Target className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                  İlan eşleşmesi
                  <span
                    className={`font-mono font-semibold tabular-nums ${scoreTone(result.job.percent).text}`}
                  >
                    %{result.job.percent}
                  </span>
                  <span className="text-stone-500">
                    · {result.job.found.length}/{result.job.found.length + result.job.missing.length}{' '}
                    anahtar kelime · puana dahil değil
                  </span>
                </span>
                <span className="font-semibold text-[#0F766E]">
                  {result.job.missing.length > 0 ? 'Eksikleri gör →' : 'Ayrıntıyı gör →'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      <ReportButton
        result={result}
        structure={structureEvaluation}
        proTips={proTips}
        sourceLabel={sourceLabel}
      />

      {/* SVG Structure & Standard Sections Gauge */}
      <StructureGaugeCard
        evaluation={structureEvaluation}
        onJumpToLine={jumpToLine}
      />

      {/* Dynamic Pro Tips Action Plan */}
      <ProTipsPanel
        tips={proTips}
        resultKey={resultKey}
        onJumpToLine={jumpToLine}
        onSelectTab={(tab) => setActiveTab(tab)}
      />

      {/* Animated Sliding Tab Bar */}
      <div
        id="result-tabs"
        role="tablist"
        aria-label="Analiz detay sekmeleri"
        className="scroll-mt-20 flex flex-wrap items-center gap-1.5 rounded-xl border border-[#DFD9CC] bg-[#EFECE4]/90 p-1.5"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className={`relative inline-flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                isSelected ? 'text-[#0C2127]' : 'text-stone-600 hover:text-[#0C2127]'
              }`}
            >
              {isSelected && (
                <motion.span
                  layoutId="result-active-tab"
                  transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                  className="absolute inset-0 rounded-lg bg-white shadow-xs ring-1 ring-[#DDD7C9]"
                />
              )}
              <Icon
                className={`relative z-10 h-4 w-4 ${
                  isSelected ? 'text-[#0F766E]' : 'text-stone-500'
                }`}
                aria-hidden="true"
              />
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Animated Tab Panels */}
      <AnimatePresence mode="wait">
        {activeTab === 'xray' && (
          <motion.div
            key="tab-xray"
            role="tabpanel"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            className="space-y-4"
          >
            <p className="text-sm text-stone-600">{xrayNote}</p>

            <div className={`grid gap-6 ${hasPdfViews ? 'lg:grid-cols-2' : 'grid-cols-1'}`}>
              {/* Left pane: PDF rendered pages with Reading Order Overlay */}
              {hasPdfViews && (
                <div className="flex flex-col overflow-hidden rounded-2xl border border-[#DFD9CC] bg-white">
                  <div className="flex items-center justify-between gap-3 border-b border-[#EAE5DA] bg-[#FAF8F4] px-5 py-3.5">
                    <h3 className="text-sm font-bold text-[#0C2127]">Senin gördüğün</h3>
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={showOrder}
                        onChange={(e) => setShowOrder(e.target.checked)}
                        className="h-4 w-4 rounded border-stone-300 text-[#0F766E] focus:ring-teal-700"
                      />
                      Okuma sırasını göster
                    </label>
                  </div>

                  <div className="max-h-[680px] space-y-5 overflow-y-auto bg-[#EFECE4]/70 p-4">
                    {pdfPages.map((pg) => (
                      <div
                        key={pg.pageNumber}
                        className="relative overflow-hidden rounded-lg border border-[#DDD7C9] bg-white shadow-xs"
                      >
                        <img
                          src={pg.dataUrl}
                          alt={`PDF Sayfa ${pg.pageNumber}`}
                          className="block h-auto w-full"
                        />
                        {showOrder && pg.orderPoints.length > 0 && (
                          <svg
                            viewBox={`0 0 ${pg.width} ${pg.height}`}
                            className="order-overlay pointer-events-none absolute inset-0 h-full w-full"
                            aria-hidden="true"
                          >
                            <polyline
                              points={pg.orderPoints.map((p) => p.join(',')).join(' ')}
                              pathLength={1}
                            />
                            {pg.orderPoints.map(([x, y], idx) => {
                              const delay = `${((2.2 * idx) / pg.orderPoints.length).toFixed(2)}s`;
                              return (
                                <g key={idx}>
                                  <circle
                                    cx={Math.max(12, x - 12)}
                                    cy={y}
                                    r={10}
                                    style={{ '--delay': delay } as React.CSSProperties}
                                  />
                                  <text
                                    x={Math.max(12, x - 12)}
                                    y={y + 3.5}
                                    style={{ '--delay': delay } as React.CSSProperties}
                                  >
                                    {idx + 1}
                                  </text>
                                </g>
                              );
                            })}
                          </svg>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Right pane: ATS Extracted Fields + Numbered Lines */}
              <div className="flex flex-col overflow-hidden rounded-2xl border border-[#DFD9CC] bg-white">
                <div className="flex items-center justify-between gap-3 border-b border-[#EAE5DA] bg-[#FAF8F4] px-5 py-3.5">
                  <h3 className="text-sm font-bold text-[#0C2127]">Yazılımın okuduğu</h3>
                  <span className="font-mono text-xs text-stone-500 tabular-nums">
                    {result.lines.length} satır
                  </span>
                </div>

                <div className="max-h-[680px] overflow-y-auto p-5 space-y-6">
                  <dl className="grid gap-3 rounded-xl border border-[#EAE5DA] bg-[#FAF8F4] p-4 sm:grid-cols-2">
                    <FieldRow label="Ad soyad" value={result.fields.name} />
                    <FieldRow label="E-posta" value={result.fields.email} />
                    <FieldRow label="Telefon" value={result.fields.phone} />
                    <FieldRow
                      label="Bağlantılar"
                      value={result.fields.links.length ? result.fields.links.join(', ') : null}
                    />
                    <FieldRow
                      label="Bölümler"
                      value={
                        result.fields.sections.length
                          ? result.fields.sections.map((s) => KIND_LABELS[s.kind]).join(' · ')
                          : null
                      }
                    />
                    <FieldRow
                      label="Deneyim kayıtları"
                      value={
                        result.fields.experiences.length
                          ? result.fields.experiences
                              .map((x) => `${x.title || '(unvan okunamadı)'} · ${x.date}`)
                              .join('\n')
                          : null
                      }
                    />
                  </dl>

                  {/* Line-by-line X-ray transcript in Midnight Petrol */}
                  <div className="overflow-hidden rounded-xl border border-[#193A44] bg-[#0C2127] text-teal-50">
                    <div className="flex items-center justify-between border-b border-teal-900/70 px-4 py-2.5 text-xs text-teal-200/70">
                      <span>Çıkarılan metin akışı</span>
                      <div className="flex items-center gap-3">
                        <span className="text-teal-300">Bölüm</span>
                        <span className="text-amber-300">Bulgu satırı</span>
                        <span className="text-rose-300">Gizlilik</span>
                      </div>
                    </div>
                    <ol className="divide-y divide-teal-950/80 font-mono text-xs leading-relaxed">
                      {result.lines.map((lineText, idx) => {
                        const lineNum = idx + 1;
                        const sectionLabel = sectionStarts.get(lineNum);
                        const isFlagged = flaggedLines.has(lineNum);
                        const isPrivacy = privacyLines.has(lineNum);
                        const isHighlighted = highlightedLine === lineNum;
                        return (
                          <li
                            key={lineNum}
                            ref={(el) => {
                              lineRefs.current[lineNum] = el;
                            }}
                            className={`flex items-baseline gap-3 px-4 py-1.5 transition-colors ${
                              isHighlighted ? 'animate-line-flash' : ''
                            } ${isPrivacy ? 'bg-rose-950/40' : isFlagged ? 'bg-amber-950/35' : ''}`}
                          >
                            <span className="w-7 shrink-0 select-none text-right text-teal-500/70 tabular-nums">
                              {lineNum}
                            </span>
                            <span className="min-w-0 flex-1 break-words text-teal-50/95">
                              {lineText || '\u00A0'}
                            </span>
                            {sectionLabel && (
                              <span className="shrink-0 font-sans text-[11px] font-medium text-teal-300">
                                {sectionLabel}
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'findings' && (
          <motion.div
            key="tab-findings"
            role="tabpanel"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            className="space-y-5"
          >
            {result.findings.length === 0 ? (
              <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-6 text-center">
                <CheckCircle2 className="mx-auto h-7 w-7 text-[#0F766E]" aria-hidden="true" />
                <p className="mt-2 text-base font-semibold text-[#0C2127]">
                  Bu kurallara göre sorun bulunamadı.
                </p>
                <p className="mt-1 text-sm text-stone-600">
                  Yazım, tutarlılık ve içerik doğruluğunu yine de kendin kontrol et.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-stone-600">
                    Toplam <strong className="font-semibold text-[#0C2127]">{result.findings.length}</strong>{' '}
                    bulgu tespit edildi.
                  </p>
                  <div className="inline-flex items-center gap-1 rounded-lg border border-[#DFD9CC] bg-[#EFECE4]/80 p-1">
                    {(
                      [
                        { id: 'all', label: `Tümü (${result.findings.length})` },
                        { id: 'critical', label: `Kritik (${criticalCount})` },
                        { id: 'minor', label: `Küçük (${minorCount})` },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSeverityFilter(opt.id)}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          severityFilter === opt.id
                            ? 'bg-white text-[#0C2127] shadow-xs'
                            : 'text-stone-600 hover:text-[#0C2127]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredFindings.length === 0 ? (
                  <p className="rounded-xl border border-[#DFD9CC] bg-white p-6 text-sm text-stone-600">
                    Seçili filtrede bulgu yok.
                  </p>
                ) : (
                  <div className="space-y-6">
                    {result.categories.map((cat) => {
                      const catList = filteredFindings.filter((f) => f.category === cat.key);
                      if (catList.length === 0) return null;
                      return (
                        <div key={cat.key} className="space-y-3">
                          <div className="flex items-baseline justify-between border-b border-[#E5E0D5] pb-2">
                            <h3 className="text-base font-bold text-[#0C2127]">{cat.label}</h3>
                            <span className="font-mono text-xs font-medium text-stone-500 tabular-nums">
                              {cat.score}/100
                            </span>
                          </div>
                          <div className="space-y-3">
                            {catList.map((f, idx) => {
                              const isCritical = f.severity === 'critical';
                              return (
                                <motion.article
                                  key={f.id}
                                  initial={{ opacity: 0, y: 8 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  transition={{ duration: 0.2, delay: idx * 0.04, ease: EASE_OUT }}
                                  className="rounded-xl border border-[#DFD9CC] bg-white p-4 sm:p-5"
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="flex items-start gap-2.5 min-w-0">
                                      {isCritical ? (
                                        <AlertCircle
                                          className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                                          aria-hidden="true"
                                        />
                                      ) : (
                                        <AlertTriangle
                                          className="mt-0.5 h-4 w-4 shrink-0 text-[#C26D2D]"
                                          aria-hidden="true"
                                        />
                                      )}
                                      <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2 text-xs">
                                          <span
                                            className={`font-semibold ${
                                              isCritical ? 'text-rose-700' : 'text-[#B45309]'
                                            }`}
                                          >
                                            {isCritical ? 'Kritik' : 'Küçük'}
                                          </span>
                                          <span aria-hidden="true" className="text-stone-300">
                                            ·
                                          </span>
                                          <span className="font-mono text-stone-500 tabular-nums">
                                            −{f.points} puan
                                          </span>
                                        </div>
                                        <p className="mt-1 text-sm font-semibold text-[#0C2127]">
                                          {f.message}
                                        </p>
                                      </div>
                                    </div>
                                  </div>

                                  {f.fix && (
                                    <p className="mt-2.5 pl-6 text-sm leading-relaxed text-stone-600">
                                      {f.fix}
                                    </p>
                                  )}

                                  {f.lines.length > 0 && (
                                    <div className="mt-3 flex flex-wrap items-center gap-1.5 pl-6 text-xs text-stone-500">
                                      <span>Satır:</span>
                                      {f.lines.slice(0, 12).map((ln) => (
                                        <button
                                          key={ln}
                                          type="button"
                                          onClick={() => jumpToLine(ln)}
                                          aria-label={`Röntgende ${ln}. satıra git`}
                                          className="rounded border border-[#DDD7C9] bg-[#FAF8F4] px-2 py-0.5 font-mono text-xs font-medium text-[#0F766E] transition-colors hover:border-teal-400 hover:bg-teal-50 cursor-pointer tabular-nums"
                                        >
                                          {ln}
                                        </button>
                                      ))}
                                      {f.lines.length > 12 && (
                                        <span className="font-mono text-stone-400">
                                          +{f.lines.length - 12}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </motion.article>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </motion.div>
        )}

        {activeTab === 'job' && (
          <motion.div
            key="tab-job"
            role="tabpanel"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            className="rounded-2xl border border-[#DFD9CC] bg-white p-6 sm:p-7"
          >
            {!result.job ? (
              <div className="py-4 text-center">
                <Target className="mx-auto h-7 w-7 text-stone-400" aria-hidden="true" />
                <p className="mt-2.5 text-sm font-medium text-[#0C2127]">
                  {hasJobInput
                    ? 'Eşleşme hesaplanamadı: CV okunamadı veya ilanda anlamlı anahtar kelime yok.'
                    : 'İlan metni eklemedin. Yukarıdaki İş İlanı alanına metin yapıştırıp yeniden analiz ettiğinde anahtar kelime eşleşmesi ile sıklık/yoğunluk grafiği burada açılır.'}
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-col gap-4 border-b border-[#EAE5DA] pb-5 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-[#0C2127]">
                      Anahtar kelime eşleşmesi:{' '}
                      <span className="font-mono text-[#0F766E] tabular-nums">
                        %{result.job.percent}
                      </span>
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-stone-500 max-w-2xl">
                      Yalnızca kelime kökü karşılaştırmasıdır (uzun kelimelerin ilk 5 harfi); yanlış
                      eşleşme olabilir ve uygunluğunu tek başına ölçmez.
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold text-stone-700 tabular-nums whitespace-nowrap">
                    {result.job.found.length} / {result.job.found.length + result.job.missing.length}{' '}
                    terim
                  </span>
                </div>

                {/* Animated match bar */}
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EFECE4]">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: result.job.percent / 100 }}
                    transition={{ duration: 0.8, ease: EASE_OUT }}
                    style={{ transformOrigin: 'left' }}
                    className={`h-full w-full rounded-full ${
                      result.job.percent >= 70
                        ? 'bg-[#0F766E]'
                        : result.job.percent >= 50
                          ? 'bg-[#C26D2D]'
                          : 'bg-rose-600'
                    }`}
                  />
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                  <div>
                    <h4 className="text-sm font-bold text-[#0F766E]">
                      CV&apos;de bulunan ({result.job.found.length})
                    </h4>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {result.job.found.length > 0 ? (
                        result.job.found.map((word) => (
                          <span
                            key={word}
                            className="inline-flex items-center gap-1 rounded-md border border-teal-200/90 bg-teal-50/70 px-2.5 py-1 font-mono text-xs text-teal-950"
                          >
                            <span aria-hidden="true">✓</span>
                            {word}
                          </span>
                        ))
                      ) : (
                        <span className="text-sm text-stone-400">-</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-[#0C2127]">
                      CV&apos;de bulunmayan ({result.job.missing.length})
                    </h4>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {result.job.missing.length > 0 ? (
                        result.job.missing.map((word) => (
                          <span
                            key={word}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E2DDD2] bg-[#FAF8F4] px-2.5 py-1 font-mono text-xs text-stone-700"
                          >
                            {word}
                          </span>
                        ))
                      ) : (
                        <span className="text-sm text-stone-400">Eksik terim yok</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-stone-500">
                    Eksik kelimeleri yalnızca gerçekten sahip olduğun becerilerse doğal bağlamda ekle.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      document
                        .getElementById('keyword-density-visualizer')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    }
                    className="text-xs font-semibold text-[#0F766E] hover:text-[#115E59] cursor-pointer whitespace-nowrap"
                  >
                    Yoğunluk ve sıklık grafiğini gör ↓
                  </button>
                </div>

                {result.job.echoes.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                    <h4 className="text-sm font-bold text-amber-950">
                      İlandan kopyalanmış görünen ifadeler
                    </h4>
                    <p className="mt-1 text-xs text-amber-900">
                      Araç ve yöntem adları aynen kalabilir; ancak uzun cümleleri kendi deneyiminden
                      yeniden yaz.
                    </p>
                    <ul className="mt-2.5 list-disc space-y-1 pl-5 text-sm text-amber-950">
                      {result.job.echoes.map((phrase) => (
                        <li key={phrase}>&ldquo;{phrase}&rdquo;</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}

        {activeTab === 'privacy' && (
          <motion.div
            key="tab-privacy"
            role="tabpanel"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            className="space-y-4"
          >
            <p className="text-sm text-stone-600">
              CV&apos;ni paylaşmadan önce gözden geçir. Bu tarama puanı etkilemez, her kişisel
              bilgiyi yakalayamaz ve fotoğrafı her dosya türünde algılayamaz.
            </p>

            {result.privacy.length === 0 ? (
              <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-6 text-center">
                <ShieldCheck className="mx-auto h-7 w-7 text-[#0F766E]" aria-hidden="true" />
                <p className="mt-2 text-base font-semibold text-[#0C2127]">
                  Kişisel veri uyarısı bulunmadı.
                </p>
                <p className="mt-1 text-sm text-stone-600">
                  Taranan türlerde (TC kimlik no, IBAN, doğum bilgisi, medeni hal, açık adres,
                  referans iletişimi) bulgu yok.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {result.privacy.map((p) => (
                  <article
                    key={p.key}
                    className="rounded-xl border border-rose-200/90 bg-white p-5"
                  >
                    <div className="flex items-start gap-3">
                      <ShieldAlert
                        className="mt-0.5 h-5 w-5 shrink-0 text-rose-600"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <h4 className="text-sm font-bold text-[#0C2127]">
                          {p.label}{' '}
                          {p.sample && (
                            <span className="font-mono font-normal text-rose-700">
                              ({p.sample})
                            </span>
                          )}
                        </h4>
                        <p className="mt-1 text-sm text-stone-600">{p.advice}</p>
                        {p.lines.length > 0 && (
                          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
                            <span>Satır:</span>
                            {p.lines.map((ln) => (
                              <button
                                key={ln}
                                type="button"
                                onClick={() => jumpToLine(ln)}
                                aria-label={`Gizlilik bulgusu için ${ln}. satıra git`}
                                className="rounded border border-[#DDD7C9] bg-[#FAF8F4] px-2 py-0.5 font-mono text-xs font-medium text-[#0F766E] transition-colors hover:border-teal-400 hover:bg-teal-50 cursor-pointer tabular-nums"
                              >
                                {ln}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Keyword Density & Frequency Visualizer (Job vs. Analyzed CV Text) */}
      {result.job && (
        <KeywordDensityVisualizer
          result={result}
          jobText={jobText}
          onJumpToLine={jumpToLine}
        />
      )}
    </motion.section>
  );
}

function FieldRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-stone-500">{label}</dt>
      <dd
        className={`mt-0.5 whitespace-pre-line break-words text-sm ${
          value ? 'font-medium text-[#0C2127]' : 'italic text-stone-400'
        }`}
      >
        {value || 'Bulunamadı'}
      </dd>
    </div>
  );
}
