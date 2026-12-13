import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  ChevronDown,
  FileText,
  Printer,
  ScanSearch,
  Shield,
  Upload,
  X,
} from 'lucide-react';
import type { AnalysisResult } from '../engine/types';
import { analyzeWithPython, mdToHtml, warmUpPython } from '../engine/pythonBridge';
import {
  loadCvFile,
  MAX_CV_FILE_BYTES,
  MAX_JOB_FILE_BYTES,
  type LoadedCvDocument,
} from '../engine/fileLoader';
import { SAMPLE_CV_TR, SAMPLE_JOB_TR } from '../data/content';
import { HeroXrayDemo } from './HeroXrayDemo';
import { ResultsDashboard } from './ResultsDashboard';
import { SuggestedKeywordsPanel } from './SuggestedKeywordsPanel';
import { applyKeywordToCvText, type SuggestedKeywordItem } from '../engine/keywordSuggestions';
import { EditorialImage } from './EditorialImage';
import { JobUrlField } from './JobUrlField';
import type { NavSection } from './Header';

interface AnalyzerSectionProps {
  cvText: string;
  setCvText: (v: string) => void;
  jobText: string;
  setJobText: (v: string) => void;
  pasteOpen: boolean;
  setPasteOpen: (v: boolean) => void;
  result: AnalysisResult | null;
  setResult: (r: AnalysisResult | null) => void;
  loadedDoc: LoadedCvDocument | null;
  setLoadedDoc: (d: LoadedCvDocument | null) => void;
  selectedFile: File | null;
  setSelectedFile: (f: File | null) => void;
  statusMsg: string;
  setStatusMsg: (m: string) => void;
  onRunAnalysis: (
    overrideCvText?: string,
    overrideJobText?: string,
    overrideFile?: File | null,
  ) => Promise<boolean>;
  isAnalyzing: boolean;
  onNavigate: (section: NavSection) => void;
  recentSessions: ReactNode;
  restoredSourceLabel: string | null;
}

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

const EDITORIAL_HIGHLIGHTS: Array<{
  title: string;
  subtitle: string;
  cta: string;
  target: NavSection;
  image: string;
  alt: string;
}> = [
  {
    title: 'ATS Rehberi ve Kurallar',
    subtitle: 'Başvuru takip sistemlerinin metni nasıl ayrıştırdığını ve Türkiye İK ipuçlarını keşfet.',
    cta: 'Rehberi oku',
    target: 'rehber',
    image: '/src/assets/images/guide_ats_optics_1796242802665.jpg',
    alt: 'Optik prizma altında temiz beyaz CV sayfaları',
  },
  {
    title: 'Gönderim Öncesi Kontrol Listesi',
    subtitle: 'Biçim, içerik ve anahtar kelime adımlarını 17 maddelik etkileşimli listede tamamla.',
    cta: 'Listeyi aç',
    target: 'liste',
    image: '/src/assets/images/checklist_editorial_desk_1796242803016.jpg',
    alt: 'Minimalist masa üzerinde keten defter ve kontrol listesi',
  },
  {
    title: 'Tek Sütunlu Hazır Şablonlar',
    subtitle: 'Yazılım, satış ve uluslararası başvurular için tek sütunlu, ATS dostu Markdown ve HTML şablonları.',
    cta: 'Şablonları incele',
    target: 'sablonlar',
    image: '/src/assets/images/templates_paper_craft_1796242805228.jpg',
    alt: 'Bakır ataçlı ve deniz camlı katmanlı A4 CV kağıtları',
  },
];

