import { useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Link2,
  Loader2,
  Upload,
} from 'lucide-react';
import type { FetchedJobResult, JobInputMode } from '../engine/jobUrlFetcher';

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface JobInputCardProps {
  mode: JobInputMode;
  onModeChange: (mode: JobInputMode) => void;
  jobText: string;
  onJobTextChange: (value: string) => void;
  onJobFileSelected: (file: File | null) => Promise<void>;
  jobUrl: string;
  onJobUrlChange: (value: string) => void;
  isFetchingUrl: boolean;
  fetchedJob: FetchedJobResult | null;
  fetchError: { message: string; suggestPaste: boolean } | null;
  onFetchJobUrl: () => Promise<void>;
  onEditFetchedAsContent: () => void;
  onClearJobUrl: () => void;
}

export function JobInputCard({
  mode,
  onModeChange,
  jobText,
  onJobTextChange,
  onJobFileSelected,
  jobUrl,
  onJobUrlChange,
  isFetchingUrl,
  fetchedJob,
  fetchError,
  onFetchJobUrl,
  onEditFetchedAsContent,
  onClearJobUrl,
}: JobInputCardProps) {
  const jobFileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      className={`flex flex-col rounded-2xl border border-[#DFD9CC] bg-white p-6 shadow-[0_12px_32px_-24px_rgba(12,33,39,0.16)] ${
        mode === 'link' ? 'self-start' : ''
      }`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
        <label
          htmlFor={mode === 'content' ? 'job-text' : 'job-url'}
          className="text-base font-bold text-[#0C2127]"
        >
          İş ilanı <span className="font-normal text-stone-400">(isteğe bağlı)</span>
        </label>

        <div
          role="tablist"
          aria-label="İş ilanı giriş yöntemi"
          className="inline-flex items-center gap-1 rounded-lg border border-[#DFD9CC] bg-[#EFECE4]/85 p-1"
        >
          <button
            type="button"
            role="tab"
            id="job-tab-content"
            aria-selected={mode === 'content'}
            aria-controls="job-panel-content"
            onClick={() => onModeChange('content')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
              mode === 'content'
                ? 'bg-white text-[#0C2127] shadow-xs'
                : 'text-stone-600 hover:text-[#0C2127]'
            }`}
          >
            <FileText
              className={`h-3.5 w-3.5 ${mode === 'content' ? 'text-[#0F766E]' : 'text-stone-500'}`}
              aria-hidden="true"
            />
            İçerik
          </button>

          <button
            type="button"
            role="tab"
            id="job-tab-link"
            aria-selected={mode === 'link'}
            aria-controls="job-panel-link"
            onClick={() => onModeChange('link')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
              mode === 'link'
                ? 'bg-white text-[#0C2127] shadow-xs'
                : 'text-stone-600 hover:text-[#0C2127]'
            }`}
          >
            <Link2
              className={`h-3.5 w-3.5 ${mode === 'link' ? 'text-[#0F766E]' : 'text-stone-500'}`}
              aria-hidden="true"
            />
            Link
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {mode === 'content' ? (
          <motion.div
            key="job-content-panel"
            id="job-panel-content"
            role="tabpanel"
            aria-labelledby="job-tab-content"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: EASE_OUT }}
            className="flex flex-1 flex-col"
          >
            <textarea
              id="job-text"
              rows={8}
              value={jobText}
              onChange={(e) => onJobTextChange(e.target.value)}
              placeholder="İlan metnini buraya yapıştırırsan anahtar kelime eşleşmesi ve yankı ifadeleri ayrıca gösterilir."
              className="flex-1 min-h-[200px] w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] p-4 text-sm leading-relaxed text-[#0C2127] placeholder:text-stone-400 focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
              <span>İlan anahtar kelimeleri yerel olarak eşleştirilir.</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => jobFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 font-semibold text-[#0F766E] transition-colors hover:text-[#115E59] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  TXT / MD yükle
                </button>
                <input
                  ref={jobFileInputRef}
                  type="file"
                  accept=".txt,.md"
                  aria-label="İlan dosyası (TXT)"
                  className="sr-only"
                  onChange={(e) => void onJobFileSelected(e.target.files?.[0] ?? null)}
                />
                {jobText.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => onJobTextChange('')}
                    aria-label="İlan metnini temizle"
                    className="font-medium text-stone-500 hover:text-[#0C2127] cursor-pointer"
                  >
                    Temizle
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="job-link-panel"
            id="job-panel-link"
            role="tabpanel"
            aria-labelledby="job-tab-link"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: EASE_OUT }}
            className="space-y-3"
          >
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Link2
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
                  aria-hidden="true"
                />
                <input
                  id="job-url"
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  spellCheck={false}
                  value={jobUrl}
                  onChange={(e) => onJobUrlChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void onFetchJobUrl();
                    }
                  }}
                  placeholder="https://sirket.com/kariyer/ilan"
                  aria-label="İş ilanı bağlantısı"
                  className="h-10 w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] pl-9 pr-3 text-sm text-[#0C2127] placeholder:text-stone-400 focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                />
              </div>

              <button
                type="button"
                disabled={isFetchingUrl}
                onClick={() => void onFetchJobUrl()}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#D4CEC0] bg-white px-4 text-xs font-semibold text-[#0C2127] transition-colors hover:border-[#0F766E] hover:bg-teal-50/40 hover:text-[#0F766E] disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
              >
                {isFetchingUrl ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0F766E]" aria-hidden="true" />
                    Alınıyor…
                  </>
                ) : (
                  'İlanı getir'
                )}
              </button>
            </div>

            {fetchError && (
              <div
                role="alert"
                className="rounded-xl border border-amber-200 bg-amber-50/75 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p>{fetchError.message}</p>
                    {fetchError.suggestPaste && (
                      <button
                        type="button"
                        onClick={() => onModeChange('content')}
                        className="font-semibold text-[#0F766E] underline decoration-teal-700/40 underline-offset-2 hover:text-[#115E59] cursor-pointer"
                      >
                        İçerik sekmesine geç
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {fetchedJob && !fetchError && (
              <div className="rounded-xl border border-teal-200/90 bg-teal-50/55 px-3.5 py-2.5 text-xs text-teal-950">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0 font-semibold">
                    <CheckCircle2
                      className="h-3.5 w-3.5 shrink-0 text-[#0F766E]"
                      aria-hidden="true"
                    />
                    <span className="truncate">
                      {fetchedJob.title || fetchedJob.hostname}
                    </span>
                    <span className="shrink-0 font-mono font-normal text-teal-800/80 tabular-nums">
                      · {fetchedJob.wordCount} kelime
                    </span>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={onEditFetchedAsContent}
                      className="font-semibold text-[#0F766E] hover:text-[#115E59] cursor-pointer"
                    >
                      İçeriği gör
                    </button>
                    <button
                      type="button"
                      onClick={onClearJobUrl}
                      aria-label="İlan bağlantısını temizle"
                      className="font-medium text-stone-500 hover:text-[#0C2127] cursor-pointer"
                    >
                      Temizle
                    </button>
                  </div>
                </div>
                <p className="mt-1 line-clamp-2 text-stone-600">
                  {fetchedJob.text.replace(/\s+/g, ' ').slice(0, 180)}
                </p>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 text-xs leading-relaxed text-stone-500">
              <span>
                CV&apos;n cihazından çıkmaz; yalnızca ilan bağlantısı okunmaya çalışılır. Erişim
                engelli sitelerde İçerik sekmesini kullan.
              </span>
              {jobUrl.trim().length > 0 && !fetchedJob && (
                <button
                  type="button"
                  onClick={onClearJobUrl}
                  aria-label="İlan bağlantısını temizle"
                  className="shrink-0 font-medium text-stone-500 hover:text-[#0C2127] cursor-pointer"
                >
                  Temizle
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
