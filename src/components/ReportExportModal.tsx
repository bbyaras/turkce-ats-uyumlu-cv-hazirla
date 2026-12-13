import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Download,
  FileText,
  Printer,
  Shield,
  X,
} from 'lucide-react';
import type { AnalysisResult } from '../engine/types';
import type { ProTip } from '../engine/proTips';
import type { StructureEvaluation } from '../engine/structureScore';
import {
  buildAnalysisReportHtml,
  buildReportFilename,
  DEFAULT_REPORT_OPTIONS,
  type ReportSectionOptions,
} from '../engine/reportBuilder';

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface ReportExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  result: AnalysisResult;
  structure: StructureEvaluation;
  proTips: ProTip[];
  sourceLabel: string;
}

export function ReportExportModal({
  isOpen,
  onClose,
  result,
  structure,
  proTips,
  sourceLabel,
}: ReportExportModalProps) {
  const [options, setOptions] = useState<ReportSectionOptions>(DEFAULT_REPORT_OPTIONS);
  const [feedback, setFeedback] = useState('');
  const previewFrameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFeedback('');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const reportHtml = useMemo(
    () =>
      buildAnalysisReportHtml({
        result,
        structure,
        proTips,
        sourceLabel,
        options,
      }),
    [options, proTips, result, sourceLabel, structure],
  );

  const toggleOption = (key: keyof ReportSectionOptions) => {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
    setFeedback('');
  };

  const handlePrintPdf = () => {
    const win = previewFrameRef.current?.contentWindow;
    if (!win) return;
    win.focus();
    win.print();
    setFeedback('Yazdırma penceresinde "PDF olarak kaydet" seçin.');
  };

  const handleDownloadHtml = () => {
    const filename = buildReportFilename(sourceLabel, 'html');
    const blob = new Blob([reportHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setFeedback(`${filename} indirildi.`);
  };

  const sectionCheckboxes: Array<{
    key: keyof ReportSectionOptions;
    label: string;
    available: boolean;
  }> = [
    { key: 'includeStructure', label: 'Bölüm ve başlık yapısı', available: true },
    { key: 'includeProTips', label: `Pro İpuçları (${proTips.length})`, available: proTips.length > 0 },
    { key: 'includeFindings', label: `Detaylı bulgular (${result.findings.length})`, available: true },
    {
      key: 'includeJobMatch',
      label: result.job ? `İlan eşleşmesi (%${result.job.percent})` : 'İlan eşleşmesi',
      available: Boolean(result.job),
    },
    { key: 'includePrivacy', label: `Gizlilik taraması (${result.privacy.length})`, available: true },
    { key: 'includeParsedFields', label: 'Okunan temel alanlar', available: true },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="report-export-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C2127]/60 p-4 sm:p-6"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-modal-title"
            initial={{ opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.985 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#DFD9CC] bg-[#FBF9F5] shadow-2xl"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-4 border-b border-[#E5E0D5] bg-white px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#0F766E] ring-1 ring-teal-200/80">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="report-modal-title"
                    className="truncate text-base font-bold text-[#0C2127] sm:text-lg"
                  >
                    PDF Özet Raporu
                  </h2>
                  <p className="truncate text-xs text-stone-500">
                    {sourceLabel} · Ekibinle paylaşmak veya arşivlemek için temiz A4 çıktı
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Rapor penceresini kapat"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2DDD2] bg-[#FAF8F4] text-stone-600 transition-colors hover:bg-white hover:text-[#0C2127] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="grid flex-1 gap-5 overflow-y-auto p-5 sm:p-6 lg:grid-cols-12">
              {/* Left Sidebar: Export Controls */}
              <div className="flex flex-col justify-between gap-5 lg:col-span-4">
                <div className="space-y-4">
                  <div className="rounded-xl border border-[#E5E0D5] bg-white p-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                      Rapora dahil edilecekler
                    </h3>
                    <div className="mt-3 space-y-2.5">
                      {sectionCheckboxes
                        .filter((item) => item.available)
                        .map((item) => (
                          <label
                            key={item.key}
                            className="flex items-center gap-2.5 text-sm text-[#0C2127] cursor-pointer select-none"
                          >
                            <input
                              type="checkbox"
                              checked={options[item.key]}
                              onChange={() => toggleOption(item.key)}
                              className="h-4 w-4 rounded border-stone-300 text-[#0F766E] focus:ring-teal-700"
                            />
                            <span>{item.label}</span>
                          </label>
                        ))}
                    </div>
                  </div>

                  {/* Sharing Privacy Toggle */}
                  <div className="rounded-xl border border-[#E5E0D5] bg-white p-4">
                    <label className="flex items-start gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={options.maskPersonalInfo}
                        onChange={() => toggleOption('maskPersonalInfo')}
                        className="mt-0.5 h-4 w-4 rounded border-stone-300 text-[#0F766E] focus:ring-teal-700"
                      />
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 text-sm font-semibold text-[#0C2127]">
                          <Shield className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                          Kişisel bilgileri maskele
                        </span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-stone-500">
                          Başkalarıyla paylaşırken e-posta, telefon ve gizlilik örneklerini gizler.
                        </span>
                      </span>
                    </label>
                  </div>
                </div>

                {/* Export Actions */}
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={handlePrintPdf}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-[#115E59] active:scale-[0.99] cursor-pointer"
                  >
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    PDF Olarak Kaydet / Yazdır
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadHtml}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#D4CEC0] bg-white px-4 py-2.5 text-sm font-semibold text-[#0C2127] transition-colors hover:border-[#BDB6A6] hover:bg-[#FAF8F4] cursor-pointer"
                  >
                    <Download className="h-4 w-4 text-stone-500" aria-hidden="true" />
                    HTML Rapor İndir
                  </button>

                  {feedback ? (
                    <p role="status" className="text-center text-xs font-medium text-[#0F766E]">
                      {feedback}
                    </p>
                  ) : (
                    <p className="text-center text-[11px] leading-relaxed text-stone-500">
                      Rapor tamamen tarayıcında oluşturulur; hiçbir veri sunucuya gönderilmez.
                    </p>
                  )}
                </div>
              </div>

              {/* Right Column: Live A4 Report Preview */}
              <div className="flex flex-col lg:col-span-8">
                <div className="mb-2 flex items-center justify-between text-xs text-stone-500">
                  <span className="font-medium text-[#0C2127]">Canlı A4 Önizleme</span>
                  <span className="font-mono text-[11px]">A4 · 210×297 mm</span>
                </div>
                <div className="flex-1 overflow-hidden rounded-xl border border-[#DFD9CC] bg-[#EFECE4] p-3">
                  <iframe
                    ref={previewFrameRef}
                    title="PDF Özet Rapor Önizlemesi"
                    srcDoc={reportHtml}
                    sandbox="allow-modals allow-same-origin"
                    className="h-[420px] w-full rounded-lg border border-[#DDD7C9] bg-white shadow-xs lg:h-[520px]"
                  />
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
