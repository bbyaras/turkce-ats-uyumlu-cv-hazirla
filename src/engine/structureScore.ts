import type { AnalysisResult, SectionInfo } from './types';

export type StructureBand = 'strong' | 'moderate' | 'weak';

export interface StandardSectionStatus {
  kind: 'deneyim' | 'egitim' | 'yetenek' | 'ozet' | 'ek';
  label: string;
  required: boolean;
  found: boolean;
  detectedTitle: string | null;
  line: number | null;
}

export interface StructureEvaluation {
  score: number;
  band: StructureBand;
  bandLabel: string;
  summary: string;
  detectedHeadingCount: number;
  coreFoundCount: number;
  coreTotalCount: number;
  sections: StandardSectionStatus[];
  headingIssues: string[];
}

const HEADING_CLARITY_PATTERNS: Array<{ match: (msg: string) => boolean; label: string; penalty: number }> = [
  {
    match: (m) => m.includes('harfler ayrı ayrı okunuyor'),
    label: 'Başlıklarda açılmış harf aralığı tespit edildi',
    penalty: 4,
  },
  {
    match: (m) => m.includes('yalnız kalmış'),
    label: 'Sayfa sonunda tek kalan başlık var',
    penalty: 3,
  },
  {
    match: (m) => m.includes('Sütunlu düzen'),
    label: 'Sütunlu düzen bölüm sırasını bozabilir',
    penalty: 5,
  },
  {
    match: (m) => m.toLowerCase().includes('tablo var'),
    label: 'Tablo yapısı bölüm ayrıştırmayı zorlaştırabilir',
    penalty: 4,
  },
  {
    match: (m) => m.includes('Süslü simgeler'),
    label: 'Özel madde simgeleri yerine sade tire (-) önerilir',
    penalty: 2,
  },
  {
    match: (m) => m.includes('tarih aralığı okunamadı'),
    label: 'Deneyim bölümünde tarih aralıkları net ayrıştırılamadı',
    penalty: 3,
  },
];

function findFirstSection(
  sections: SectionInfo[],
  kinds: SectionInfo['kind'][],
): SectionInfo | undefined {
  return sections.find((s) => kinds.includes(s.kind));
}

export function evaluateCvStructure(result: AnalysisResult): StructureEvaluation {
  const detected = result.fields.sections;
  const deneyim = findFirstSection(detected, ['deneyim']);
  const egitim = findFirstSection(detected, ['egitim']);
  const yetenek = findFirstSection(detected, ['yetenek']);
  const ozet = findFirstSection(detected, ['ozet']);
  const extra = findFirstSection(detected, ['proje', 'sertifika', 'dil']);

  const sections: StandardSectionStatus[] = [
    {
      kind: 'deneyim',
      label: 'İş Deneyimi',
      required: true,
      found: Boolean(deneyim),
      detectedTitle: deneyim?.title ?? null,
      line: deneyim?.start ?? null,
    },
    {
      kind: 'egitim',
      label: 'Eğitim',
      required: true,
      found: Boolean(egitim),
      detectedTitle: egitim?.title ?? null,
      line: egitim?.start ?? null,
    },
    {
      kind: 'yetenek',
      label: 'Yetenekler',
      required: true,
      found: Boolean(yetenek),
      detectedTitle: yetenek?.title ?? null,
      line: yetenek?.start ?? null,
    },
    {
      kind: 'ozet',
      label: 'Özet / Profil',
      required: false,
      found: Boolean(ozet),
      detectedTitle: ozet?.title ?? null,
      line: ozet?.start ?? null,
    },
    {
      kind: 'ek',
      label: 'Ek Bölümler (Proje · Sertifika · Dil)',
      required: false,
      found: Boolean(extra),
      detectedTitle: extra?.title ?? null,
      line: extra?.start ?? null,
    },
  ];

  const coreFoundCount = [deneyim, egitim, yetenek].filter(Boolean).length;
  const coreTotalCount = 3;

  const headingIssues: string[] = [];
  let clarityPenalty = 0;
  for (const rule of HEADING_CLARITY_PATTERNS) {
    if (result.findings.some((f) => rule.match(f.message))) {
      headingIssues.push(rule.label);
      clarityPenalty += rule.penalty;
    }
  }

  let score = 0;
  if (result.wordCount >= 20 && detected.length > 0) {
    const corePoints =
      (deneyim ? 30 : 0) + (egitim ? 25 : 0) + (yetenek ? 20 : 0);
    const recommendedPoints = (ozet ? 10 : 0) + (extra ? 5 : 0);
    const clarityPoints = Math.max(0, 10 - clarityPenalty);
    score = Math.min(100, corePoints + recommendedPoints + clarityPoints);
  }

  const band: StructureBand =
    score >= 80 ? 'strong' : score >= 50 ? 'moderate' : 'weak';

  const bandLabel =
    band === 'strong'
      ? 'Güçlü Yapı'
      : band === 'moderate'
        ? 'Geliştirilebilir'
        : 'Zayıf Yapı';

  let summary: string;
  if (detected.length === 0) {
    summary =
      'Standart bölüm başlığı algılanamadı. ATS yazılımlarının CV’ni doğru sınıflandırması için "İş Deneyimi", "Eğitim" ve "Yetenekler" başlıklarını net şekilde kullan.';
  } else if (coreFoundCount === coreTotalCount && headingIssues.length === 0) {
    summary =
      'Temel ATS bölümleri ve başlık hiyerarşisi net şekilde ayrıştırıldı; yazılım CV’nin ana iskeletini sorunsuz okuyabiliyor.';
  } else if (coreFoundCount < coreTotalCount) {
    const missingCore = sections
      .filter((s) => s.required && !s.found)
      .map((s) => s.label)
      .join(', ');
    summary = `Eksik temel bölüm: ${missingCore}. Standart başlıkları tek satırda ve düz metin olarak ekle.`;
  } else {
    summary =
      'Temel bölümler mevcut ancak başlık veya yerleşim netliğini artırmak için aşağıdaki uyarılara göz at.';
  }

  return {
    score,
    band,
    bandLabel,
    summary,
    detectedHeadingCount: detected.length,
    coreFoundCount,
    coreTotalCount,
    sections,
    headingIssues,
  };
}
