import type { AnalysisResult, CategoryKey, Finding } from './types';
import { evaluateCvStructure, type StructureEvaluation } from './structureScore';

export type CompareWinner = 'A' | 'B' | 'tie';

export interface CompareMetricRow {
  id: string;
  label: string;
  valueA: string;
  valueB: string;
  numericA: number | null;
  numericB: number | null;
  deltaLabel: string;
  winner: CompareWinner;
  /** True when delta is purely informational (e.g. word count) */
  neutral?: boolean;
}

export interface SectionCompareRow {
  kind: 'deneyim' | 'egitim' | 'yetenek' | 'ozet' | 'ek';
  label: string;
  required: boolean;
  foundA: boolean;
  foundB: boolean;
  titleA: string | null;
  titleB: string | null;
}

export interface FindingsDiff {
  resolvedInB: Finding[];
  introducedInB: Finding[];
  shared: Finding[];
}

export interface JobKeywordsDiff {
  percentA: number | null;
  percentB: number | null;
  gainedInB: string[];
  lostInB: string[];
  missingInBoth: string[];
}

export interface CvComparisonSummary {
  labelA: string;
  labelB: string;
  resultA: AnalysisResult;
  resultB: AnalysisResult;
  structureA: StructureEvaluation;
  structureB: StructureEvaluation;
  overallWinner: CompareWinner;
  scoreDelta: number;
  verdictHeadline: string;
  verdictDetail: string;
  metrics: CompareMetricRow[];
  sections: SectionCompareRow[];
  findingsDiff: FindingsDiff;
  jobDiff: JobKeywordsDiff | null;
}

export const SAMPLE_COMPARE_OLD_CV_TR = `# ÖZGEÇMİŞ
Ad Soyad
Doğum Tarihi: 14.05.1995 | Medeni Hal: Bekar
İstanbul, Türkiye | ad.soyad@eposta.com

## Kariyer Yolculuğum

**Yazılım Geliştirici** — Örnek Teknoloji A.Ş.
03/2022 – Günümüz
- Backend servislerinden sorumluydum ve dinamik bir ortamda takım oyuncusu olarak görev aldım.
- Veritabanı sorgularının iyileştirilmesine yardımcı oldum ve sonuç odaklı yaklaşımla destek verdim.
- Yeni gelen ekip arkadaşlarına kod inceleme süreçlerinde yardımcı oldum.

**Junior Yazılım Geliştirici** — Başka Yazılım Ltd.
07/2020 – 02/2022
- İç yönetim panellerinin geliştirilmesinde görevliydim ve müşteri taleplerine destek verdim.
- Veri taşıma işlerinden sorumluydum.

## Eğitim

**Bilgisayar Mühendisliği (Lisans)** — Örnek Üniversitesi, 2016 – 2020

## Becerilerim
Python, SQL, Git
`;

function categoryScore(result: AnalysisResult, key: CategoryKey): number {
  return result.categories.find((c) => c.key === key)?.score ?? 0;
}

function criticalCount(result: AnalysisResult): number {
  return result.findings.filter((f) => f.severity === 'critical').length;
}

function minorCount(result: AnalysisResult): number {
  return result.findings.filter((f) => f.severity === 'minor').length;
}

function compareHigherBetter(a: number, b: number, unit: string): {
  deltaLabel: string;
  winner: CompareWinner;
} {
  const diff = b - a;
  if (diff === 0) return { deltaLabel: 'Eşit', winner: 'tie' };
  const sign = diff > 0 ? '+' : '−';
  return {
    deltaLabel: `${sign}${Math.abs(diff)}${unit}`,
    winner: diff > 0 ? 'B' : 'A',
  };
}

function compareLowerBetter(a: number, b: number, unit: string): {
  deltaLabel: string;
  winner: CompareWinner;
} {
  const diff = b - a;
  if (diff === 0) return { deltaLabel: 'Eşit', winner: 'tie' };
  const sign = diff > 0 ? '+' : '−';
  return {
    deltaLabel: `${sign}${Math.abs(diff)}${unit}`,
    winner: diff < 0 ? 'B' : 'A',
  };
}

function findingSignature(f: Finding): string {
  // Normalize digit counts out of dynamic finding messages so similar findings pair cleanly
  const normalizedMsg = f.message
    .toLowerCase()
    .replace(/\d+/g, '#')
    .replace(/\s+/g, ' ')
    .trim();
  return `${f.category}|${f.severity}|${normalizedMsg}`;
}

