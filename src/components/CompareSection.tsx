import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  CircleDashed,
  FileText,
  GitCompareArrows,
  Minus,
  Shield,
  Target,
  Upload,
  X,
} from 'lucide-react';
import { runLocalCvAnalysis } from './AnalyzerSection';
import {
  compareCvAnalyses,
  SAMPLE_COMPARE_OLD_CV_TR,
  type CompareMetricRow,
  type CvComparisonSummary,
} from '../engine/cvCompare';
import { SAMPLE_CV_TR, SAMPLE_JOB_TR } from '../data/content';
import { MAX_CV_FILE_BYTES, MAX_JOB_FILE_BYTES } from '../engine/fileLoader';
import { formatAnalysisError } from '../engine/pythonBridge';
import type { CategoryKey } from '../engine/types';

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

const CATEGORY_LABELS: Record<CategoryKey, string> = {
  okunabilirlik: 'Okunabilirlik',
  yapi: 'Yapı',
  icerik: 'İçerik gücü',
};

interface CvSlotState {
  label: string;
  file: File | null;
  text: string;
}

function scoreColorClass(score: number): string {
  if (score >= 80) return 'text-[#0F766E]';
  if (score >= 50) return 'text-[#B45309]';
  return 'text-rose-700';
}

function barColorClass(score: number): string {
  if (score >= 80) return 'bg-[#0F766E]';
  if (score >= 50) return 'bg-[#C26D2D]';
  return 'bg-rose-600';
}

function isPercentScaleRow(row: CompareMetricRow): boolean {
  return (
    row.id === 'overall-score' ||
    row.id === 'readability' ||
    row.id === 'structure-category' ||
    row.id === 'content-power' ||
    row.id === 'job-match'
  );
}

