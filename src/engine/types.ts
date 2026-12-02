export type SectionKind =
  | 'ozet'
  | 'deneyim'
  | 'egitim'
  | 'yetenek'
  | 'sertifika'
  | 'proje'
  | 'dil'
  | 'referans'
  | 'diger';

export type CategoryKey = 'okunabilirlik' | 'yapi' | 'icerik';

export type Severity = 'critical' | 'minor';

export interface SectionInfo {
  kind: SectionKind;
  title: string;
  start: number;
  end: number;
}

export interface ExperienceItem {
  title: string;
  date: string;
  line: number;
  titleLine: number | null;
}

export interface ParsedFields {
  name: string | null;
  email: string | null;
  phone: string | null;
  links: string[];
  sections: SectionInfo[];
  experiences: ExperienceItem[];
}

export interface Finding {
  id: string;
  category: CategoryKey;
  severity: Severity;
  message: string;
  fix: string;
  points: number;
  lines: number[];
}

export interface CategoryScore {
  key: CategoryKey;
  label: string;
  weight: number;
  score: number;
}

export interface JobMatchResult {
  percent: number;
  found: string[];
  missing: string[];
  echoes: string[];
}

export interface PrivacyFinding {
  key: string;
  label: string;
  advice: string;
  lines: number[];
  sample: string;
}

export type PdfTextItemTuple = [
  page: number,
  x: number,
  y: number,
  width: number,
  pageWidth: number,
  text: string,
];

export interface ExtraWarning {
  critical: boolean;
  message: string;
}

export interface DocxHeaderInfo {
  headerFooterText: string;
}

export interface AnalysisResult {
  score: number;
  uncapped: number;
  capped: boolean;
  categories: CategoryScore[];
  findings: Finding[];
  job: JobMatchResult | null;
  privacy: PrivacyFinding[];
  pages: number | null;
  lines: string[];
  fields: ParsedFields;
  wordCount: number;
}

export const KIND_LABELS: Record<SectionKind, string> = {
  ozet: 'Özet',
  deneyim: 'Deneyim',
  egitim: 'Eğitim',
  yetenek: 'Yetenekler',
  sertifika: 'Sertifikalar',
  proje: 'Projeler',
  dil: 'Diller',
  referans: 'Referanslar',
  diger: 'Diğer',
};
