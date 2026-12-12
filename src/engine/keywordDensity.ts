import type { AnalysisResult } from './types';

export type KeywordBalanceStatus = 'missing' | 'under' | 'balanced' | 'over';
export type KeywordMetricMode = 'frequency' | 'density';
export type KeywordSortKey = 'priority' | 'job_freq' | 'cv_freq' | 'cv_density' | 'alpha';

export interface KeywordDensityEntry {
  term: string;
  stem: string;
  matched: boolean;
  jobCount: number;
  cvCount: number;
  jobDensityPct: number;
  cvDensityPct: number;
  frequencyDiff: number;
  densityDiffPct: number;
  status: KeywordBalanceStatus;
  cvLines: number[];
}

export interface KeywordDensitySummary {
  entries: KeywordDensityEntry[];
  jobTotalWords: number;
  cvTotalWords: number;
  totalJobKeywordHits: number;
  totalCvKeywordHits: number;
  overallJobKeywordDensityPct: number;
  overallCvKeywordDensityPct: number;
  matchedCount: number;
  missingCount: number;
  underCount: number;
  balancedCount: number;
  overCount: number;
  maxCount: number;
  maxDensityPct: number;
}

const KEEP_SLASH = new Set(['ci/cd', 'tcp/ip', 'pl/sql', 'a/b', 'i/o']);
const TOKEN_RE =
  /[a-zçğıöşü0-9][a-zçğıöşü0-9+#./-]*[a-zçğıöşü0-9+#]|[a-zçğıöşü]/gi;
const ALPHA_ONLY_RE = /^[a-zçğıöşü]+$/i;

// High-density stuffing threshold (% of total CV words for a single keyword stem).
export const OVERUSE_DENSITY_THRESHOLD_PCT = 3.5;

/**
 * Matches tools/ats_check.py lower_tr(): preserves English I/API while converting Turkish İ -> i.
 */
export function lowerTr(text: string): string {
  return text.replace(/İ/g, 'i').toLowerCase();
}

/**
 * Matches tools/ats_check.py fold(): folds dotless ı -> i so uppercase Turkish tokens align.
 */
export function foldTr(text: string): string {
  return text.replace(/ı/g, 'i');
}

/**
 * Matches tools/ats_check.py stem(): reduces purely alphabetic tokens > 5 chars to first 5 chars.
 * Symbolic technical terms like c++, ci/cd, node.js stay intact.
 */
export function stemToken(token: string): string {
  const folded = foldTr(lowerTr(token.trim()));
  if (folded.length > 5 && ALPHA_ONLY_RE.test(folded)) {
    return folded.slice(0, 5);
  }
  return folded;
}

/**
 * Matches tools/ats_check.py tokens(): extracts comparison keys, splitting slash pairs
 * except protected technical compounds (ci/cd, pl/sql, etc.).
 */
export function tokenizeText(text: string): string[] {
  const folded = foldTr(lowerTr(text));
  const out: string[] = [];
  const matches = folded.match(TOKEN_RE);
  if (!matches) return out;

  for (const raw of matches) {
    if (raw.includes('/') && !KEEP_SLASH.has(raw)) {
      for (const part of raw.split('/')) {
        if (part) out.push(part);
      }
    } else if (raw) {
      out.push(raw);
    }
  }
  return out;
}

function roundPct(count: number, total: number): number {
  if (total <= 0 || count <= 0) return 0;
  return Math.round((count / total) * 10000) / 100;
}

export function classifyKeywordBalance(
  cvCount: number,
  jobCount: number,
  cvDensityPct: number,
): KeywordBalanceStatus {
  if (cvCount <= 0) return 'missing';
  const highRepeatCeiling = Math.max(4, jobCount * 2 + 1);
  if (cvDensityPct > OVERUSE_DENSITY_THRESHOLD_PCT || cvCount > highRepeatCeiling) {
    return 'over';
  }
  if (cvCount < jobCount) return 'under';
  return 'balanced';
}

export function buildKeywordDensityReport(
  result: Pick<AnalysisResult, 'job' | 'lines' | 'wordCount'>,
  jobText: string,
): KeywordDensitySummary | null {
  if (!result.job) return null;

  const jobTokens = tokenizeText(jobText);
  const cvTokens = tokenizeText(result.lines.join('\n'));

  const jobTotalWords = jobTokens.length;
  const cvTotalWords = cvTokens.length > 0 ? cvTokens.length : Math.max(0, result.wordCount);

  const jobStemCounts = new Map<string, number>();
  for (const tok of jobTokens) {
    const key = stemToken(tok);
    jobStemCounts.set(key, (jobStemCounts.get(key) ?? 0) + 1);
  }

  const cvStemCounts = new Map<string, number>();
  const cvStemLines = new Map<string, number[]>();

  result.lines.forEach((line, idx) => {
    const lineNum = idx + 1;
    const seenOnLine = new Set<string>();
    for (const tok of tokenizeText(line)) {
      const key = stemToken(tok);
      cvStemCounts.set(key, (cvStemCounts.get(key) ?? 0) + 1);
      if (!seenOnLine.has(key)) {
        seenOnLine.add(key);
        const list = cvStemLines.get(key);
        if (list) {
          list.push(lineNum);
        } else {
          cvStemLines.set(key, [lineNum]);
        }
      }
    }
  });

  const combinedTerms: Array<{ term: string; matched: boolean }> = [
    ...result.job.found.map((term) => ({ term, matched: true })),
    ...result.job.missing.map((term) => ({ term, matched: false })),
  ];

  const seenStems = new Set<string>();
  const entries: KeywordDensityEntry[] = [];

  for (const { term, matched } of combinedTerms) {
    const trimmed = term.trim();
    if (!trimmed) continue;
    const key = stemToken(trimmed);
    if (seenStems.has(key)) continue;
    seenStems.add(key);

    // If jobText was edited slightly or empty, guarantee at least 1 hit for a known job keyword.
    const rawJobCount = jobStemCounts.get(key) ?? 0;
    const jobCount = jobTotalWords > 0 ? Math.max(1, rawJobCount) : 1;

    const rawCvCount = cvStemCounts.get(key) ?? 0;
    const cvCount = matched ? Math.max(1, rawCvCount) : rawCvCount;

    const jobDensityPct = roundPct(jobCount, Math.max(jobTotalWords, combinedTerms.length));
    const cvDensityPct = roundPct(cvCount, cvTotalWords);
    const status = classifyKeywordBalance(cvCount, jobCount, cvDensityPct);

    entries.push({
      term: trimmed,
      stem: key,
      matched: cvCount > 0,
      jobCount,
      cvCount,
      jobDensityPct,
      cvDensityPct,
      frequencyDiff: cvCount - jobCount,
      densityDiffPct: Math.round((cvDensityPct - jobDensityPct) * 100) / 100,
      status,
      cvLines: cvStemLines.get(key) ?? [],
    });
  }

  if (entries.length === 0) return null;

  const totalJobKeywordHits = entries.reduce((sum, e) => sum + e.jobCount, 0);
  const totalCvKeywordHits = entries.reduce((sum, e) => sum + e.cvCount, 0);

  const matchedCount = entries.filter((e) => e.matched).length;
  const missingCount = entries.filter((e) => e.status === 'missing').length;
  const underCount = entries.filter((e) => e.status === 'under').length;
  const balancedCount = entries.filter((e) => e.status === 'balanced').length;
  const overCount = entries.filter((e) => e.status === 'over').length;

  const maxCount = Math.max(1, ...entries.map((e) => Math.max(e.jobCount, e.cvCount)));
  const maxDensityPct = Math.max(
    1,
    ...entries.map((e) => Math.max(e.jobDensityPct, e.cvDensityPct)),
  );

  return {
    entries,
    jobTotalWords,
    cvTotalWords,
    totalJobKeywordHits,
    totalCvKeywordHits,
    overallJobKeywordDensityPct: roundPct(
      totalJobKeywordHits,
      Math.max(jobTotalWords, totalJobKeywordHits),
    ),
    overallCvKeywordDensityPct: roundPct(totalCvKeywordHits, cvTotalWords),
    matchedCount,
    missingCount,
    underCount,
    balancedCount,
    overCount,
    maxCount,
    maxDensityPct,
  };
}

const STATUS_PRIORITY_ORDER: Record<KeywordBalanceStatus, number> = {
  missing: 0,
  under: 1,
  over: 2,
  balanced: 3,
};

export function filterAndSortKeywordEntries(
  entries: KeywordDensityEntry[],
  options: {
    statusFilter: 'all' | KeywordBalanceStatus;
    sortBy: KeywordSortKey;
    query: string;
  },
): KeywordDensityEntry[] {
  const q = foldTr(lowerTr(options.query.trim()));

  const filtered = entries.filter((entry) => {
    if (options.statusFilter !== 'all' && entry.status !== options.statusFilter) {
      return false;
    }
    if (q) {
      const normalizedTerm = foldTr(lowerTr(entry.term));
      if (!normalizedTerm.includes(q) && !entry.stem.includes(q)) {
        return false;
      }
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (options.sortBy) {
      case 'job_freq':
        return (
          b.jobCount - a.jobCount ||
          b.cvCount - a.cvCount ||
          a.term.localeCompare(b.term, 'tr')
        );
      case 'cv_freq':
        return (
          b.cvCount - a.cvCount ||
          b.jobCount - a.jobCount ||
          a.term.localeCompare(b.term, 'tr')
        );
      case 'cv_density':
        return (
          b.cvDensityPct - a.cvDensityPct ||
          b.jobDensityPct - a.jobDensityPct ||
          a.term.localeCompare(b.term, 'tr')
        );
      case 'alpha':
        return a.term.localeCompare(b.term, 'tr');
      case 'priority':
      default:
        return (
          STATUS_PRIORITY_ORDER[a.status] - STATUS_PRIORITY_ORDER[b.status] ||
          b.jobCount - a.jobCount ||
          a.frequencyDiff - b.frequencyDiff ||
          a.term.localeCompare(b.term, 'tr')
        );
    }
  });
}

export function formatDensityTr(pct: number): string {
  return `%${pct.toFixed(2).replace('.', ',')}`;
}
