import type { AnalysisResult } from './types';

// tools/analyze.py içindeki norm() ile aynı: İ→i, küçük harf, ı→i.
function norm(text: string): string {
  return text.replace(/İ/g, 'i').toLowerCase().replace(/ı/g, 'i');
}

export type SuggestionCategory = 'missing_job' | 'replace' | 'heading';

export interface SuggestedKeywordItem {
  id: string;
  category: SuggestionCategory;
  term: string;
  replacements: string[];
  reason: string;
  lines: number[];
  canInsert: boolean;
}

export interface SuggestedKeywordsReport {
  items: SuggestedKeywordItem[];
  missingJobCount: number;
  replaceCount: number;
  headingCount: number;
}

const CLICHE_ALTERNATIVES_RAW: Record<string, string[]> = {
  'takim oyuncusu': ['çapraz ekip iş birliği', 'kod inceleme süreci', 'ortak teslimat'],
  'takim calismasina yatkin': ['ekip koordinasyonu', 'ortak sprint teslimatı', 'paydaş iletişimi'],
  dinamik: ['hızlı ölçekledim', 'esnek mimari kurdum', 'kısa sürede uyarladım'],
  'sonuc odakli': ['ölçülebilir KPI artışı', 'dönüşüm oranını artırdım', 'maliyeti azalttım'],
  'cozum odakli': ['kök neden analizi yaptım', 'hata oranını düşürdüm', 'süreci iyileştirdim'],
  'detay odakli': ['test kapsamını artırdım', 'kalite kontrol standardı', 'hata yakalama süreci'],
  'kendini gelistirmeye acik': ['yeni teknoloji geçişi', 'sertifika tamamladım', 'teknik dokümantasyon'],
  'team player': ['cross-functional collaboration', 'peer code reviews', 'joint delivery'],
  'hard-working': ['delivered ahead of schedule', 'high-throughput execution'],
  hardworking: ['delivered ahead of schedule', 'consistent SLA achievement'],
  'results-driven': ['measurable revenue lift', 'KPI optimization', 'cost reduction'],
  'detail-oriented': ['automated QA coverage', 'zero-defect release', 'audit compliance'],
  'self-motivated': ['independently architected', 'proactively launched'],
  'go-getter': ['owned end-to-end delivery', 'spearheaded initiative'],
};

// Anahtarlar norm() sonrası ç/ö/ş içerebildiği için aynı biçime çevrilir.
const CLICHE_ALTERNATIVES: Record<string, string[]> = Object.fromEntries(
  Object.entries(CLICHE_ALTERNATIVES_RAW).map(([k, v]) => [norm(k), v]),
);

const WEAK_PHRASE_PATTERNS: Array<{ pattern: string; label: string; alternatives: string[] }> = [
  {
    pattern: 'sorumlu',
    label: '...den sorumluydum',
    alternatives: ['geliştirdim', 'yönettim', 'optimize ettim', 'liderlik ettim'],
  },
  {
    pattern: 'gorevliydim',
    label: 'görevliydim',
    alternatives: ['tasarladım', 'uyguladım', 'kurdum', 'yürüttüm'],
  },
  {
    pattern: 'yardimci oldum',
    label: 'yardımcı oldum',
    alternatives: ['katkı sağladım', 'hızlandırdım', 'destekleyerek iyileştirdim'],
  },
  {
    pattern: 'yardim ettim',
    label: 'yardım ettim',
    alternatives: ['çözdüm', 'iyileştirdim', 'otomatikleştirdim'],
  },
  {
    pattern: 'destek verdim',
    label: 'destek verdim',
    alternatives: ['süreci hızlandırdım', 'çözüm geliştirdim', 'operasyonu iyileştirdim'],
  },
  {
    pattern: 'responsible for',
    label: 'responsible for',
    alternatives: ['architected', 'delivered', 'led', 'optimized'],
  },
  {
    pattern: 'helped',
    label: 'helped',
    alternatives: ['accelerated', 'streamlined', 'implemented'],
  },
  {
    pattern: 'worked on',
    label: 'worked on',
    alternatives: ['built', 'engineered', 'launched'],
  },
];

