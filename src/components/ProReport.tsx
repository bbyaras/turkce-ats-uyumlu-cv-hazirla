import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { FileDown, Lock, X } from 'lucide-react';
import { LICENSE_PUBLIC_KEY, PURCHASE_URL } from '../data/pro';
import { verifyLicense } from '../engine/license';
import type { AnalysisResult } from '../engine/types';
import type { ProTip } from '../engine/proTips';
import type { StructureEvaluation } from '../engine/structureScore';
import { ReportExportModal } from './ReportExportModal';

const STORAGE_KEY = 'cv-rontgeni-lisans';

interface ProReportProps {
  result: AnalysisResult;
  structure: StructureEvaluation;
  proTips: ProTip[];
  sourceLabel: string;
}

export function ProReport(props: ProReportProps) {
  const [licensed, setLicensed] = useState(false);
  const [open, setOpen] = useState<'report' | 'license' | null>(null);
  const [key, setKey] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) void verifyLicense(saved, LICENSE_PUBLIC_KEY).then(setLicensed);
  }, []);

  if (!LICENSE_PUBLIC_KEY) return null;

  const activate = async (e: FormEvent) => {
    e.preventDefault();
    if (!(await verifyLicense(key, LICENSE_PUBLIC_KEY))) {
      setError('Anahtar geçersiz. E-postadaki anahtarın tamamını yapıştır.');
      return;
    }
    localStorage.setItem(STORAGE_KEY, key.trim());
    setLicensed(true);
    setOpen('report');
  };

  return (
    <div className="flex justify-end">
      <button
        type="button"
        onClick={() => setOpen(licensed ? 'report' : 'license')}
        className="inline-flex items-center gap-2 rounded-xl border border-[#D4CEC0] bg-white px-4 py-2 text-sm font-semibold text-[#0C2127] transition-colors hover:border-[#0F766E] hover:text-[#0F766E] cursor-pointer"
      >
        {licensed ? <FileDown className="h-4 w-4" aria-hidden="true" /> : <Lock className="h-4 w-4" aria-hidden="true" />}
        PDF Raporu Al (Pro)
      </button>

      {/* Sonuç bölümü transform kullandığı için pencereler body'ye taşınır, yoksa ekran dışında açılır */}
      {createPortal(
        <>
          {open === 'license' && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C2127]/60 p-4">
              <form
                onSubmit={(e) => void activate(e)}
                role="dialog"
                aria-modal="true"
                aria-labelledby="license-title"
                className="w-full max-w-md space-y-3 rounded-2xl border border-[#DFD9CC] bg-white p-6 shadow-2xl"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 id="license-title" className="text-lg font-bold text-[#0C2127]">PDF raporu Pro özelliğidir</h2>
                  <button type="button" onClick={() => setOpen(null)} aria-label="Kapat" className="text-stone-500 cursor-pointer">
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
                <p className="text-sm leading-relaxed text-stone-600">
                  Satın aldıysan lisans anahtarını yapıştır. Anahtar bu tarayıcıda saklanır; CV&apos;n yine cihazından çıkmaz.
                </p>
                <textarea
                  value={key}
                  onChange={(e) => {
                    setKey(e.target.value);
                    setError('');
                  }}
                  rows={4}
                  aria-label="Lisans anahtarı"
                  placeholder="CVR1.…"
                  className="w-full rounded-lg border border-[#D4CEC0] p-3 font-mono text-xs"
                />
                {error && <p role="alert" className="text-xs font-medium text-rose-700">{error}</p>}
                <div className="flex items-center justify-between gap-3">
                  {PURCHASE_URL ? (
                    <a href={PURCHASE_URL} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-[#0F766E] underline">
                      Satın al
                    </a>
                  ) : (
                    <span />
                  )}
                  <button type="submit" className="rounded-xl bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#115E59] cursor-pointer">
                    Etkinleştir
                  </button>
                </div>
              </form>
            </div>
          )}

          <ReportExportModal {...props} isOpen={open === 'report'} onClose={() => setOpen(null)} />
        </>,
        document.body,
      )}
    </div>
  );
}