export function CompareSection() {
  const [slotA, setSlotA] = useState<CvSlotState>({
    label: 'Sürüm A',
    file: null,
    text: '',
  });
  const [slotB, setSlotB] = useState<CvSlotState>({
    label: 'Sürüm B',
    file: null,
    text: '',
  });
  const [sharedJobText, setSharedJobText] = useState('');
  const [jobOpen, setJobOpen] = useState(false);
  const [isComparing, setIsComparing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [comparison, setComparison] = useState<CvComparisonSummary | null>(null);

  const fileInputARef = useRef<HTMLInputElement>(null);
  const fileInputBRef = useRef<HTMLInputElement>(null);
  const jobFileInputRef = useRef<HTMLInputElement>(null);
  const resultsAnchorRef = useRef<HTMLDivElement>(null);
  const runIdRef = useRef(0);

  const invalidateComparison = () => {
    runIdRef.current++;
    setIsComparing(false);
    setComparison(null);
  };

  useEffect(() => {
    if (!comparison) return;
    const timer = setTimeout(() => {
      resultsAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 220);
    return () => clearTimeout(timer);
  }, [comparison]);

  const handleFileChange = async (
    which: 'A' | 'B',
    file: File | null,
  ) => {
    invalidateComparison();
    setStatusMsg('');
    const setter = which === 'A' ? setSlotA : setSlotB;
    const defaultLabel = which === 'A' ? 'Sürüm A' : 'Sürüm B';
    if (!file) {
      setter((prev) => ({ ...prev, file: null, label: defaultLabel }));
      return;
    }
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!['pdf', 'docx', 'md', 'txt'].includes(ext)) {
      setStatusMsg('Desteklenen formatlar: PDF, DOCX, MD, TXT.');
      return;
    }
    if (file.size > MAX_CV_FILE_BYTES) {
      setStatusMsg('Dosya boyutu en fazla 10 MB olabilir.');
      return;
    }
    let textContent = '';
    if (ext === 'md' || ext === 'txt') {
      try {
        textContent = await file.text();
      } catch {
        setStatusMsg(`${file.name} okunamadı.`);
      }
    }
    setter({
      label: file.name,
      file,
      text: textContent,
    });
  };

  const runComparison = async (
    targetA: CvSlotState,
    targetB: CvSlotState,
    targetJob: string,
  ) => {
    const hasA = Boolean(targetA.file || targetA.text.trim());
    const hasB = Boolean(targetB.file || targetB.text.trim());
    if (!hasA || !hasB) {
      setStatusMsg(
        'Karşılaştırma için hem Sürüm A hem de Sürüm B alanına dosya yükle veya CV metni yapıştır.',
      );
      return;
    }

    const mine = ++runIdRef.current;
    setIsComparing(true);
    setStatusMsg('');
    try {
      const [outcomeA, outcomeB] = await Promise.all([
        runLocalCvAnalysis(targetA.file, targetA.text, targetJob, { renderPages: false }),
        runLocalCvAnalysis(targetB.file, targetB.text, targetJob, { renderPages: false }),
      ]);
      if (mine !== runIdRef.current) return;
      const summary = compareCvAnalyses(
        outcomeA.result,
        outcomeB.result,
        targetA.label.trim() || 'Sürüm A',
        targetB.label.trim() || 'Sürüm B',
      );
      setComparison(summary);
      setStatusMsg('');
    } catch (err) {
      if (mine !== runIdRef.current) return;
      setStatusMsg(formatAnalysisError(err, 'compare'));
    } finally {
      if (mine === runIdRef.current) setIsComparing(false);
    }
  };

  const handleTrySampleComparison = async () => {
    const nextA: CvSlotState = {
      label: 'Eski CV',
      file: null,
      text: SAMPLE_COMPARE_OLD_CV_TR,
    };
    const nextB: CvSlotState = {
      label: 'Güncel CV',
      file: null,
      text: SAMPLE_CV_TR,
    };
    setSlotA(nextA);
    setSlotB(nextB);
    setSharedJobText(SAMPLE_JOB_TR);
    setJobOpen(true);
    if (fileInputARef.current) fileInputARef.current.value = '';
    if (fileInputBRef.current) fileInputBRef.current.value = '';
    await runComparison(nextA, nextB, SAMPLE_JOB_TR);
  };

  return (
    <div className="space-y-10">
      {/* Header */}
      <section className="max-w-3xl">
        <p className="text-xs font-semibold tracking-wide text-[#0F766E]">
          Yan Yana ATS Kıyaslama · Yerel Analiz
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0C2127] sm:text-4xl">
          CV Karşılaştırma
        </h1>
        <p className="mt-3 text-base leading-relaxed text-stone-600">
          İki farklı CV sürümünü (ör. eski ve güncellenmiş CV veya iki farklı düzen) aynı anda
          analiz et; puan, bölüm yapısı, bulgu ve ilan uyumu farklarını yan yana tabloda gör.
        </p>
      </section>

      {/* Dual CV Inputs */}
      <section aria-label="İki CV sürümü giriş alanı" className="space-y-5">
        <div className="grid gap-6 lg:grid-cols-2">
          <CvVersionCard
            slotId="A"
            accentClass="bg-stone-500"
            slot={slotA}
            fileInputRef={fileInputARef}
            onLabelChange={(label) => {
              setSlotA((prev) => ({ ...prev, label }));
              invalidateComparison();
            }}
            onTextChange={(text) => {
              setSlotA((prev) => ({ ...prev, text, file: null }));
              if (fileInputARef.current) fileInputARef.current.value = '';
              invalidateComparison();
              setStatusMsg('');
            }}
            onFileSelected={(file) => void handleFileChange('A', file)}
            onClear={() => {
              setSlotA({ label: 'Sürüm A', file: null, text: '' });
              if (fileInputARef.current) fileInputARef.current.value = '';
              invalidateComparison();
            }}
          />

          <CvVersionCard
            slotId="B"
            accentClass="bg-[#0F766E]"
            slot={slotB}
            fileInputRef={fileInputBRef}
            onLabelChange={(label) => {
              setSlotB((prev) => ({ ...prev, label }));
              invalidateComparison();
            }}
            onTextChange={(text) => {
              setSlotB((prev) => ({ ...prev, text, file: null }));
              if (fileInputBRef.current) fileInputBRef.current.value = '';
              invalidateComparison();
              setStatusMsg('');
            }}
            onFileSelected={(file) => void handleFileChange('B', file)}
            onClear={() => {
              setSlotB({ label: 'Sürüm B', file: null, text: '' });
              if (fileInputBRef.current) fileInputBRef.current.value = '';
              invalidateComparison();
            }}
          />
        </div>

        {/* Optional Shared Job Description */}
        <div className="rounded-2xl border border-[#DFD9CC] bg-white px-6 py-4 shadow-[0_10px_28px_-24px_rgba(12,33,39,0.16)]">
          <button
            type="button"
            aria-expanded={jobOpen}
            onClick={() => setJobOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Target className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
              <span className="text-sm font-bold text-[#0C2127]">
                Ortak iş ilanı ile karşılaştır{' '}
                <span className="font-normal text-stone-400">(isteğe bağlı)</span>
              </span>
              {sharedJobText.trim().length > 0 && !jobOpen && (
                <span className="font-mono text-xs text-[#0F766E]">· İlan eklendi</span>
              )}
            </div>
            <ChevronDown
              className={`h-4 w-4 text-stone-500 transition-transform duration-200 ${
                jobOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          <AnimatePresence initial={false}>
            {jobOpen && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: EASE_OUT }}
                className="mt-4 space-y-2.5 border-t border-[#EFECE4] pt-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="compare-job-text" className="text-xs font-medium text-stone-600">
                    Her iki CV sürümü de bu ilan metnine göre eşleştirilir
                  </label>
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => jobFileInputRef.current?.click()}
                      className="font-semibold text-[#0F766E] hover:text-[#115E59] cursor-pointer"
                    >
                      TXT / MD yükle
                    </button>
                    <input
                      ref={jobFileInputRef}
                      type="file"
                      accept=".txt,.md"
                      aria-label="Ortak ilan dosyası"
                      className="sr-only"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        if (f.size > MAX_JOB_FILE_BYTES) {
                          setStatusMsg('İlan dosyası en fazla 2 MB olabilir.');
                          return;
                        }
                        try {
                          setSharedJobText(await f.text());
                          invalidateComparison();
                        } catch {
                          setStatusMsg('İlan dosyası okunamadı.');
                        }
                      }}
                    />
                    {sharedJobText.trim().length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSharedJobText('');
                          invalidateComparison();
                        }}
                        className="font-medium text-stone-500 hover:text-[#0C2127] cursor-pointer"
                      >
                        Temizle
                      </button>
                    )}
                  </div>
                </div>
                <textarea
                  id="compare-job-text"
                  rows={4}
                  value={sharedJobText}
                  onChange={(e) => {
                    setSharedJobText(e.target.value);
                    invalidateComparison();
                  }}
                  placeholder="Aynı iş ilanında hangi CV sürümünün daha yüksek anahtar kelime eşleşmesi yakaladığını görmek için ilan metnini buraya yapıştır."
                  className="w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] p-3.5 text-sm leading-relaxed text-[#0C2127] placeholder:text-stone-400 focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col items-center gap-3 pt-1">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={isComparing}
              onClick={() => void runComparison(slotA, slotB, sharedJobText)}
              className="inline-flex min-w-[200px] items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-[#115E59] active:scale-[0.98] disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
            >
              <GitCompareArrows className="h-4 w-4" aria-hidden="true" />
              {isComparing ? 'Karşılaştırılıyor…' : "İki CV'yi Karşılaştır"}
            </button>

            <button
              type="button"
              disabled={isComparing}
              onClick={() => void handleTrySampleComparison()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#D4CEC0] bg-white px-5 py-3 text-sm font-semibold text-[#0C2127] transition-all duration-150 hover:border-[#BDB6A6] hover:bg-[#FAF8F4] active:scale-[0.98] disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
            >
              Örnek iki sürümle dene
            </button>
          </div>

          {isComparing ? (
            <div className="w-full max-w-sm space-y-1.5 text-center">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E6E1D6]">
                <motion.div
                  initial={{ x: '-100%' }}
                  animate={{ x: '100%' }}
                  transition={{ repeat: Infinity, duration: 0.9, ease: 'easeInOut' }}
                  className="h-full w-1/2 rounded-full bg-[#0F766E]"
                />
              </div>
              <p role="status" className="text-xs font-medium text-[#0F766E]">
                Her iki CV sürümü yerel olarak taranıyor…
              </p>
            </div>
          ) : statusMsg ? (
            <p role="status" className="text-sm font-medium text-[#B45309]">
              {statusMsg}
            </p>
          ) : (
            <p className="inline-flex max-w-md items-start justify-center gap-1.5 text-center text-xs leading-relaxed text-stone-500">
              <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F766E]" aria-hidden="true" />
              <span>Her iki CV de yalnızca tarayıcında analiz edilir; cihazından çıkmaz.</span>
            </p>
          )}
        </div>
      </section>

      {/* Side-by-Side Comparison Results */}
      <div ref={resultsAnchorRef} className="scroll-mt-24">
        {comparison && <ComparisonResultsView comparison={comparison} />}
      </div>
    </div>
  );
}

interface CvVersionCardProps {
  slotId: 'A' | 'B';
  accentClass: string;
  slot: CvSlotState;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onLabelChange: (v: string) => void;
  onTextChange: (v: string) => void;
  onFileSelected: (f: File | null) => void;
  onClear: () => void;
}

function CvVersionCard({
  slotId,
  accentClass,
  slot,
  fileInputRef,
  onLabelChange,
  onTextChange,
  onFileSelected,
  onClear,
}: CvVersionCardProps) {
  const [dragging, setDragging] = useState(false);
  const inputId = `compare-file-${slotId.toLowerCase()}`;
  const textId = `compare-text-${slotId.toLowerCase()}`;
  const labelId = `compare-label-${slotId.toLowerCase()}`;

  return (
    <div className="flex min-w-0 flex-col rounded-2xl border border-[#DFD9CC] bg-white p-5 sm:p-6 shadow-[0_12px_32px_-24px_rgba(12,33,39,0.16)]">
      {/* Version Header with Editable Label */}
      <div className="mb-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span
            className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold text-white ${accentClass}`}
          >
            {slotId}
          </span>
          <label htmlFor={labelId} className="sr-only">
            {slotId} sürümü adı
          </label>
          <input
            id={labelId}
            type="text"
            value={slot.label}
            onChange={(e) => onLabelChange(e.target.value)}
            maxLength={48}
            className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-bold text-[#0C2127] hover:border-[#E5E0D5] focus:border-[#0F766E] focus:bg-[#FAF8F4] focus:outline-none"
          />
        </div>

        {(slot.file || slot.text.trim().length > 0) && (
          <button
            type="button"
            onClick={onClear}
            aria-label={`Sürüm ${slotId} alanını temizle`}
            title="Temizle"
            className="inline-flex items-center gap-1 rounded-md p-1 sm:p-0 text-xs font-medium text-stone-500 hover:text-rose-600 cursor-pointer shrink-0"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Temizle</span>
          </button>
        )}
      </div>

      {/* Compact File Upload Strip */}
      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        accept=".pdf,.docx,.md,.txt"
        className="peer sr-only"
        onChange={(e) => onFileSelected(e.target.files?.[0] ?? null)}
      />

      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const dropped = e.dataTransfer.files?.[0] ?? null;
          if (dropped) onFileSelected(dropped);
        }}
        className={`peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-teal-700 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3 text-xs transition-colors cursor-pointer ${
          dragging
            ? 'border-[#0F766E] bg-[#EAF3F1]'
            : slot.file
              ? 'border-[#0F766E]/50 bg-[#F3F8F7]'
              : 'border-[#D4CEC0] bg-[#FAF8F4] hover:border-teal-600/50 hover:bg-[#F3F8F7]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {slot.file ? (
            <FileText className="h-4 w-4 shrink-0 text-[#0F766E]" aria-hidden="true" />
          ) : (
            <Upload className="h-4 w-4 shrink-0 text-[#0F766E]" aria-hidden="true" />
          )}
          <span className="truncate font-medium text-[#0C2127]">
            {slot.file
              ? `${slot.file.name} (${Math.max(1, Math.round(slot.file.size / 1024))} KB)`
              : `Sürüm ${slotId} dosyasını bırak veya seç`}
          </span>
        </div>
        <span className="shrink-0 font-mono text-[11px] text-stone-500">PDF·DOCX·MD·TXT</span>
      </label>

      {/* Direct Paste Textarea */}
      <div className="mt-3 flex flex-1 flex-col">
        <label htmlFor={textId} className="mb-1.5 text-xs font-medium text-stone-500">
          veya CV metnini yapıştır ({slotId})
        </label>
        <textarea
          id={textId}
          rows={7}
          spellCheck={false}
          value={slot.text}
          onChange={(e) => onTextChange(e.target.value)}
          placeholder={`# Ad Soyad\nİstanbul | ad@eposta.com\n\n## İş Deneyimi\n...`}
          className="flex-1 w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] p-3.5 font-mono text-xs leading-relaxed text-[#0C2127] placeholder:text-stone-400 focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
        />
      </div>
    </div>
  );
}

function ComparisonResultsView({ comparison }: { comparison: CvComparisonSummary }) {
  const {
    labelA,
    labelB,
    resultA,
    resultB,
    overallWinner,
    scoreDelta,
    verdictHeadline,
    verdictDetail,
    metrics,
    sections,
    findingsDiff,
    jobDiff,
  } = comparison;

  return (
    <motion.section
      id="compare-results"
      aria-label="CV karşılaştırma sonuçları"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE_OUT }}
      className="scroll-mt-24 space-y-6"
    >
      {/* Verdict & Score Delta Header Card */}
      <div className="rounded-2xl border border-[#DFD9CC] bg-white p-6 sm:p-7 shadow-[0_14px_40px_-24px_rgba(12,33,39,0.16)]">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold tracking-wide text-[#0F766E]">
              {overallWinner === 'B'
                ? `Kazanan: ${labelB}`
                : overallWinner === 'A'
                  ? `Kazanan: ${labelA}`
                  : 'Eşit Sonuç'}
            </p>
            <h2
              data-testid="compare-verdict"
              className="mt-1 text-xl font-bold tracking-tight text-[#0C2127] sm:text-2xl"
            >
              {verdictHeadline}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-stone-600">{verdictDetail}</p>
          </div>

          {/* Dual Score Readout */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3 shrink-0">
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:flex sm:items-center sm:gap-3">
              <div className="rounded-xl border border-[#E6E1D6] bg-[#FAF8F4] px-3 py-2.5 sm:px-4 sm:py-3 text-center sm:min-w-[124px]">
                <p
                  title={labelA}
                  className="mx-auto max-w-[140px] sm:max-w-[185px] truncate text-[11px] font-medium text-stone-500"
                >
                  {labelA}
                </p>
                <p
                  data-testid="compare-score-a"
                  className={`mt-0.5 font-mono text-2xl font-bold tabular-nums ${scoreColorClass(
                    resultA.score,
                  )}`}
                >
                  {resultA.score}
                  <span className="text-xs font-normal text-stone-400">/100</span>
                </p>
                {resultA.capped && (
                  <p className="mt-1 text-[10px] leading-tight font-medium text-rose-700">
                    Kritik sorun: {resultA.score}&apos;da sınırlı (sınırsız {resultA.uncapped})
                  </p>
                )}
              </div>

              <ArrowRight className="h-4 w-4 text-stone-400 shrink-0" aria-hidden="true" />

              <div className="rounded-xl border border-[#0F766E]/25 bg-[#F3F8F7] px-3 py-2.5 sm:px-4 sm:py-3 text-center sm:min-w-[124px]">
                <p
                  title={labelB}
                  className="mx-auto max-w-[140px] sm:max-w-[185px] truncate text-[11px] font-medium text-stone-600"
                >
                  {labelB}
                </p>
                <p
                  data-testid="compare-score-b"
                  className={`mt-0.5 font-mono text-2xl font-bold tabular-nums ${scoreColorClass(
                    resultB.score,
                  )}`}
                >
                  {resultB.score}
                  <span className="text-xs font-normal text-stone-400">/100</span>
                </p>
                {resultB.capped && (
                  <p className="mt-1 text-[10px] leading-tight font-medium text-rose-700">
                    Kritik sorun: {resultB.score}&apos;da sınırlı (sınırsız {resultB.uncapped})
                  </p>
                )}
              </div>
            </div>

            <div
              className={`flex items-center justify-center gap-1.5 sm:block rounded-xl border px-3.5 py-2 sm:py-2.5 text-center font-mono text-sm font-bold tabular-nums ${
                scoreDelta > 0
                  ? 'border-[#0F766E]/25 bg-[#EAF3F1] text-[#0F766E]'
                  : scoreDelta < 0
                    ? 'border-rose-200 bg-rose-50/80 text-rose-700'
                    : 'border-[#E6E1D6] bg-[#FAF8F4] text-stone-600'
              }`}
            >
              <span>
                {scoreDelta > 0 ? `+${scoreDelta}` : scoreDelta < 0 ? `−${Math.abs(scoreDelta)}` : '0'}
              </span>
              <span className="sm:block font-sans text-xs sm:text-[10px] font-medium">puan farkı</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Side-by-Side ATS Comparison Table */}
      <div className="overflow-hidden rounded-2xl border border-[#DFD9CC] bg-white shadow-[0_14px_40px_-24px_rgba(12,33,39,0.14)]">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#EAE5DA] bg-[#FAF8F4] px-6 py-4">
          <h3 className="text-base font-bold text-[#0C2127]">ATS Uyumluluk Karşılaştırma Tablosu</h3>
          <span className="font-mono text-xs text-stone-500">Fark sütunu: B − A</span>
        </div>

        {/* Mobile side-by-side metric cards (zero horizontal scroll) */}
        <div className="divide-y divide-[#EFECE4] sm:hidden">
          {metrics.map((row) => {
            const showBars = isPercentScaleRow(row);
            return (
              <div
                key={`m-${row.id}`}
                className={`px-4 py-3.5 space-y-2.5 ${
                  row.id === 'overall-score' ? 'bg-[#FAF8F4]/60' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0C2127]">{row.label}</span>
                  <DeltaBadge
                    label={row.deltaLabel}
                    winner={row.winner}
                    neutral={row.neutral}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-[#EAE5DA] bg-[#FAF8F4]/70 px-2.5 py-2 space-y-1.5">
                    <span className="flex items-center gap-1.5 text-[10px] font-medium text-stone-500">
                      <span
                        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-stone-500 font-mono text-[10px] font-bold text-white"
                        aria-hidden="true"
                      >
                        A
                      </span>
                      <span title={labelA} className="truncate">{labelA}</span>
                    </span>
                    <p
                      className={`font-mono text-xs tabular-nums ${
                        row.winner === 'A'
                          ? 'font-bold text-[#0F766E]'
                          : 'font-semibold text-[#0C2127]'
                      }`}
                    >
                      {row.valueA}
                    </p>
                    {showBars && row.numericA !== null && (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EAE5DA]">
                        <div
                          style={{ width: `${Math.max(0, Math.min(100, row.numericA))}%` }}
                          className={`h-full rounded-full ${barColorClass(row.numericA)}`}
                        />
                      </div>
                    )}
                  </div>
                  <div className="rounded-lg border border-[#0F766E]/25 bg-[#F3F8F7] px-2.5 py-2 space-y-1.5">
                    <span className="flex items-center gap-1.5 text-[10px] font-medium text-stone-600">
                      <span
                        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-[#0F766E] font-mono text-[10px] font-bold text-white"
                        aria-hidden="true"
                      >
                        B
                      </span>
                      <span title={labelB} className="truncate">{labelB}</span>
                    </span>
                    <p
                      className={`font-mono text-xs tabular-nums ${
                        row.winner === 'B'
                          ? 'font-bold text-[#0F766E]'
                          : 'font-semibold text-[#0C2127]'
                      }`}
                    >
                      {row.valueB}
                    </p>
                    {showBars && row.numericB !== null && (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EAE5DA]">
                        <div
                          style={{ width: `${Math.max(0, Math.min(100, row.numericB))}%` }}
                          className={`h-full rounded-full ${barColorClass(row.numericB)}`}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop side-by-side comparison table */}
        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#EAE5DA] bg-[#FBF9F5] text-xs font-semibold text-stone-500">
                <th scope="col" className="px-6 py-3.5 w-[30%]">
                  ATS Kriteri
                </th>
                <th scope="col" className="px-4 py-3.5 w-[26%]">
                  <span className="inline-flex items-center gap-1.5 text-[#0C2127]">
                    <span className="h-2 w-2 rounded-full bg-stone-500" aria-hidden="true" />
                    {labelA}
                  </span>
                </th>
                <th scope="col" className="px-4 py-3.5 w-[26%]">
                  <span className="inline-flex items-center gap-1.5 text-[#0C2127]">
                    <span className="h-2 w-2 rounded-full bg-[#0F766E]" aria-hidden="true" />
                    {labelB}
                  </span>
                </th>
                <th scope="col" className="px-6 py-3.5 text-right w-[18%]">
                  Fark (B − A)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE4]">
              {metrics.map((row) => {
                const showBars = isPercentScaleRow(row);
                return (
                  <tr
                    key={row.id}
                    className={`transition-colors hover:bg-[#FAF8F4]/70 ${
                      row.id === 'overall-score' ? 'bg-[#FAF8F4]/50 font-semibold' : ''
                    }`}
                  >
                    <th scope="row" className="px-6 py-3.5 font-medium text-[#0C2127]">
                      {row.label}
                    </th>
                    <td className="px-4 py-3.5">
                      <div className="space-y-1.5">
                        <span
                          className={`font-mono text-xs sm:text-sm tabular-nums ${
                            row.winner === 'A'
                              ? 'font-bold text-[#0F766E]'
                              : 'font-medium text-[#0C2127]'
                          }`}
                        >
                          {row.valueA}
                        </span>
                        {showBars && row.numericA !== null && (
                          <div className="h-1.5 w-full max-w-[160px] overflow-hidden rounded-full bg-[#EAE5DA]">
                            <div
                              style={{ width: `${Math.max(0, Math.min(100, row.numericA))}%` }}
                              className={`h-full rounded-full ${barColorClass(row.numericA)}`}
                            />
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="space-y-1.5">
                        <span
                          className={`font-mono text-xs sm:text-sm tabular-nums ${
                            row.winner === 'B'
                              ? 'font-bold text-[#0F766E]'
                              : 'font-medium text-[#0C2127]'
                          }`}
                        >
                          {row.valueB}
                        </span>
                        {showBars && row.numericB !== null && (
                          <div className="h-1.5 w-full max-w-[160px] overflow-hidden rounded-full bg-[#EAE5DA]">
                            <div
                              style={{ width: `${Math.max(0, Math.min(100, row.numericB))}%` }}
                              className={`h-full rounded-full ${barColorClass(row.numericB)}`}
                            />
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      <DeltaBadge
                        label={row.deltaLabel}
                        winner={row.winner}
                        neutral={row.neutral}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Standard Sections Side-by-Side Matrix */}
      <div className="overflow-hidden rounded-2xl border border-[#DFD9CC] bg-white">
        <div className="border-b border-[#EAE5DA] bg-[#FAF8F4] px-6 py-3.5">
          <h3 className="text-sm font-bold text-[#0C2127]">Bölüm ve Başlık Karşılaştırması</h3>
        </div>
        {/* Mobile side-by-side section matrix */}
        <div className="divide-y divide-[#EFECE4] sm:hidden">
          {sections.map((sec) => (
            <div key={`m-${sec.kind}`} className="px-4 py-3 space-y-2">
              <p className="text-xs font-semibold text-[#0C2127]">
                {sec.label}{' '}
                {sec.required && (
                  <span className="text-[11px] font-normal text-stone-400">(temel)</span>
                )}
              </p>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <span className="flex items-center gap-1.5 text-[10px] font-medium text-stone-500">
                    <span
                      className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-stone-500 font-mono text-[10px] font-bold text-white"
                      aria-hidden="true"
                    >
                      A
                    </span>
                    <span title={labelA} className="truncate">{labelA}</span>
                  </span>
                  <SectionStatusCell
                    found={sec.foundA}
                    required={sec.required}
                    title={sec.titleA}
                  />
                </div>
                <div className="space-y-1">
                  <span className="flex items-center gap-1.5 text-[10px] font-medium text-stone-600">
                    <span
                      className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-[#0F766E] font-mono text-[10px] font-bold text-white"
                      aria-hidden="true"
                    >
                      B
                    </span>
                    <span title={labelB} className="truncate">{labelB}</span>
                  </span>
                  <SectionStatusCell
                    found={sec.foundB}
                    required={sec.required}
                    title={sec.titleB}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#EAE5DA] bg-[#FBF9F5] text-xs font-semibold text-stone-500">
                <th scope="col" className="px-6 py-3 w-[36%]">
                  Standart Bölüm
                </th>
                <th scope="col" className="px-4 py-3 w-[32%]">
                  {labelA}
                </th>
                <th scope="col" className="px-6 py-3 w-[32%]">
                  {labelB}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE4]">
              {sections.map((sec) => (
                <tr key={sec.kind}>
                  <th scope="row" className="px-6 py-3 font-medium text-[#0C2127]">
                    {sec.label}{' '}
                    {sec.required && (
                      <span className="text-[11px] font-normal text-stone-400">(temel)</span>
                    )}
                  </th>
                  <td className="px-4 py-3">
                    <SectionStatusCell
                      found={sec.foundA}
                      required={sec.required}
                      title={sec.titleA}
                    />
                  </td>
                  <td className="px-6 py-3">
                    <SectionStatusCell
                      found={sec.foundB}
                      required={sec.required}
                      title={sec.titleB}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Findings Diff Grid */}
      <div className="space-y-2.5">
        <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#DFD9CC] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 border-b border-[#EAE5DA] pb-3">
            <h3 className="text-sm font-bold text-[#0F766E]">
              {labelB} içinde giderilen bulgular
            </h3>
            <span className="font-mono text-xs font-semibold text-[#0F766E] tabular-nums">
              {findingsDiff.resolvedInB.length}
            </span>
          </div>
          {findingsDiff.resolvedInB.length === 0 ? (
            <p className="mt-4 text-xs text-stone-500">
              {labelA} sürümündeki bulgulardan {labelB} sürümünde kapanan yok.
            </p>
          ) : (
            <ul className="mt-3.5 space-y-2.5">
              {findingsDiff.resolvedInB.map((f) => (
                <li
                  key={f.id}
                  className="flex items-start gap-2 rounded-xl border border-[#0F766E]/25 bg-[#F3F8F7] px-3.5 py-2.5 text-xs text-[#0C2127]"
                >
                  <CheckCircle2
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F766E]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{f.message}</p>
                    <span className="font-mono text-[11px] text-[#0F766E]">
                      {f.severity === 'critical' ? 'Kritik' : 'Küçük'} · {CATEGORY_LABELS[f.category]} kategorisinde +{f.points}
                      {f.severity === 'critical' ? ' (49 tavanını etkiler)' : ''}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-[#DFD9CC] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 border-b border-[#EAE5DA] pb-3">
            <h3 className="text-sm font-bold text-[#0C2127]">
              {labelB} içinde yeni ortaya çıkan bulgular
            </h3>
            <span className="font-mono text-xs font-semibold text-stone-600 tabular-nums">
              {findingsDiff.introducedInB.length}
            </span>
          </div>
          {findingsDiff.introducedInB.length === 0 ? (
            <p className="mt-4 text-xs text-stone-500">
              {labelB} sürümünde {labelA} sürümüne kıyasla yeni bir sorun oluşmadı.
            </p>
          ) : (
            <ul className="mt-3.5 space-y-2.5">
              {findingsDiff.introducedInB.map((f) => (
                <li
                  key={f.id}
                  className="flex items-start gap-2 rounded-xl border border-rose-200/80 bg-rose-50/45 px-3.5 py-2.5 text-xs text-rose-950"
                >
                  {f.severity === 'critical' ? (
                    <AlertCircle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertTriangle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309]"
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{f.message}</p>
                    <span className="font-mono text-[11px] text-rose-800/80">
                      {f.severity === 'critical' ? 'Kritik' : 'Küçük'} · {CATEGORY_LABELS[f.category]} kategorisinde −{f.points}
                      {f.severity === 'critical' ? ' (49 tavanı uygular)' : ''}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {findingsDiff.shared.length > 0 && (
            <div className="mt-4 border-t border-[#EFECE4] pt-3.5">
              <p className="text-xs font-semibold text-stone-600">
                Her iki sürümde de devam eden bulgular ({findingsDiff.shared.length})
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-stone-500">
                {findingsDiff.shared.map((f) => (
                  <li key={f.id}>{f.message}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
        </div>
        {(findingsDiff.resolvedInB.length > 0 || findingsDiff.introducedInB.length > 0) && (
          <p className="px-1 text-xs leading-relaxed text-stone-500">
            Not: Puanlar ilgili kategori içindir; kategori ağırlıkları ve 49 kritik tavanı yüzünden toplamları genel puan farkına eşit olmaz.
          </p>
        )}
      </div>

      {/* Job Keywords Diff (only when a shared job description was analyzed) */}
      {jobDiff && (
        <div className="rounded-2xl border border-[#DFD9CC] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#EAE5DA] pb-3">
            <h3 className="text-sm font-bold text-[#0C2127]">
              Ortak İlan Anahtar Kelime Farkları
            </h3>
            <span className="font-mono text-xs text-stone-500 tabular-nums">
              {labelA}: {jobDiff.percentA !== null ? `%${jobDiff.percentA}` : '—'} → {labelB}:{' '}
              {jobDiff.percentB !== null ? `%${jobDiff.percentB}` : '—'}
            </span>
          </div>

          <div className="mt-4 grid gap-5 md:grid-cols-3">
            <div>
              <p className="text-xs font-bold text-[#0F766E]">
                {labelB} ile kazanılan ({jobDiff.gainedInB.length})
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {jobDiff.gainedInB.length > 0 ? (
                  jobDiff.gainedInB.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-md border border-[#0F766E]/25 bg-[#F3F8F7] px-2 py-0.5 font-mono text-xs text-[#0C2127]"
                    >
                      +{kw}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-stone-400">Yok</span>
                )}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-rose-700">
                {labelB} içinde kaybolan ({jobDiff.lostInB.length})
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {jobDiff.lostInB.length > 0 ? (
                  jobDiff.lostInB.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-md border border-rose-200 bg-rose-50/70 px-2 py-0.5 font-mono text-xs text-rose-900"
                    >
                      −{kw}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-stone-400">Yok</span>
                )}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-stone-700">
                Her ikisinde de eksik ({jobDiff.missingInBoth.length})
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {jobDiff.missingInBoth.length > 0 ? (
                  jobDiff.missingInBoth.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-md border border-[#E2DDD2] bg-[#FAF8F4] px-2 py-0.5 font-mono text-xs text-stone-600"
                    >
                      {kw}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-stone-400">Eksik yok</span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </motion.section>
  );
}

function DeltaBadge({
  label,
  winner,
  neutral,
}: {
  label: string;
  winner: 'A' | 'B' | 'tie';
  neutral?: boolean;
}) {
  // Ok sayının yönünü, renk iyi/kötü olduğunu gösterir: azalan sorun = yeşil aşağı ok.
  const Arrow = label.startsWith('−') ? ArrowDownRight : ArrowUpRight;
  if (neutral || winner === 'tie') {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-xs text-stone-500 tabular-nums">
        <Minus className="h-3 w-3 text-stone-400" aria-hidden="true" />
        {label}
      </span>
    );
  }
  if (winner === 'B') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[#EAF3F1] px-2 py-0.5 font-mono text-xs font-semibold text-[#0F766E] tabular-nums">
        <Arrow className="h-3.5 w-3.5" aria-hidden="true" />
        {label}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 font-mono text-xs font-semibold text-rose-700 tabular-nums">
      <Arrow className="h-3.5 w-3.5" aria-hidden="true" />
      {label}
    </span>
  );
}

function SectionStatusCell({
  found,
  required,
  title,
}: {
  found: boolean;
  required: boolean;
  title: string | null;
}) {
  if (found) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[#0C2127]">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" aria-hidden="true" />
        <span className="font-medium">{title || 'Bulundu'}</span>
      </span>
    );
  }
  if (required) {
    return (
      <span className="inline-flex items-center gap-1.5 text-rose-700">
        <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" aria-hidden="true" />
        <span className="font-medium">Eksik</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-stone-400">
      <CircleDashed className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Bulunmadı</span>
    </span>
  );
}
