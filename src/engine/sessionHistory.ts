import type { AnalysisResult } from './types';
import type { JobInputMode } from './jobUrlFetcher';

export const SESSION_STORAGE_KEY = 'cv_rontgeni_recent_sessions_v1';
export const MAX_SAVED_SESSIONS = 3;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SavedAnalysisSession {
  id: string;
  savedAt: string;
  sourceLabel: string;
  fileExt: string;
  cvText: string;
  jobInputMode: JobInputMode;
  jobText: string;
  jobUrl: string;
  jobPreview: string;
  score: number;
  jobMatchPercent: number | null;
  result: AnalysisResult;
}

export interface SaveSessionInput {
  sourceFileName: string | null;
  fileExt: string;
  cvText: string;
  jobInputMode: JobInputMode;
  jobText: string;
  jobUrl: string;
  result: AnalysisResult;
  now?: Date;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Storage access blocked (e.g. restricted iframe or privacy mode)
  }
  return null;
}

function truncateText(value: string, maxLen: number): string {
  const cleaned = value.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

export function deriveSessionTitle(
  sourceFileName: string | null,
  cvText: string,
  result: AnalysisResult,
): string {
  if (sourceFileName && sourceFileName.trim()) {
    return truncateText(sourceFileName, 44);
  }
  const detectedName = result.fields?.name?.trim();
  if (detectedName) {
    return truncateText(detectedName, 44);
  }
  const firstLine = cvText
    .split(/\r?\n/)
    .map((line) => line.replace(/^#+\s*/, '').replace(/^[-*•]\s*/, '').trim())
    .find((line) => line.length >= 2);
  if (firstLine) {
    return truncateText(firstLine, 44);
  }
  return 'Yapıştırılan CV';
}

export function deriveJobPreview(jobText: string, jobUrl = ''): string {
  const firstLine = jobText
    .split(/\r?\n/)
    .map((line) => line.replace(/^#+\s*/, '').replace(/^[-*•]\s*/, '').trim())
    .find((line) => line.length >= 2);
  if (firstLine) {
    return truncateText(firstLine, 48);
  }
  if (jobUrl.trim()) {
    try {
      const parsed = new URL(jobUrl.trim());
      return truncateText(parsed.hostname.replace(/^www\./, ''), 48);
    } catch {
      return truncateText(jobUrl.trim(), 48);
    }
  }
  return '';
}

function isValidSession(candidate: unknown): candidate is SavedAnalysisSession {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    obj.id.length > 0 &&
    typeof obj.savedAt === 'string' &&
    typeof obj.sourceLabel === 'string' &&
    typeof obj.fileExt === 'string' &&
    typeof obj.cvText === 'string' &&
    (obj.jobInputMode === 'content' || obj.jobInputMode === 'link') &&
    typeof obj.jobText === 'string' &&
    typeof obj.jobUrl === 'string' &&
    typeof obj.jobPreview === 'string' &&
    typeof obj.score === 'number' &&
    (obj.jobMatchPercent === null || typeof obj.jobMatchPercent === 'number') &&
    Boolean(obj.result && typeof obj.result === 'object')
  );
}

function persistSessions(sessions: SavedAnalysisSession[], storage: StorageLike | null): void {
  if (!storage) return;
  const trimmed = sessions.slice(0, MAX_SAVED_SESSIONS);
  try {
    storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Handle storage quota limits by dropping oldest entries first
    for (let keep = trimmed.length - 1; keep >= 1; keep--) {
      try {
        storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(trimmed.slice(0, keep)));
        return;
      } catch {
        // Continue shrinking
      }
    }
  }
}

export function loadSavedSessions(storage: StorageLike | null = getDefaultStorage()): SavedAnalysisSession[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidSession).slice(0, MAX_SAVED_SESSIONS);
  } catch {
    return [];
  }
}

function makeSessionSignature(sourceLabel: string, cvText: string, jobText: string): string {
  return `${sourceLabel.trim().toLowerCase()}::${cvText.trim()}::${jobText.trim()}`;
}

export function saveAnalysisSession(
  input: SaveSessionInput,
  storage: StorageLike | null = getDefaultStorage(),
): { sessions: SavedAnalysisSession[]; saved: SavedAnalysisSession } {
  const now = input.now ?? new Date();
  const normalizedCvText = input.cvText.trim()
    ? input.cvText
    : Array.isArray(input.result.lines)
      ? input.result.lines.join('\n')
      : '';
  const sourceLabel = deriveSessionTitle(input.sourceFileName, normalizedCvText, input.result);
  const jobPreview = deriveJobPreview(input.jobText, input.jobUrl);
  const nextSig = makeSessionSignature(sourceLabel, normalizedCvText, input.jobText);

  const existing = loadSavedSessions(storage);
  const matchingIndex = existing.findIndex(
    (s) => makeSessionSignature(s.sourceLabel, s.cvText, s.jobText) === nextSig,
  );

  const id =
    matchingIndex >= 0
      ? existing[matchingIndex].id
      : `sess_${now.getTime().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const saved: SavedAnalysisSession = {
    id,
    savedAt: now.toISOString(),
    sourceLabel,
    fileExt: input.fileExt || 'md',
    cvText: normalizedCvText,
    jobInputMode: input.jobInputMode,
    jobText: input.jobText,
    jobUrl: input.jobUrl,
    jobPreview,
    score: input.result.score,
    jobMatchPercent: input.result.job ? input.result.job.percent : null,
    result: input.result,
  };

  const withoutDuplicate = existing.filter((s) => s.id !== id);
  const nextSessions = [saved, ...withoutDuplicate].slice(0, MAX_SAVED_SESSIONS);
  persistSessions(nextSessions, storage);
  return { sessions: nextSessions, saved };
}

export function deleteSavedSession(
  sessionId: string,
  storage: StorageLike | null = getDefaultStorage(),
): SavedAnalysisSession[] {
  const existing = loadSavedSessions(storage);
  const nextSessions = existing.filter((s) => s.id !== sessionId);
  if (nextSessions.length === 0) {
    clearSavedSessions(storage);
    return [];
  }
  persistSessions(nextSessions, storage);
  return nextSessions;
}

export function clearSavedSessions(storage: StorageLike | null = getDefaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

const TURKISH_SHORT_MONTHS = [
  'Oca',
  'Şub',
  'Mar',
  'Nis',
  'May',
  'Haz',
  'Tem',
  'Ağu',
  'Eyl',
  'Eki',
  'Kas',
  'Ara',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatSessionDate(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const timePart = `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (isSameDay) {
    return `Bugün ${timePart}`;
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) {
    return `Dün ${timePart}`;
  }

  const monthName = TURKISH_SHORT_MONTHS[date.getMonth()] ?? '';
  return `${date.getDate()} ${monthName} ${timePart}`;
}
