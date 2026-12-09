import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, Plus, Tag } from 'lucide-react';
import type { AnalysisResult } from '../engine/types';
import {
  buildSuggestedKeywords,
  type SuggestedKeywordItem,
} from '../engine/keywordSuggestions';

interface SuggestedKeywordsPanelProps {
  result: AnalysisResult;
  hasJobInput: boolean;
  canApplyToCvText: boolean;
  onApplyKeyword: (item: SuggestedKeywordItem) => void;
}

export function SuggestedKeywordsPanel({
  result,
  hasJobInput,
  canApplyToCvText,
  onApplyKeyword,
}: SuggestedKeywordsPanelProps) {
  const [copiedTerm, setCopiedTerm] = useState<string | null>(null);

  const suggestions = useMemo(() => buildSuggestedKeywords(result), [result]);

  if (!hasJobInput || !result.job) {
    return null;
  }

  const handleCopyTerm = async (term: string) => {
    try {
      await navigator.clipboard.writeText(term);
      setCopiedTerm(term);
      window.setTimeout(() => {
        setCopiedTerm((current) => (current === term ? null : current));
      }, 1800);
    } catch {
      setCopiedTerm(null);
    }
  };

  if (suggestions.length === 0) {
    return (
      <section
        aria-label="Önerilen anahtar kelimeler"
        className="rounded-2xl border border-[#DFD9CC] bg-white p-6 shadow-[0_12px_32px_-26px_rgba(12,33,39,0.22)]"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#0F766E]">
              <Check className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-bold text-[#0C2127]">
                Öne çıkan ilan terimleri CV&apos;nde yer alıyor
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-stone-600">
                İlanla anahtar terim eşleşmesi %{result.job.percent}. Terimleri yalnızca sahip
                olduğun gerçek deneyimlerin bağlamında tutmaya devam et.
              </p>
            </div>
          </div>
          <span className="font-mono text-xs font-semibold text-[#0F766E]">
            {result.job.found.length} eşleşen terim
          </span>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Önerilen anahtar kelimeler"
      className="rounded-2xl border border-[#DFD9CC] bg-white p-6 sm:p-7 shadow-[0_14px_34px_-26px_rgba(12,33,39,0.22)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EAE5DA] pb-4">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#0F766E]">
            <Tag className="h-3.5 w-3.5" aria-hidden="true" />
            İlan Anahtar Kelime Önerileri
          </p>
          <h3 className="mt-1 text-lg font-bold tracking-tight text-[#0C2127]">
            CV&apos;ne ekleyebileceğin eksik ilan terimleri
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-stone-600">
            Yalnızca gerçekten deneyimin olan terimleri ekle. Tek tıkla{' '}
            <strong className="font-semibold text-[#0C2127]">Yetenekler</strong> bölümüne ekleyip
            puanını anında güncelleyebilirsin.
          </p>
        </div>

        <div className="flex flex-col items-end gap-1 text-right">
          <span className="font-mono text-xs font-semibold text-[#B45309]">
            {suggestions.length} eksik terim
          </span>
          <span className="text-xs text-stone-500">
            Mevcut ilan eşleşmesi: %{result.job.percent}
          </span>
        </div>
      </div>

      {!canApplyToCvText && (
        <div className="mt-4 rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-xs leading-relaxed text-amber-900">
          Yüklü PDF/DOCX dosyası doğrudan düzenlenemez. Terimleri tek tıkla eklemek için CV
          metnini metin kutusuna yapıştırabilir veya aşağıdan terimleri kopyalayabilirsin.
        </div>
      )}

      <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {suggestions.map((item) => {
          const isCopied = copiedTerm === item.term;
          return (
            <li
              key={item.term}
              className="flex flex-col justify-between gap-3 rounded-xl border border-[#EAE5DA] bg-[#FAF8F4] p-4 transition-colors hover:border-[#D4CEC0]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-[#0C2127] break-words">
                    {item.term}
                  </span>
                  <span
                    className={`shrink-0 font-mono text-[11px] font-semibold ${
                      item.priority === 'high' ? 'text-[#B45309]' : 'text-stone-500'
                    }`}
                  >
                    {item.priority === 'high' ? 'Öncelikli' : item.targetSectionLabel}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-stone-600">{item.reason}</p>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[#EAE5DA] pt-3">
                <span className="text-[11px] font-medium text-stone-500">
                  Hedef: {item.targetSectionLabel}
                </span>

                {canApplyToCvText ? (
                  <button
                    type="button"
                    onClick={() => onApplyKeyword(item)}
                    aria-label={`"${item.term}" anahtar kelimesini CV'ye ekle`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#115E59] active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    CV&apos;ye ekle
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleCopyTerm(item.term)}
                    aria-label={`"${item.term}" anahtar kelimesini kopyala`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CEC0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0C2127] transition-colors hover:bg-[#F4F1EA] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                        Kopyalandı
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
                        Kopyala
                      </>
                    )}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {result.job.echoes.length > 0 && (
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#EAE5DA] bg-[#F6F4EF] px-4 py-3 text-xs leading-relaxed text-stone-600">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
          <p>
            <strong className="font-semibold text-[#0C2127]">Yankı uyarısı:</strong> İlandan{' '}
            {result.job.echoes.length} ifade uzun cümle bloğu halinde CV&apos;nde geçiyor. Sadece
            araç ve beceri adlarını ekle; cümleleri kendi deneyiminden yaz.
          </p>
        </div>
      )}
    </section>
  );
}
