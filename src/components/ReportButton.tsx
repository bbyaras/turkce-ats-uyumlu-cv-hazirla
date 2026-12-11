import { useState } from 'react';
import { createPortal } from 'react-dom';
import { FileDown } from 'lucide-react';
import type { AnalysisResult } from '../engine/types';
import type { ProTip } from '../engine/proTips';
import type { StructureEvaluation } from '../engine/structureScore';
import { ReportExportModal } from './ReportExportModal';

interface ReportButtonProps {
  result: AnalysisResult;
  structure: StructureEvaluation;
  proTips: ProTip[];
  sourceLabel: string;
}

export function ReportButton(props: ReportButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex justify-end">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-xl border border-[#D4CEC0] bg-white px-4 py-2 text-sm font-semibold text-[#0C2127] transition-colors hover:border-[#0F766E] hover:text-[#0F766E] cursor-pointer"
      >
        <FileDown className="h-4 w-4" aria-hidden="true" />
        PDF Raporu Al
      </button>

      {/* Sonuç bölümü transform kullandığı için pencere body'ye taşınır, yoksa ekran dışında açılır */}
      {createPortal(<ReportExportModal {...props} isOpen={open} onClose={() => setOpen(false)} />, document.body)}
    </div>
  );
}
