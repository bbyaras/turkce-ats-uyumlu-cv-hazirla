import type { AnalysisResult } from './types';

export interface SuggestedKeywordItem {
  term: string;
  targetSection: 'yetenek' | 'deneyim' | 'ozet';
  targetSectionLabel: string;
  priority: 'high' | 'medium';
  reason: string;
}

const SKILLS_HEADING_RE =
  /^\s*#{0,3}\s*(?:yetenekler|teknik yetenekler|beceriler|yetkinlikler|skills|technical skills|core competencies)\s*:?\s*$/i;

const ANY_SECTION_HEADING_RE =
  /^\s*(?:#{1,3}\s+\S|(?:özet|profil|hakkımda|iş deneyimi|deneyim|eğitim|sertifikalar|projeler|diller|referanslar|ek bilgiler|summary|experience|work experience|education|certifications|projects|languages|references)\s*:?\s*$)/i;

const BOLD_CATEGORY_BULLET_RE = /^\s*[-*•]\s*\*\*[^*]+:\*\*/;
const EXTRA_SKILLS_LINE_RE = /^\s*[-*•]\s*\*\*Ek Yetenekler:\*\*/i;

function normalizeTerm(value: string): string {
  return value.trim().toLocaleLowerCase('tr-TR');
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsTerm(cvText: string, term: string): boolean {
  const normalizedCv = cvText.toLocaleLowerCase('tr-TR');
  const normalizedTerm = normalizeTerm(term);
  if (!normalizedTerm) return true;
  const pattern = new RegExp(`(^|[^\\p{L}\\p{N}_+#.])${escapeRegExp(normalizedTerm)}(?=$|[^\\p{L}\\p{N}_+#.])`, 'u');
  return pattern.test(normalizedCv);
}

export function buildSuggestedKeywords(
  result: AnalysisResult,
  maxItems = 12,
): SuggestedKeywordItem[] {
  const missing = result.job?.missing ?? [];
  if (missing.length === 0) return [];

  const hasSkillsSection = result.fields.sections.some((section) => section.kind === 'yetenek');
  const seen = new Set<string>();
  const items: SuggestedKeywordItem[] = [];

  for (const rawTerm of missing) {
    const term = rawTerm.trim();
    if (!term) continue;
    const key = normalizeTerm(term);
    if (seen.has(key)) continue;
    seen.add(key);

    const priority: SuggestedKeywordItem['priority'] = items.length < 4 ? 'high' : 'medium';
    items.push({
      term,
      targetSection: 'yetenek',
      targetSectionLabel: 'Yetenekler',
      priority,
      reason: hasSkillsSection
        ? 'İlanda geçiyor ancak CV metninde yok. Sahip olduğun bir beceriyse Yetenekler bölümüne ve ilgili deneyim maddesine ekle.'
        : 'İlanda geçiyor ancak CV metninde yok. Yeni bir Yetenekler bölümü açarak veya ilgili deneyim maddesinde kullanarak ekle.',
    });

    if (items.length >= maxItems) break;
  }

  return items;
}

export function applyKeywordToCvText(cvText: string, item: SuggestedKeywordItem): string {
  const term = item.term.trim();
  if (!term) return cvText;
  if (containsTerm(cvText, term)) return cvText;

  const lineEnding = cvText.includes('\r\n') ? '\r\n' : '\n';
  const lines = cvText.split(/\r?\n/);

  const headingIndex = lines.findIndex((line) => SKILLS_HEADING_RE.test(line));
  if (headingIndex === -1) {
    const trimmedEnd = cvText.replace(/\s+$/, '');
    if (!trimmedEnd) {
      return `## Yetenekler${lineEnding}- ${term}`;
    }
    return `${trimmedEnd}${lineEnding}${lineEnding}## Yetenekler${lineEnding}- ${term}`;
  }

  let sectionEnd = lines.length;
  for (let i = headingIndex + 1; i < lines.length; i += 1) {
    if (ANY_SECTION_HEADING_RE.test(lines[i])) {
      sectionEnd = i;
      break;
    }
  }

  let lastContentIdx = -1;
  let extraSkillsIdx = -1;
  for (let i = headingIndex + 1; i < sectionEnd; i += 1) {
    if (lines[i].trim().length > 0) {
      lastContentIdx = i;
      if (EXTRA_SKILLS_LINE_RE.test(lines[i])) {
        extraSkillsIdx = i;
      }
    }
  }

  const nextLines = [...lines];

  if (extraSkillsIdx !== -1) {
    nextLines[extraSkillsIdx] = `${nextLines[extraSkillsIdx].replace(/[,\s]+$/, '')}, ${term}`;
    return nextLines.join(lineEnding);
  }

  if (lastContentIdx === -1) {
    nextLines.splice(headingIndex + 1, 0, `- ${term}`);
    return nextLines.join(lineEnding);
  }

  const lastLine = nextLines[lastContentIdx];
  if (BOLD_CATEGORY_BULLET_RE.test(lastLine)) {
    nextLines.splice(lastContentIdx + 1, 0, `- **Ek Yetenekler:** ${term}`);
  } else if (lastLine.includes(',')) {
    nextLines[lastContentIdx] = `${lastLine.replace(/[,\s]+$/, '')}, ${term}`;
  } else if (/^\s*[-*•]\s+/.test(lastLine)) {
    const bulletMatch = lastLine.match(/^(\s*[-*•]\s+)/);
    const prefix = bulletMatch ? bulletMatch[1] : '- ';
    nextLines.splice(lastContentIdx + 1, 0, `${prefix}${term}`);
  } else {
    nextLines[lastContentIdx] = `${lastLine.replace(/[,\s]+$/, '')}, ${term}`;
  }

  return nextLines.join(lineEnding);
}