export function AnalyzerSection({
  cvText,
  setCvText,
  jobText,
  setJobText,
  pasteOpen,
  setPasteOpen,
  result,
  setResult,
  loadedDoc,
  setLoadedDoc,
  selectedFile,
  setSelectedFile,
  statusMsg,
  setStatusMsg,
  onRunAnalysis,
  isAnalyzing,
  onNavigate,
  recentSessions,
  restoredSourceLabel,
}: AnalyzerSectionProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [compactFont, setCompactFont] = useState(false);
  const cvFileInputRef = useRef<HTMLInputElement>(null);
  const jobFileInputRef = useRef<HTMLInputElement>(null);
  const printFrameRef = useRef<HTMLIFrameElement>(null);
  const resultsAnchorRef = useRef<HTMLDivElement>(null);
  const skipNextResultScrollRef = useRef(false);

  useEffect(() => {
    if (!result) return;
    if (skipNextResultScrollRef.current) {
      skipNextResultScrollRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      resultsAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 90);
    return () => clearTimeout(timer);
  }, [result]);

  const handleCvFileSelected = async (file: File | null) => {
    setResult(null);
    setLoadedDoc(null);
    setStatusMsg('');
    if (!file) {
      setSelectedFile(null);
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
    setSelectedFile(file);
    setCvText('');
    if (ext === 'md' || ext === 'txt') {
      try {
        const txt = await file.text();
        setCvText(txt);
      } catch {
        setStatusMsg('Dosya metni okunamadı.');
      }
    }
  };

  const handleJobFileSelected = async (file: File | null) => {
    if (!file) return;
    if (file.size > MAX_JOB_FILE_BYTES) {
      setStatusMsg('İlan dosyası en fazla 2 MB olabilir.');
      return;
    }
    setResult(null);
    try {
      const txt = await file.text();
      setJobText(txt);
    } catch {
      setStatusMsg('İlan dosyası okunamadı.');
    }
  };

  const handlePrintPdf = async () => {
    const trimmed = cvText.trim();
    if (!trimmed) {
      setStatusMsg('PDF için CV metnini (Markdown) metin kutusuna yapıştır.');
      return;
    }
    setStatusMsg('Hazırlanıyor…');
    let htmlDoc: string;
    try {
      htmlDoc = await mdToHtml(trimmed, compactFont ? 10 : 11);
    } catch {
      setStatusMsg('PDF hazırlanamadı: kütüphaneler indirilemedi.');
      return;
    }
    const frame = printFrameRef.current;
    if (!frame) return;
    frame.onload = () => {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    };
    frame.srcdoc = htmlDoc;
    setStatusMsg('Yazdırma penceresinde "PDF olarak kaydet" seç.');
  };

  const handleApplySuggestedKeyword = async (item: SuggestedKeywordItem) => {
    if (!cvText.trim()) return;
    const nextCv = applyKeywordToCvText(cvText, item);
    skipNextResultScrollRef.current = true;
    setSelectedFile(null);
    setLoadedDoc(null);
    setCvText(nextCv);
    setPasteOpen(true);
    if (cvFileInputRef.current) cvFileInputRef.current.value = '';
    const ok = await onRunAnalysis(nextCv, jobText, null);
    if (ok) {
      setStatusMsg(`"${item.term}" CV metnine eklendi ve analiz güncellendi.`);
    }
  };

  const handleTriggerAnalyze = async () => {
    await onRunAnalysis();
  };

  const handleTriggerSample = async () => {
    setSelectedFile(null);
    setLoadedDoc(null);
    setCvText(SAMPLE_CV_TR);
    setJobText(SAMPLE_JOB_TR);
    setPasteOpen(true);
    await onRunAnalysis(SAMPLE_CV_TR, SAMPLE_JOB_TR, null);
  };

  return (
    <div className="space-y-12">
      {/* Asymmetric 2-Column Hero Split */}
      <section className="grid items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: EASE_OUT }}
          className="flex flex-col justify-center lg:col-span-6"
        >
          <p className="text-xs font-semibold tracking-wide text-[#0F766E]">
            Türkçe ATS CV Kontrol Aracı · Açık Kaynak
          </p>

          <h1
            style={{ textWrap: 'balance' }}
            className="mt-3 text-4xl font-extrabold tracking-tight text-[#0C2127] sm:text-5xl leading-[1.08]"
          >
            CV&apos;ni yazılımın{' '}
            <span className="text-[#0F766E]">gözünden</span> gör
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-stone-600 sm:text-lg">
            Dosyandan hangi metin çıkıyor, hangi bilgiler kayboluyor, puanın neden düşüyor?
            Tamamı tarayıcında çalışır — CV&apos;n{' '}
            <strong className="font-semibold text-[#0C2127]">cihazından çıkmaz.</strong>
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-4">
            <a
              href="#analiz-alani"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('analiz-alani')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-all duration-150 hover:bg-[#115E59] active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <ScanSearch className="h-4 w-4" aria-hidden="true" />
              CV&apos;ni Analiz Et
            </a>
          </div>

          {/* Unboxed clean metadata strip */}
          <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#E4DFD4] pt-5 text-xs text-stone-500">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#0C2127]">
              <Shield className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
              Sunucuya yükleme yok
            </span>
            <span aria-hidden="true" className="text-stone-300">
              ·
            </span>
            <span>PDF, DOCX, MD, TXT</span>
            <span aria-hidden="true" className="text-stone-300">
              ·
            </span>
            <span>Anlık yerel analiz</span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08, ease: EASE_OUT }}
          className="hidden lg:col-span-6 lg:block"
        >
          <HeroXrayDemo />
        </motion.div>
      </section>

      {/* Workspace Input Cards */}
      <section
        id="analiz-alani"
        aria-label="CV ve iş ilanı giriş alanı"
        className="space-y-6"
        onPointerEnter={warmUpPython}
        onFocusCapture={warmUpPython}
      >
        {recentSessions}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Left Card: CV Upload + Markdown Paste Accordion */}
          <div className="flex flex-col rounded-2xl border border-[#DFD9CC] bg-white p-6 shadow-[0_12px_32px_-24px_rgba(12,33,39,0.16)]">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#0C2127]">CV Dosyan</h2>
              <span className="text-xs text-stone-500">PDF · DOCX · MD · TXT</span>
            </div>

            <input
              ref={cvFileInputRef}
              id="cv-file"
              type="file"
              accept=".pdf,.docx,.md,.txt"
              className="peer sr-only"
              onChange={(e) => void handleCvFileSelected(e.target.files?.[0] ?? null)}
            />

            <motion.label
              htmlFor="cv-file"
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const dropped = e.dataTransfer.files?.[0] ?? null;
                if (dropped) void handleCvFileSelected(dropped);
              }}
              animate={{
                scale: isDragging ? 1.01 : 1,
                borderColor: isDragging ? '#0F766E' : selectedFile ? '#5EEAD4' : '#D4CEC0',
              }}
              transition={{ duration: 0.16 }}
              className={`peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-teal-700 group relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-5 py-9 text-center transition-colors cursor-pointer ${
                isDragging
                  ? 'bg-teal-50/70'
                  : selectedFile
                    ? 'bg-teal-50/40'
                    : 'bg-[#FAF8F4] hover:bg-teal-50/35 hover:border-teal-600/50'
              }`}
            >
              <motion.div
                animate={{ y: isDragging ? -4 : 0 }}
                transition={{ duration: 0.18 }}
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#0F766E] shadow-xs ring-1 ring-[#E2DDD2] transition-transform duration-150 group-hover:-translate-y-0.5"
              >
                {selectedFile ? (
                  <FileText className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Upload className="h-5 w-5" aria-hidden="true" />
                )}
              </motion.div>

              <strong className="mt-3.5 text-sm font-semibold text-[#0C2127]">
                {selectedFile ? selectedFile.name : 'CV dosyanı buraya bırak'}
              </strong>
              <span className="mt-1 text-xs text-stone-500">
                {selectedFile
                  ? `${Math.max(1, Math.round(selectedFile.size / 1024))} KB · Değiştirmek için tıkla`
                  : 'veya seçmek için tıkla · PDF, DOCX, MD, TXT'}
              </span>
            </motion.label>

            {selectedFile && (
              <div className="mt-3 flex items-center justify-between rounded-lg border border-[#E5E0D5] bg-[#FAF8F4] px-3 py-2 text-xs text-stone-700">
                <span className="truncate font-medium">{selectedFile.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    setLoadedDoc(null);
                    setResult(null);
                    if (cvFileInputRef.current) cvFileInputRef.current.value = '';
                  }}
                  aria-label="Seçilen CV dosyasını kaldır"
                  className="ml-2 inline-flex min-h-11 items-center gap-1 text-stone-500 hover:text-rose-600 cursor-pointer sm:min-h-0"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Kaldır
                </button>
              </div>
            )}

            {/* Smooth Accordion for Pasting Markdown/Text */}
            <div className="mt-4 border-t border-[#EFECE4] pt-4">
              <button
                type="button"
                aria-expanded={pasteOpen}
                onClick={() => setPasteOpen(!pasteOpen)}
                className="flex min-h-11 w-full items-center justify-between text-left text-sm font-semibold text-[#0F766E] transition-colors hover:text-[#115E59] cursor-pointer sm:min-h-0"
              >
                <span>Dosya yerine metin yapıştır</span>
                <motion.span
                  animate={{ rotate: pasteOpen ? 180 : 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                </motion.span>
              </button>

              <AnimatePresence initial={false}>
                {pasteOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: EASE_OUT }}
                    className="mt-3 space-y-3"
                  >
                    <label htmlFor="cv-text" className="block text-xs font-medium text-stone-600">
                      CV metni (Markdown veya düz metin)
                    </label>
                    <textarea
                      id="cv-text"
                      rows={9}
                      spellCheck={false}
                      value={cvText}
                      onChange={(e) => {
                        setCvText(e.target.value);
                        setSelectedFile(null);
                        setLoadedDoc(null);
                        setResult(null);
                        setStatusMsg('');
                        if (cvFileInputRef.current) cvFileInputRef.current.value = '';
                      }}
                      placeholder="# Ad Soyad&#10;İstanbul, Türkiye | ad.soyad@eposta.com&#10;&#10;## İş Deneyimi"
                      className="w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] p-3.5 font-mono text-xs leading-relaxed text-[#0C2127] placeholder:text-stone-400 focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={handlePrintPdf}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CEC0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0C2127] transition-colors hover:bg-[#FAF8F4] cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Printer className="h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
                          Bu metni PDF yap
                        </button>
                        <label className="inline-flex items-center gap-2 text-xs text-stone-600 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={compactFont}
                            onChange={(e) => setCompactFont(e.target.checked)}
                            className="h-4 w-4 rounded border-stone-300 text-[#0F766E] focus:ring-teal-700"
                          />
                          10 pt yazı
                        </label>
                      </div>
                      {cvText.trim().length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setCvText('');
                            setResult(null);
                          }}
                          className="text-xs font-medium text-stone-500 hover:text-[#0C2127] cursor-pointer"
                        >
                          Temizle
                        </button>
                      )}
                    </div>

                    <p className="text-xs leading-relaxed text-stone-500">
                      Düz metin yapıştırabilirsin: ilk satır adın olur, &ldquo;İş Deneyimi&rdquo;,
                      &ldquo;Eğitim&rdquo; gibi satırlar başlık, &ldquo;•&rdquo; veya &ldquo;-&rdquo; ile
                      başlayan satırlar madde olarak yazdırılır. Yazdırma penceresinde &ldquo;PDF olarak
                      kaydet&rdquo; seç, üstbilgi/altbilgiyi kapat.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Right Card: Optional Job Description */}
          <div className="flex flex-col rounded-2xl border border-[#DFD9CC] bg-white p-6 shadow-[0_12px_32px_-24px_rgba(12,33,39,0.16)]">
            <div className="mb-4 flex items-center justify-between gap-2">
              <label htmlFor="job-text" className="text-base font-bold text-[#0C2127]">
                İş ilanı <span className="font-normal text-stone-400">(isteğe bağlı)</span>
              </label>
              <button
                type="button"
                onClick={() => jobFileInputRef.current?.click()}
                className="inline-flex min-h-11 items-center text-xs font-semibold text-[#0F766E] transition-colors hover:text-[#115E59] cursor-pointer whitespace-nowrap shrink-0 sm:min-h-0"
              >
                TXT / MD yükle
              </button>
              <input
                ref={jobFileInputRef}
                type="file"
                accept=".txt,.md"
                aria-label="İlan dosyası (TXT)"
                className="sr-only"
                onChange={(e) => void handleJobFileSelected(e.target.files?.[0] ?? null)}
              />
            </div>

            <JobUrlField
              onText={(text) => {
                setJobText(text);
                setResult(null);
              }}
            />

            <textarea
              id="job-text"
              rows={8}
              value={jobText}
              onChange={(e) => {
                setJobText(e.target.value);
                setResult(null);
              }}
              placeholder="İlan metnini buraya yapıştırırsan anahtar kelime eşleşmesi ve yankı ifadeleri ayrıca gösterilir."
              className="flex-1 min-h-[200px] w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] p-4 text-sm leading-relaxed text-[#0C2127] placeholder:text-stone-400 focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
            />

            <div className="mt-3 flex items-center justify-between text-xs text-stone-500">
              <span>İlan anahtar kelimeleri yerel olarak eşleştirilir.</span>
              {jobText.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setJobText('');
                    setResult(null);
                  }}
                  className="font-medium text-stone-500 hover:text-[#0C2127] cursor-pointer"
                >
                  Temizle
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Action Row */}
        <div className="flex flex-col items-center gap-3">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => void handleTriggerAnalyze()}
              className="inline-flex min-w-[164px] items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-[#115E59] active:scale-[0.98] disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ScanSearch className="h-4 w-4" aria-hidden="true" />
              {isAnalyzing ? 'Taranıyor…' : 'Analiz et'}
            </button>

            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => void handleTriggerSample()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#D4CEC0] bg-white px-5 py-3 text-sm font-semibold text-[#0C2127] transition-all duration-150 hover:border-[#BDB6A6] hover:bg-[#FAF8F4] active:scale-[0.98] disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
            >
              Örnekle dene
            </button>
          </div>

          <AnimatePresence mode="wait">
            {isAnalyzing ? (
              <motion.div
                key="scanning-bar"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="w-full max-w-sm space-y-1.5 text-center"
              >
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E6E1D6]">
                  <motion.div
                    initial={{ x: '-100%' }}
                    animate={{ x: '100%' }}
                    transition={{ repeat: Infinity, duration: 0.9, ease: 'easeInOut' }}
                    className="h-full w-1/2 rounded-full bg-[#0F766E]"
                  />
                </div>
                <p role="status" className="text-xs font-medium text-[#0F766E]">
                  ATS röntgeni çıkarılıyor…
                </p>
              </motion.div>
            ) : statusMsg ? (
              <motion.p
                key="status-msg"
                role="status"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="text-sm font-medium text-[#0C2127]"
              >
                {statusMsg}
              </motion.p>
            ) : (
              <p className="text-center text-xs text-stone-500 max-w-xl">
                Tüm dosya çözümleme ve puanlama işlemleri tarayıcında anında yapılır. CV ve ilan
                metni hiçbir sunucuya gönderilmez.
              </p>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* Diagnostic Results Dashboard */}
      <div ref={resultsAnchorRef} className="scroll-mt-20 space-y-6">
        {result && (
          <>
            <ResultsDashboard
              result={result}
              pdfPages={loadedDoc?.pdfPages ?? []}
              pdfTotalPages={loadedDoc?.pdfTotalPages ?? 0}
              fileExt={loadedDoc?.ext ?? 'md'}
              hasJobInput={jobText.trim().length > 0}
              sourceLabel={selectedFile ? selectedFile.name : (restoredSourceLabel ?? 'Yapıştırılan CV metni')}
            />
            <SuggestedKeywordsPanel
              result={result}
              hasJobInput={jobText.trim().length > 0}
              canApplyToCvText={cvText.trim().length > 0}
              onApplyKeyword={(item) => void handleApplySuggestedKeyword(item)}
            />
          </>
        )}
      </div>

      {/* Mobilde röntgen önizlemesi yükleme alanının altında: kullanıcı önce dosyasını görür */}
      {!result && (
        <div className="lg:hidden">
          <HeroXrayDemo />
        </div>
      )}

      {/* Editorial Visual Feature Strip — Airy rest section linking real app tools */}
      <section aria-label="Kaynaklar ve araçlar" className="border-t border-[#E5E0D5] pt-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#B45309]">
              Hazırlık Kaynakları
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#0C2127]">
              CV&apos;ni baştan sona güçlendir
            </h2>
          </div>
          <p className="text-sm text-stone-500">
            Rehber, kontrol listesi ve tek sütunlu şablonlar tek çatı altında.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {EDITORIAL_HIGHLIGHTS.map((card) => (
            <motion.button
              key={card.target}
              type="button"
              whileHover={{ y: -3 }}
              transition={{ duration: 0.18, ease: EASE_OUT }}
              onClick={() => onNavigate(card.target)}
              className="group flex flex-col overflow-hidden rounded-2xl border border-[#DFD9CC] bg-white text-left shadow-[0_10px_30px_-24px_rgba(12,33,39,0.2)] transition-colors hover:border-[#C9C1B1] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              <div className="aspect-[16/10] w-full overflow-hidden bg-[#EFECE4]">
                <EditorialImage
                  src={card.image}
                  alt={card.alt}
                  fallbackTitle={card.title}
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <h3 className="text-base font-bold text-[#0C2127] group-hover:text-[#0F766E] transition-colors">
                    {card.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-stone-600">{card.subtitle}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E]">
                  {card.cta}
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </div>
            </motion.button>
          ))}
        </div>
      </section>

      <iframe
        ref={printFrameRef}
        title="Yazdırma"
        aria-hidden="true"
        sandbox="allow-modals allow-same-origin"
        className="hidden"
      />
    </div>
  );
}

export async function runLocalCvAnalysis(
  selectedFile: File | null,
  cvText: string,
  jobText: string,
  options?: { renderPages?: boolean },
): Promise<{ result: AnalysisResult; loadedDoc: LoadedCvDocument | null; status: string }> {
  if (selectedFile) {
    const loadedDoc = await loadCvFile(selectedFile, options);
    const result = await analyzeWithPython({
      ext: loadedDoc.ext,
      data: new Uint8Array(await selectedFile.arrayBuffer()),
      jobText,
      pdfItems: loadedDoc.pdfItems,
    });
    return {
      result,
      loadedDoc,
      status: `Analiz edilen: ${selectedFile.name}`,
    };
  }
  const result = await analyzeWithPython({ ext: 'md', data: cvText, jobText, pdfItems: [] });
  return {
    result,
    loadedDoc: null,
    status: 'Analiz edilen: yapıştırılan metin',
  };
}