export function compareCvAnalyses(
  resultA: AnalysisResult,
  resultB: AnalysisResult,
  labelA = 'CV A',
  labelB = 'CV B',
): CvComparisonSummary {
  const structureA = evaluateCvStructure(resultA);
  const structureB = evaluateCvStructure(resultB);

  const critA = criticalCount(resultA);
  const critB = criticalCount(resultB);
  const minorA = minorCount(resultA);
  const minorB = minorCount(resultB);
  const scoreDelta = resultB.score - resultA.score;

  // Determine overall winner with clear, deterministic tie-breakers
  let overallWinner: CompareWinner = 'tie';
  if (resultB.score !== resultA.score) {
    overallWinner = resultB.score > resultA.score ? 'B' : 'A';
  } else if (critB !== critA) {
    overallWinner = critB < critA ? 'B' : 'A';
  } else if (structureB.score !== structureA.score) {
    overallWinner = structureB.score > structureA.score ? 'B' : 'A';
  } else if (resultA.job && resultB.job && resultB.job.percent !== resultA.job.percent) {
    overallWinner = resultB.job.percent > resultA.job.percent ? 'B' : 'A';
  }

  const readA = categoryScore(resultA, 'okunabilirlik');
  const readB = categoryScore(resultB, 'okunabilirlik');
  const structCatA = categoryScore(resultA, 'yapi');
  const structCatB = categoryScore(resultB, 'yapi');
  const contentA = categoryScore(resultA, 'icerik');
  const contentB = categoryScore(resultB, 'icerik');

  const overallCmp = compareHigherBetter(resultA.score, resultB.score, ' puan');
  const readCmp = compareHigherBetter(readA, readB, ' puan');
  const structCatCmp = compareHigherBetter(structCatA, structCatB, ' puan');
  const contentCmp = compareHigherBetter(contentA, contentB, ' puan');
  const headingCmp = compareHigherBetter(structureA.score, structureB.score, ' puan');
  const critCmp = compareLowerBetter(critA, critB, ' kritik');
  const minorCmp = compareLowerBetter(minorA, minorB, ' bulgu');
  const privacyCmp = compareLowerBetter(resultA.privacy.length, resultB.privacy.length, ' uyarı');

  const metrics: CompareMetricRow[] = [
    {
      id: 'overall-score',
      label: 'Genel ATS Hazırlık Puanı',
      valueA: `${resultA.score} / 100${resultA.capped ? ' (sınırlı)' : ''}`,
      valueB: `${resultB.score} / 100${resultB.capped ? ' (sınırlı)' : ''}`,
      numericA: resultA.score,
      numericB: resultB.score,
      ...overallCmp,
    },
    {
      id: 'readability',
      label: 'Okunabilirlik (%40)',
      valueA: `${readA} / 100`,
      valueB: `${readB} / 100`,
      numericA: readA,
      numericB: readB,
      ...readCmp,
    },
    {
      id: 'structure-category',
      label: 'Yapı (%30)',
      valueA: `${structCatA} / 100`,
      valueB: `${structCatB} / 100`,
      numericA: structCatA,
      numericB: structCatB,
      ...structCatCmp,
    },
    {
      id: 'content-power',
      label: 'İçerik Gücü (%30)',
      valueA: `${contentA} / 100`,
      valueB: `${contentB} / 100`,
      numericA: contentA,
      numericB: contentB,
      ...contentCmp,
    },
    {
      id: 'heading-structure',
      label: 'Bölüm ve Başlık Yapısı',
      valueA: `${structureA.score} / 100 (${structureA.coreFoundCount}/${structureA.coreTotalCount} temel)`,
      valueB: `${structureB.score} / 100 (${structureB.coreFoundCount}/${structureB.coreTotalCount} temel)`,
      numericA: structureA.score,
      numericB: structureB.score,
      ...headingCmp,
    },
    {
      id: 'critical-findings',
      label: 'Kritik Sorunlar',
      valueA: `${critA}`,
      valueB: `${critB}`,
      numericA: critA,
      numericB: critB,
      ...critCmp,
    },
    {
      id: 'minor-findings',
      label: 'Küçük Bulgular',
      valueA: `${minorA}`,
      valueB: `${minorB}`,
      numericA: minorA,
      numericB: minorB,
      ...minorCmp,
    },
  ];

  let jobDiff: JobKeywordsDiff | null = null;
  if (resultA.job || resultB.job) {
    const pctA = resultA.job?.percent ?? 0;
    const pctB = resultB.job?.percent ?? 0;
    const jobCmp = compareHigherBetter(pctA, pctB, ' puan');
    metrics.push({
      id: 'job-match',
      label: 'İlan Anahtar Kelime Eşleşmesi',
      valueA: resultA.job
        ? `%${resultA.job.percent} (${resultA.job.found.length}/${resultA.job.found.length + resultA.job.missing.length})`
        : 'Hesaplanamadı',
      valueB: resultB.job
        ? `%${resultB.job.percent} (${resultB.job.found.length}/${resultB.job.found.length + resultB.job.missing.length})`
        : 'Hesaplanamadı',
      numericA: resultA.job ? resultA.job.percent : null,
      numericB: resultB.job ? resultB.job.percent : null,
      deltaLabel:
        resultA.job && resultB.job
          ? pctB === pctA
            ? 'Eşit'
            : `${pctB > pctA ? '+' : '−'}%${Math.abs(pctB - pctA)}`
          : '—',
      winner: resultA.job && resultB.job ? jobCmp.winner : 'tie',
    });

    const foundA = new Set(resultA.job?.found ?? []);
    const foundB = new Set(resultB.job?.found ?? []);
    const missingA = new Set(resultA.job?.missing ?? []);
    const missingB = new Set(resultB.job?.missing ?? []);

    jobDiff = {
      percentA: resultA.job?.percent ?? null,
      percentB: resultB.job?.percent ?? null,
      gainedInB: Array.from(foundB).filter((w) => !foundA.has(w)),
      lostInB: Array.from(foundA).filter((w) => !foundB.has(w)),
      missingInBoth: Array.from(missingA).filter((w) => missingB.has(w)),
    };
  }

  metrics.push(
    {
      id: 'privacy-warnings',
      label: 'Gizlilik Uyarıları',
      valueA: `${resultA.privacy.length}`,
      valueB: `${resultB.privacy.length}`,
      numericA: resultA.privacy.length,
      numericB: resultB.privacy.length,
      ...privacyCmp,
    },
    {
      id: 'word-count',
      label: 'Kelime / Sayfa',
      valueA: `${resultA.wordCount} kelime${resultA.pages !== null ? ` · ${resultA.pages} s.` : ''}`,
      valueB: `${resultB.wordCount} kelime${resultB.pages !== null ? ` · ${resultB.pages} s.` : ''}`,
      numericA: resultA.wordCount,
      numericB: resultB.wordCount,
      deltaLabel:
        resultB.wordCount === resultA.wordCount
          ? 'Eşit'
          : `${resultB.wordCount > resultA.wordCount ? '+' : '−'}${Math.abs(resultB.wordCount - resultA.wordCount)} kelime`,
      winner: 'tie',
      neutral: true,
    },
  );

  const sections: SectionCompareRow[] = structureA.sections.map((secA, idx) => {
    const secB = structureB.sections[idx];
    return {
      kind: secA.kind,
      label: secA.label,
      required: secA.required,
      foundA: secA.found,
      foundB: secB.found,
      titleA: secA.detectedTitle,
      titleB: secB.detectedTitle,
    };
  });

  // Diff findings between CV A and CV B
  const sigSetA = new Set(resultA.findings.map(findingSignature));
  const sigSetB = new Set(resultB.findings.map(findingSignature));

  const resolvedInB = resultA.findings.filter((f) => !sigSetB.has(findingSignature(f)));
  const introducedInB = resultB.findings.filter((f) => !sigSetA.has(findingSignature(f)));
  const shared = resultB.findings.filter((f) => sigSetA.has(findingSignature(f)));

  // Build crisp Turkish verdict copy
  let verdictHeadline: string;
  let verdictDetail: string;
  if (overallWinner === 'B') {
    const diffText =
      scoreDelta > 0
        ? `+${scoreDelta} puan önde`
        : 'eşit puanda ancak yapı/bulgu dengesinde daha güçlü';
    verdictHeadline = `${labelB} daha yüksek ATS uyumu gösteriyor (${diffText})`;
    const parts: string[] = [];
    if (resolvedInB.length > 0) parts.push(`${resolvedInB.length} bulguyu gideriyor`);
    if (critA > critB) parts.push(`${critA - critB} kritik engeli kaldırıyor`);
    if (jobDiff && jobDiff.percentA !== null && jobDiff.percentB !== null && jobDiff.percentB > jobDiff.percentA) {
      parts.push(`ilan eşleşmesini %${jobDiff.percentB - jobDiff.percentA} artırıyor`);
    }
    verdictDetail =
      parts.length > 0
        ? `${labelB}, ${labelA} sürümüne kıyasla ${parts.join(', ')}.`
        : `${labelB} genel ATS kurallarına daha uyumlu görünüyor.`;
  } else if (overallWinner === 'A') {
    const lead = Math.abs(scoreDelta);
    const diffText =
      lead > 0 ? `+${lead} puan önde` : 'eşit puanda ancak yapı/bulgu dengesinde daha güçlü';
    verdictHeadline = `${labelA} daha yüksek ATS uyumu gösteriyor (${diffText})`;
    const parts: string[] = [];
    if (introducedInB.length > 0) parts.push(`${labelB} içinde ${introducedInB.length} yeni bulgu oluşmuş`);
    if (critB > critA) parts.push(`${critB - critA} ek kritik sorun tespit edilmiş`);
    verdictDetail =
      parts.length > 0
        ? `${labelA} daha temiz okunuyor; ${parts.join(', ')}.`
        : `${labelA} mevcut haliyle ATS uyumluluğunda önde.`;
  } else {
    verdictHeadline = `${labelA} ve ${labelB} aynı ATS uyum düzeyinde`;
    verdictDetail =
      'İki sürüm de aynı genel puanı ve benzer yapı profilini aldı; satır bazlı farkları aşağıdan inceleyebilirsin.';
  }

  return {
    labelA,
    labelB,
    resultA,
    resultB,
    structureA,
    structureB,
    overallWinner,
    scoreDelta,
    verdictHeadline,
    verdictDetail,
    metrics,
    sections,
    findingsDiff: {
      resolvedInB,
      introducedInB,
      shared,
    },
    jobDiff,
  };
}