const CORE_HEADINGS: Array<{ kind: 'ozet' | 'deneyim' | 'egitim' | 'yetenek'; title: string; reason: string }> = [
  {
    kind: 'ozet',
    title: 'Özet',
    reason: 'Hedef rolünü ve temel uzmanlığını 2-3 cümlede netleştiren standart giriş başlığı.',
  },
  {
    kind: 'deneyim',
    title: 'İş Deneyimi',
    reason: 'ATS ayrıştırıcısının çalışma geçmişini doğru eşleştirmesi için zorunlu standart başlık.',
  },
  {
    kind: 'egitim',
    title: 'Eğitim',
    reason: 'Akademik geçmişin doğru bölüme düşmesi için standart başlık.',
  },
  {
    kind: 'yetenek',
    title: 'Yetenekler',
    reason: 'Teknik araç ve beceri anahtar kelimelerinin taranması için standart başlık.',
  },
];

export function buildSuggestedKeywords(result: AnalysisResult): SuggestedKeywordsReport {
  const items: SuggestedKeywordItem[] = [];
  let seq = 0;

  // 1. Missing keywords from optional job posting
  if (result.job && result.job.missing.length > 0) {
    for (const term of result.job.missing) {
      items.push({
        id: `sug-${++seq}`,
        category: 'missing_job',
        term,
        replacements: [],
        reason: "İlanda geçiyor ancak CV metninde bulunamadı. Gerçekten sahipsen ilgili deneyime veya Yetenekler bölümüne ekle.",
        lines: [],
        canInsert: true,
      });
    }
  }

  // 2. Cliches & weak phrases needing stronger replacement wording
  const seenReplaceKeys = new Set<string>();

  for (const finding of result.findings) {
    if (finding.message.startsWith('Klişe ifadeler:')) {
      const rawList = finding.message
        .replace(/^Klişe ifadeler:\s*/, '')
        .replace(/\.$/, '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      for (const cliche of rawList) {
        const key = `cliche:${norm(cliche)}`;
        if (seenReplaceKeys.has(key)) continue;
        seenReplaceKeys.add(key);
        items.push({
          id: `sug-${++seq}`,
          category: 'replace',
          term: cliche,
          replacements: CLICHE_ALTERNATIVES[norm(cliche)] ?? [
            'ölçülebilir başarı örneği',
            'somut proje çıktısı',
          ],
          reason: 'Klişe ifade yerine bu özelliği kanıtlayan somut bir eylem veya sonuç yaz.',
          lines: finding.lines,
          canInsert: false,
        });
      }
    }

    if (finding.message.includes('görev anlatıyor')) {
      const matchedWeak = new Map<string, { label: string; alternatives: string[]; lines: number[] }>();
      for (const lineNum of finding.lines) {
        const lineText = norm(result.lines[lineNum - 1] ?? '');
        for (const wp of WEAK_PHRASE_PATTERNS) {
          if (lineText.includes(norm(wp.pattern))) {
            const existing = matchedWeak.get(wp.pattern);
            if (existing) {
              if (!existing.lines.includes(lineNum)) existing.lines.push(lineNum);
            } else {
              matchedWeak.set(wp.pattern, {
                label: wp.label,
                alternatives: wp.alternatives,
                lines: [lineNum],
              });
            }
          }
        }
      }

      if (matchedWeak.size === 0) {
        items.push({
          id: `sug-${++seq}`,
          category: 'replace',
          term: 'Görev odaklı ifade',
          replacements: ['geliştirdim', 'optimize ettim', 'liderlik ettim', 'azalttım'],
          reason: 'Sadece görev tanımı yerine güçlü eylem fiili ve ölçülebilir sonuç kullan.',
          lines: finding.lines,
          canInsert: false,
        });
      } else {
        for (const [k, entry] of matchedWeak.entries()) {
          const key = `weak:${k}`;
          if (seenReplaceKeys.has(key)) continue;
          seenReplaceKeys.add(key);
          items.push({
            id: `sug-${++seq}`,
            category: 'replace',
            term: entry.label,
            replacements: entry.alternatives,
            reason: 'Pasif görev ifadesini güçlü bir eylem fiili ve somut metrikle değiştir.',
            lines: entry.lines,
            canInsert: false,
          });
        }
      }
    }
  }

  // 3. Echo phrases copied verbatim from the job posting
  if (result.job && result.job.echoes.length > 0) {
    for (const echo of result.job.echoes) {
      items.push({
        id: `sug-${++seq}`,
        category: 'replace',
        term: `“${echo}”`,
        replacements: ['kendi deneyim cümlenle yeniden yaz'],
        reason: 'İlandan birebir kopyalanmış görünüyor; araç adlarını koruyup cümleyi özgünleştir.',
        lines: [],
        canInsert: false,
      });
    }
  }

  // 4. Missing standard ATS section headings
  const existingKinds = new Set(result.fields.sections.map((s) => s.kind));
  for (const h of CORE_HEADINGS) {
    if (!existingKinds.has(h.kind)) {
      items.push({
        id: `sug-${++seq}`,
        category: 'heading',
        term: h.title,
        replacements: [`## ${h.title}`],
        reason: h.reason,
        lines: [],
        canInsert: true,
      });
    }
  }

  const missingJobCount = items.filter((i) => i.category === 'missing_job').length;
  const replaceCount = items.filter((i) => i.category === 'replace').length;
  const headingCount = items.filter((i) => i.category === 'heading').length;

  return {
    items,
    missingJobCount,
    replaceCount,
    headingCount,
  };
}

