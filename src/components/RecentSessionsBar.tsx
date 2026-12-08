import { Briefcase, Clock, FileText, History, RotateCcw, Trash2, X } from 'lucide-react';
import {
  MAX_SAVED_SESSIONS,
  formatSessionDate,
  type SavedAnalysisSession,
} from '../engine/sessionHistory';

interface RecentSessionsBarProps {
  sessions: SavedAnalysisSession[];
  activeSessionId: string | null;
  onRestore: (session: SavedAnalysisSession) => void;
  onDelete: (sessionId: string) => void;
  onClearAll: () => void;
}

function scoreBadgeStyle(score: number): string {
  if (score >= 80) return 'border-teal-200 bg-teal-50 text-[#0F766E]';
  if (score >= 50) return 'border-amber-200 bg-amber-50 text-[#B45309]';
  return 'border-rose-200 bg-rose-50 text-rose-700';
}

function formatExtLabel(ext: string): string {
  const lower = ext.toLowerCase();
  if (lower === 'pdf') return 'PDF';
  if (lower === 'docx') return 'DOCX';
  if (lower === 'txt') return 'TXT';
  return 'Metin';
}

export function RecentSessionsBar({
  sessions,
  activeSessionId,
  onRestore,
  onDelete,
  onClearAll,
}: RecentSessionsBarProps) {
  if (sessions.length === 0) return null;

  return (
    <div
      data-testid="recent-sessions"
      aria-label="Kayıtlı son analizler"
      className="rounded-2xl border border-[#DFD9CC] bg-white/95 p-5 shadow-[0_10px_28px_-24px_rgba(12,33,39,0.16)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE4] pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <History className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
          <h2 className="text-sm font-bold text-[#0C2127]">Son Analizler</h2>
          <span className="font-mono text-xs text-stone-500 tabular-nums">
            ({sessions.length}/{MAX_SAVED_SESSIONS})
          </span>
          <span className="hidden text-xs text-stone-400 sm:inline">
            · Tekrar yüklemeden devam et (yalnızca bu tarayıcıda saklanır)
          </span>
        </div>

        <button
          type="button"
          onClick={onClearAll}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-stone-500 transition-colors hover:bg-[#FAF8F4] hover:text-rose-700 cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          Geçmişi temizle
        </button>
      </div>

      <div className="mt-3.5 grid gap-3 md:grid-cols-3">
        {sessions.map((session) => {
          const isActive = session.id === activeSessionId;
          const timeLabel = formatSessionDate(session.savedAt);
          return (
            <div
              key={session.id}
              data-testid="recent-session-card"
              className={`group relative flex items-stretch rounded-xl border transition-all ${
                isActive
                  ? 'border-[#0F766E] bg-teal-50/35 shadow-[0_6px_18px_-14px_rgba(15,118,110,0.45)]'
                  : 'border-[#E6E1D6] bg-[#FAF8F4]/70 hover:border-[#C9C1B1] hover:bg-white'
              }`}
            >
              <button
                type="button"
                onClick={() => onRestore(session)}
                aria-current={isActive ? 'true' : undefined}
                className="flex min-w-0 flex-1 flex-col justify-between gap-2.5 p-3.5 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-700 rounded-l-xl"
              >
                <div className="flex items-start justify-between gap-2 pr-5">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <FileText
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isActive ? 'text-[#0F766E]' : 'text-stone-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate text-sm font-semibold text-[#0C2127] group-hover:text-[#0F766E] transition-colors">
                      {session.sourceLabel}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-xs font-bold tabular-nums ${scoreBadgeStyle(
                      session.score,
                    )}`}
                  >
                    {session.score}/100
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-xs text-stone-600">
                  <Briefcase className="h-3 w-3 shrink-0 text-stone-400" aria-hidden="true" />
                  {session.jobPreview ? (
                    <span className="truncate">
                      {session.jobPreview}
                      {session.jobMatchPercent !== null && (
                        <span className="ml-1 font-mono font-semibold text-[#0F766E] tabular-nums">
                          · %{session.jobMatchPercent}
                        </span>
                      )}
                    </span>
                  ) : (
                    <span className="text-stone-400">İş ilanı eklenmedi</span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] text-stone-500">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3 text-stone-400" aria-hidden="true" />
                    <span>{timeLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono uppercase">{formatExtLabel(session.fileExt)}</span>
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      isActive ? 'text-[#0F766E]' : 'text-stone-500 group-hover:text-[#0F766E]'
                    }`}
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    {isActive ? 'Açık' : 'Geri yükle'}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onDelete(session.id)}
                aria-label={`${session.sourceLabel} kaydını sil`}
                title="Kaydı sil"
                className="absolute top-2 right-2 rounded-md p-1 text-stone-400 transition-colors hover:bg-rose-50 hover:text-rose-700 cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-700"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
