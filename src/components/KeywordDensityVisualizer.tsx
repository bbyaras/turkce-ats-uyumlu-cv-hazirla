import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Search,
  TrendingDown,
  X,
} from 'lucide-react';
import type { AnalysisResult } from '../engine/types';
import {
  buildKeywordDensityReport,
  filterAndSortKeywordEntries,
  formatDensityTr,
  OVERUSE_DENSITY_THRESHOLD_PCT,
  type KeywordBalanceStatus,
  type KeywordMetricMode,
  type KeywordSortKey,
} from '../engine/keywordDensity';

interface KeywordDensityVisualizerProps {
  result: AnalysisResult;
  jobText: string;
  onJumpToLine: (lineNum: number) => void;
}

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];
const INITIAL_VISIBLE_COUNT = 12;

const STATUS_META: Record<
  KeywordBalanceStatus,
  {
    label: string;
    shortLabel: string;
    textClass: string;
    barClass: string;
    swatchClass: string;
    Icon: typeof CheckCircle2;
  }
> = {
  balanced: {
    label: 'Dengeli',
    shortLabel: 'Dengeli',
    textClass: 'text-[#0F766E]',
    barClass: 'bg-[#0F766E]',
    swatchClass: 'bg-[#0F766E]',
    Icon: CheckCircle2,
  },
  under: {
    label: 'Az geçiyor',
    shortLabel: 'Az geçiyor',
    textClass: 'text-[#B45309]',
    barClass: 'bg-[#C26D2D]',
    swatchClass: 'bg-[#C26D2D]',
    Icon: TrendingDown,
  },
  missing: {
    label: 'Eksik',
    shortLabel: 'Eksik',
    textClass: 'text-rose-700',
    barClass: 'bg-rose-600',
    swatchClass: 'bg-rose-600',
    Icon: AlertCircle,
  },
  over: {
    label: 'Yüksek yoğunluk',
    shortLabel: 'Yüksek yoğunluk',
    textClass: 'text-[#9A3412]',
    barClass: 'bg-[#D97706]',
    swatchClass: 'bg-[#D97706]',
    Icon: AlertTriangle,
  },
};

const SORT_OPTIONS: Array<{ value: KeywordSortKey; label: string }> = [
  { value: 'priority', label: 'Öncelik ve fark' },
  { value: 'job_freq', label: 'İlan sıklığı (azalan)' },
  { value: 'cv_freq', label: 'CV sıklığı (azalan)' },
  { value: 'cv_density', label: 'CV yoğunluğu (azalan)' },
  { value: 'alpha', label: 'Alfabetik (A–Z)' },
];