export function applyKeywordToCvText(
  cvText: string,
  item: Pick<SuggestedKeywordItem, 'category' | 'term'>,
): string {
  const trimmed = cvText.replace(/\r\n/g, '\n').trimEnd();
  if (!trimmed) return cvText;

  if (item.category === 'heading') {
    const templateBody =
      item.term === 'Özet'
        ? 'Hedef rolüne uygun temel uzmanlık alanlarını 2-3 cümleyle özetle.'
        : item.term === 'İş Deneyimi'
          ? '**Pozisyon Adı** — Şirket Adı, Şehir\n01/2023 - Günümüz\n- Somut sonuç içeren deneyim maddesi ekle.'
          : item.term === 'Eğitim'
            ? '**Bölüm Adı, Lisans** — Üniversite Adı, Şehir\n09/2018 - 06/2022'
            : '- **Araçlar ve Beceriler:** ';
    return `${trimmed}\n\n## ${item.term}\n\n${templateBody}\n`;
  }

  // For missing_job keywords, append cleanly inside an existing Yetenekler / Skills section if found
  const lines = trimmed.split('\n');
  const skillsHeadingIdx = lines.findIndex((line) => {
    const clean = norm(line.replace(/^\s*#{1,6}\s+/, '').replace(/\*\*/g, '').trim());
    return (
      clean.length > 0 &&
      clean.split(/\s+/).length <= 4 &&
      (clean.includes('yetenek') || clean.includes('beceri') || clean.includes('skills'))
    );
  });

  if (skillsHeadingIdx !== -1) {
    // Find the last non-empty line inside the skills section before the next heading
    let insertAt = skillsHeadingIdx;
    for (let i = skillsHeadingIdx + 1; i < lines.length; i++) {
      if (/^\s*#{1,6}\s+/.test(lines[i])) break;
      if (lines[i].trim()) insertAt = i;
    }

    if (insertAt > skillsHeadingIdx) {
      lines[insertAt] = `${lines[insertAt].trimEnd()}, ${item.term}`;
      return `${lines.join('\n')}\n`;
    }
    lines.splice(skillsHeadingIdx + 1, 0, `- **Ek Yetkinlikler:** ${item.term}`);
    return `${lines.join('\n')}\n`;
  }

  return `${trimmed}\n\n## Yetenekler\n\n- **Araçlar ve Beceriler:** ${item.term}\n`;
}