export function KeywordDensityVisualizer({
  result,
  jobText,
  onJumpToLine,
}: KeywordDensityVisualizerProps) {
  const [metricMode, setMetricMode] = useState<KeywordMetricMode>('frequency');
  const [statusFilter, setStatusFilter] = useState<'all' | KeywordBalanceStatus>('all');
  const [sortBy, setSortBy] = useState<KeywordSortKey>('priority');
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);

  const summary = useMemo(
    () => buildKeywordDensityReport(result, jobText),
    [result, jobText],
  );

  const effectiveFilter: 'all' | KeywordBalanceStatus = useMemo(() => {
    if (!summary || statusFilter === 'all') return 'all';
    if (statusFilter === 'missing' && summary.missingCount === 0) return 'all';
    if (statusFilter === 'under' && summary.underCount === 0) return 'all';
    if (statusFilter === 'balanced' && summary.balancedCount === 0) return 'all';
    if (statusFilter === 'over' && summary.overCount === 0) return 'all';
    return statusFilter;
  }, [summary, statusFilter]);

  const filteredEntries = useMemo(() => {
    if (!summary) return [];
    return filterAndSortKeywordEntries(summary.entries, {
      statusFilter: effectiveFilter,
      sortBy,
      query,
    });
  }, [summary, effectiveFilter, sortBy, query]);

  if (!summary) {
    return null;
  }

  const visibleEntries = expanded
    ? filteredEntries
    : filteredEntries.slice(0, INITIAL_VISIBLE_COUNT);
  const hasMore = filteredEntries.length > INITIAL_VISIBLE_COUNT;

  const scaleMax = metricMode === 'frequency' ? summary.maxCount : summary.maxDensityPct;
  const scaleMid = metricMode === 'frequency' ? Math.ceil(scaleMax / 2) : scaleMax / 2;
  const showThresholdGuide =
    metricMode === 'density' && scaleMax >= OVERUSE_DENSITY_THRESHOLD_PCT;
  const thresholdLeftPct = showThresholdGuide
    ? Math.min(96, (OVERUSE_DENSITY_THRESHOLD_PCT / scaleMax) * 100)
    : 0;

  const totalTerms = summary.entries.length;
  const filterButtons: Array<{
    key: 'all' | KeywordBalanceStatus;
    label: string;
    count: number;
  }> = [
    { key: 'all', label: 'Tümü', count: totalTerms },
    { key: 'missing', label: 'Eksik', count: summary.missingCount },
    { key: 'under', label: 'Az geçiyor', count: summary.underCount },
    { key: 'balanced', label: 'Dengeli', count: summary.balancedCount },
    { key: 'over', label: 'Yüksek yoğunluk', count: summary.overCount },
  ];

  const distributionSegments = (
    [
      {
        key: 'balanced',
        count: summary.balancedCount,
        label: 'Dengeli',
        barClass: 'bg-[#0F766E]',
      },
      {
        key: 'under',
        count: summary.underCount,
        label: 'Az geçiyor',
        barClass: 'bg-[#C26D2D]',
      },
      {
        key: 'over',
        count: summary.overCount,
        label: 'Yüksek yoğunluk',
        barClass: 'bg-[#D97706]',
      },
      {
        key: 'missing',
        count: summary.missingCount,
        label: 'Eksik',
        barClass: 'bg-rose-600',
      },
    ] satisfies Array<{
      key: KeywordBalanceStatus;
      count: number;
      label: string;
      barClass: string;
    }>
  ).filter((seg) => seg.count > 0);

  return (
    <motion.section
      id="keyword-density-visualizer"
      aria-label="Anahtar Kelime Yoğunluğu ve Sıklığı"
      data-testid="keyword-density-visualizer"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE_OUT }}
      className="scroll-mt-20 rounded-2xl border border-[#DFD9CC] bg-white p-6 sm:p-7 shadow-[0_14px_34px_-24px_rgba(12,33,39,0.18)]"
    >
      {/* Header + Metric Mode Switch */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#0F766E]">
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            Anahtar Kelime Yoğunluğu ve Sıklığı
          </p>
          <h3
            style={{ textWrap: 'balance' }}
            className="mt-1 text-xl font-bold tracking-tight text-[#0C2127]"
          >
            İlan ve CV kelime sıklığı karşılaştırması
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
            İlandaki anahtar terimlerin hem iş ilanında hem de analiz edilen CV metninde kaç kez ve
            hangi yoğunlukta geçtiğini yan yana gör.
          </p>
        </div>

        {/* Segmented Metric Control */}
        <div
          role="group"
          aria-label="Ölçüm görünümü"
          className="inline-flex self-start items-center gap-1 rounded-xl border border-[#DFD9CC] bg-[#EFECE4]/90 p-1 shrink-0"
        >
          <button
            type="button"
            aria-pressed={metricMode === 'frequency'}
            onClick={() => setMetricMode('frequency')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
              metricMode === 'frequency'
                ? 'bg-white text-[#0C2127] shadow-xs ring-1 ring-[#DDD7C9]'
                : 'text-stone-600 hover:text-[#0C2127]'
            }`}
          >
            Sıklık (adet)
          </button>
          <button
            type="button"
            aria-pressed={metricMode === 'density'}
            onClick={() => setMetricMode('density')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
              metricMode === 'density'
                ? 'bg-white text-[#0C2127] shadow-xs ring-1 ring-[#DDD7C9]'
                : 'text-stone-600 hover:text-[#0C2127]'
            }`}
          >
            Yoğunluk (%)
          </button>
        </div>
      </div>

      {/* 4-Column Tabular Summary Strip (Hairline Dividers, Zero Nested Cards) */}
      <dl className="mt-6 grid grid-cols-2 gap-y-4 border-y border-[#EAE5DA] py-4 sm:grid-cols-4 sm:divide-x sm:divide-[#EAE5DA]">
        <div className="pr-4">
          <dt className="text-xs font-medium text-stone-500">Genel CV yoğunluğu</dt>
          <dd
            data-testid="overall-cv-density"
            className="mt-1 font-mono text-2xl font-bold tracking-tight text-[#0F766E] tabular-nums"
          >
            {formatDensityTr(summary.overallCvKeywordDensityPct)}
          </dd>
          <p className="mt-0.5 font-mono text-[11px] text-stone-500 tabular-nums">
            {summary.totalCvKeywordHits} eşleşme / {summary.cvTotalWords} kelime
          </p>
        </div>

        <div className="sm:px-4">
          <dt className="text-xs font-medium text-stone-500">İlan anahtar yoğunluğu</dt>
          <dd
            data-testid="overall-job-density"
            className="mt-1 font-mono text-2xl font-bold tracking-tight text-[#0C2127] tabular-nums"
          >
            {formatDensityTr(summary.overallJobKeywordDensityPct)}
          </dd>
          <p className="mt-0.5 font-mono text-[11px] text-stone-500 tabular-nums">
            {summary.totalJobKeywordHits} geçiş / {summary.jobTotalWords} kelime
          </p>
        </div>

        <div className="pr-4 sm:px-4">
          <dt className="text-xs font-medium text-stone-500">Dengeli terimler</dt>
          <dd className="mt-1 font-mono text-2xl font-bold tracking-tight text-[#0C2127] tabular-nums">
            {summary.balancedCount}
            <span className="text-sm font-normal text-stone-400">/{totalTerms}</span>
          </dd>
          <p className="mt-0.5 text-[11px] text-stone-500">
            İlan vurgusuyla uyumlu sıklık
          </p>
        </div>

        <div className="sm:pl-4">
          <dt className="text-xs font-medium text-stone-500">Dikkat gerektiren</dt>
          <dd className="mt-1 font-mono text-2xl font-bold tracking-tight text-[#B45309] tabular-nums">
            {summary.missingCount + summary.underCount + summary.overCount}
          </dd>
          <p className="mt-0.5 font-mono text-[11px] text-stone-500 tabular-nums">
            {summary.missingCount} eksik · {summary.underCount} az
            {summary.overCount > 0 ? ` · ${summary.overCount} yoğun` : ''}
          </p>
        </div>
      </dl>

      {/* Macro Distribution Bar */}
      <div className="mt-4 space-y-2">
        <div
          className="flex h-2 w-full overflow-hidden rounded-full bg-[#EFECE4]"
          role="img"
          aria-label={`Dağılım: ${summary.balancedCount} dengeli, ${summary.underCount} az geçiyor, ${summary.overCount} yüksek yoğunluk, ${summary.missingCount} eksik`}
        >
          {distributionSegments.map((seg) => (
            <div
              key={seg.key}
              style={{ width: `${(seg.count / totalTerms) * 100}%` }}
              className={`h-full transition-all duration-300 ${seg.barClass}`}
            />
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-stone-500">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#1E3A44]" aria-hidden="true" />
              İş ilanı (hedef)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#0F766E]" aria-hidden="true" />
              CV — dengeli
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#C26D2D]" aria-hidden="true" />
              CV — az / yoğun
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-rose-600" aria-hidden="true" />
              CV — eksik
            </span>
          </div>
          {showThresholdGuide && (
            <span className="font-mono text-[11px] text-[#9A3412] tabular-nums">
              Kesikli çizgi: %{OVERUSE_DENSITY_THRESHOLD_PCT.toFixed(1).replace('.', ',')} yoğunluk eşiği
            </span>
          )}
        </div>
      </div>

      {/* Filter, Search, and Sort Toolbar */}
      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Anahtar kelime durum filtresi"
          className="flex flex-wrap items-center gap-1.5"
        >
          {filterButtons
            .filter((btn) => btn.key === 'all' || btn.count > 0)
            .map((btn) => {
              const isSelected = effectiveFilter === btn.key;
              return (
                <button
                  key={btn.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setStatusFilter(btn.key);
                    setExpanded(false);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                    isSelected
                      ? 'border-[#0C2127] bg-[#0C2127] text-white'
                      : 'border-[#DFD9CC] bg-[#FAF8F4] text-stone-700 hover:border-[#C7BFB0] hover:bg-white'
                  }`}
                >
                  <span>{btn.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      isSelected ? 'text-teal-300' : 'text-stone-500'
                    }`}
                  >
                    {btn.count}
                  </span>
                </button>
              );
            })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-none">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Terim ara…"
              aria-label="Anahtar kelime ara"
              className="w-full sm:w-44 rounded-lg border border-[#DFD9CC] bg-[#FAF8F4] py-1.5 pl-8 pr-7 text-xs text-[#0C2127] placeholder:text-stone-400 focus:border-[#0F766E] focus:bg-white focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Aramayı temizle"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-[#0C2127] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <label className="inline-flex items-center gap-1.5 text-xs text-stone-500">
            <span className="sr-only">Sıralama ölçütü</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as KeywordSortKey)}
              aria-label="Sıralama ölçütü"
              className="rounded-lg border border-[#DFD9CC] bg-[#FAF8F4] px-2.5 py-1.5 text-xs font-medium text-[#0C2127] focus:border-[#0F766E] focus:bg-white focus:outline-none cursor-pointer"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Comparison Table / Paired Bar Chart */}
      <div className="mt-5">
        {/* Column Headers + Scale Axis */}
        <div className="hidden md:grid md:grid-cols-12 md:items-end md:gap-4 border-b border-[#E5E0D5] pb-2.5 text-xs font-semibold text-stone-500">
          <div className="md:col-span-3">Anahtar kelime ve durum</div>
          <div className="md:col-span-6 flex items-center gap-2.5">
            <span className="w-9 shrink-0" aria-hidden="true" />
            <div className="flex flex-1 items-center justify-between font-mono text-[11px] font-normal text-stone-400 tabular-nums">
              <span>{metricMode === 'frequency' ? '0×' : '%0,00'}</span>
              <span>
                {metricMode === 'frequency' ? `${scaleMid}×` : formatDensityTr(scaleMid)}
              </span>
              <span>
                {metricMode === 'frequency' ? `${scaleMax}×` : formatDensityTr(scaleMax)}
              </span>
            </div>
            <span className="w-14 shrink-0" aria-hidden="true" />
          </div>
          <div className="md:col-span-3 text-right">
            {metricMode === 'frequency' ? 'Yoğunluk ve satırlar' : 'Sıklık ve satırlar'}
          </div>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm font-medium text-[#0C2127]">
              Seçili filtre veya arama için eşleşen anahtar kelime yok.
            </p>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setQuery('');
              }}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#D4CEC0] bg-[#FAF8F4] px-3.5 py-1.5 text-xs font-semibold text-[#0C2127] transition-colors hover:border-[#0F766E] hover:text-[#0F766E] cursor-pointer whitespace-nowrap"
            >
              Filtreleri sıfırla
            </button>
          </div>
        ) : (
          <ul
            className="divide-y divide-[#EFECE4]"
            role="list"
            data-testid="keyword-density-list"
          >
            {visibleEntries.map((entry) => {
              const meta = STATUS_META[entry.status];
              const StatusIcon = meta.Icon;

              const jobValue =
                metricMode === 'frequency' ? entry.jobCount : entry.jobDensityPct;
              const cvValue =
                metricMode === 'frequency' ? entry.cvCount : entry.cvDensityPct;

              const jobRatio = scaleMax > 0 ? Math.min(1, jobValue / scaleMax) : 0;
              const cvRatio = scaleMax > 0 ? Math.min(1, cvValue / scaleMax) : 0;

              const jobReadout =
                metricMode === 'frequency'
                  ? `${entry.jobCount}×`
                  : formatDensityTr(entry.jobDensityPct);
              const cvReadout =
                metricMode === 'frequency'
                  ? `${entry.cvCount}×`
                  : formatDensityTr(entry.cvDensityPct);

              const diffLabel =
                entry.frequencyDiff > 0
                  ? `+${entry.frequencyDiff}`
                  : entry.frequencyDiff < 0
                    ? `−${Math.abs(entry.frequencyDiff)}`
                    : '=';

              return (
                <li
                  key={entry.term}
                  data-testid={`density-row-${entry.stem}`}
                  className="grid grid-cols-1 gap-3 py-3.5 transition-colors hover:bg-[#FAF8F4]/70 md:grid-cols-12 md:items-center md:gap-4"
                >
                  {/* Term + Unboxed Semantic Status */}
                  <div className="min-w-0 md:col-span-3">
                    <div className="flex items-baseline justify-between gap-2 md:justify-start">
                      <span className="font-mono text-sm font-bold text-[#0C2127] break-words">
                        {entry.term}
                      </span>
                      <span
                        className="font-mono text-[11px] text-stone-400 tabular-nums shrink-0"
                        title="CV ile ilan geçiş farkı"
                      >
                        {diffLabel}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-xs">
                      <StatusIcon
                        className={`h-3.5 w-3.5 shrink-0 ${meta.textClass}`}
                        aria-hidden="true"
                      />
                      <span className={`font-medium ${meta.textClass}`}>{meta.label}</span>
                    </div>
                  </div>

                  {/* Paired Horizontal Comparison Bars */}
                  <div className="space-y-2 md:col-span-6">
                    {/* Job Description Bar */}
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 shrink-0 text-[11px] font-medium text-stone-500">
                        İlan
                      </span>
                      <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-[#EFECE4]">
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: Math.max(0.03, jobRatio) }}
                          transition={{ duration: 0.45, ease: EASE_OUT }}
                          style={{ transformOrigin: 'left' }}
                          className="h-full w-full rounded-full bg-[#1E3A44]"
                        />
                        {showThresholdGuide && (
                          <span
                            aria-hidden="true"
                            style={{ left: `${thresholdLeftPct}%` }}
                            className="pointer-events-none absolute inset-y-0 z-10 border-l border-dashed border-[#D97706]/85"
                          />
                        )}
                      </div>
                      <span className="w-14 shrink-0 text-right font-mono text-xs font-semibold text-[#0C2127] tabular-nums">
                        {jobReadout}
                      </span>
                    </div>

                    {/* CV Text Bar */}
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 shrink-0 text-[11px] font-medium text-stone-500">
                        CV&apos;n
                      </span>
                      <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-[#EFECE4]">
                        {entry.cvCount > 0 ? (
                          <motion.div
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: Math.max(0.03, cvRatio) }}
                            transition={{ duration: 0.5, ease: EASE_OUT }}
                            style={{ transformOrigin: 'left' }}
                            className={`h-full w-full rounded-full ${meta.barClass}`}
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            className="h-full w-1 rounded-full bg-rose-500/80"
                          />
                        )}
                        {showThresholdGuide && (
                          <span
                            aria-hidden="true"
                            style={{ left: `${thresholdLeftPct}%` }}
                            className="pointer-events-none absolute inset-y-0 z-10 border-l border-dashed border-[#D97706]/85"
                          />
                        )}
                      </div>
                      <span
                        className={`w-14 shrink-0 text-right font-mono text-xs font-semibold tabular-nums ${meta.textClass}`}
                      >
                        {cvReadout}
                      </span>
                    </div>
                  </div>

                  {/* Complementary Metric + Jump to X-ray Line */}
                  <div className="flex flex-wrap items-center justify-between gap-2 md:col-span-3 md:flex-col md:items-end md:justify-center">
                    <div className="font-mono text-[11px] text-stone-500 tabular-nums">
                      {metricMode === 'frequency' ? (
                        <>
                          CV <strong className="font-semibold text-[#0C2127]">{formatDensityTr(entry.cvDensityPct)}</strong>
                          <span aria-hidden="true" className="mx-1.5 text-stone-300">
                            ·
                          </span>
                          İlan {formatDensityTr(entry.jobDensityPct)}
                        </>
                      ) : (
                        <>
                          CV <strong className="font-semibold text-[#0C2127]">{entry.cvCount}×</strong>
                          <span aria-hidden="true" className="mx-1.5 text-stone-300">
                            ·
                          </span>
                          İlan {entry.jobCount}×
                        </>
                      )}
                    </div>

                    {entry.cvLines.length > 0 ? (
                      <div className="flex flex-wrap items-center justify-end gap-1 text-[11px] text-stone-500">
                        <span>Satır:</span>
                        {entry.cvLines.slice(0, 4).map((ln) => (
                          <button
                            key={ln}
                            type="button"
                            onClick={() => onJumpToLine(ln)}
                            aria-label={`${entry.term} için Röntgende ${ln}. satıra git`}
                            className="rounded border border-[#DDD7C9] bg-[#FAF8F4] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#0F766E] transition-colors hover:border-teal-500 hover:bg-teal-50 cursor-pointer tabular-nums"
                          >
                            {ln}
                          </button>
                        ))}
                        {entry.cvLines.length > 4 && (
                          <span className="font-mono text-stone-400">
                            +{entry.cvLines.length - 4}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-[11px] font-medium text-rose-700">
                        CV metninde yok
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Expand / Collapse Control + Method Footnote */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE4] pt-4">
        <p className="text-xs leading-relaxed text-stone-500 max-w-2xl">
          Sıklıklar ATS analizindeki aynı Türkçe/İngilizce kelime kökü kuralıyla (uzun kelimelerde
          ilk 5 harf) sayılır. Tek bir anahtar kelimenin CV&apos;de{' '}
          <strong className="font-semibold text-[#0C2127]">%0,5 – %3,0</strong> aralığında ve hem
          Yetenekler hem Deneyim bağlamında geçmesi dengeli kabul edilir.
        </p>

        {hasMore && (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CEC0] bg-[#FAF8F4] px-3.5 py-2 text-xs font-semibold text-[#0C2127] transition-colors hover:border-[#0F766E] hover:text-[#0F766E] cursor-pointer whitespace-nowrap shrink-0"
          >
            {expanded ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                İlk {INITIAL_VISIBLE_COUNT} terime daralt
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                Tüm terimleri göster ({filteredEntries.length})
              </>
            )}
          </button>
        )}
      </div>
    </motion.section>
  );
}
