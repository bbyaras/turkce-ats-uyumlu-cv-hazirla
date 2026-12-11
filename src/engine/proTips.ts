import type { AnalysisResult, Finding } from './types';

export type TipPriority = 'urgent' | 'high' | 'polish';
export type TipTargetTab = 'xray' | 'findings' | 'job' | 'privacy';

export interface ProTip {
  id: string;
  priority: TipPriority;
  categoryLabel: string;
  title: string;
  action: string;
  impact: string;
  lines: number[];
  targetTab: TipTargetTab;
}

interface RuleMatcher {
  id: string;
  matches: (msg: string) => boolean;
  categoryLabel: string;
  title: string;
  action: (msg: string, fix: string) => string;
  targetTab: TipTargetTab;
}

const FINDING_TIP_RULES: RuleMatcher[] = [
  {
    id: 'unreadable-scan',
    matches: (m) => m.includes('metin okunamadı'),
    categoryLabel: 'Okunabilirlik',
    title: 'Metni seçilebilen dosya üret',
    action: () =>
      'Taranmış veya görsel tabanlı PDF yerine Word, Google Docs ya da Markdown çıktısından metni seçilebilen PDF/DOCX oluştur.',
    targetTab: 'xray',
  },
  {
    id: 'remove-graphics',
    matches: (m) => m.includes('Görsel var') || m.includes('görsel/şekil'),
    categoryLabel: 'Okunabilirlik',
    title: 'Görsel ve grafikleri kaldır',
    action: () =>
      'Fotoğraf, ikon, beceri çubuğu ve şekilleri kaldır; bunların içindeki bilgileri düz metin olarak yaz.',
    targetTab: 'findings',
  },
  {
    id: 'remove-tables',
    matches: (m) => m.toLowerCase().includes('tablo var'),
    categoryLabel: 'Okunabilirlik',
    title: 'Tabloları kaldır, tek sütuna geç',
    action: () =>
      'Tablo hücreleri ATS okuma sırasını bozabilir. Tüm deneyimleri ve becerileri tek sütunda alt alta düz metin olarak sırala.',
    targetTab: 'xray',
  },
  {
    id: 'single-column',
    matches: (m) => m.includes('Sütunlu düzen'),
    categoryLabel: 'Okunabilirlik',
    title: 'Tek sütunlu düzene geç',
    action: () =>
      'Yan panel ve iki sütunlu yerleşimler satırları karıştırır. Tek sütunlu sade bir şablon kullanıp Röntgen sekmesinden akışı doğrula.',
    targetTab: 'xray',
  },
  {
    id: 'contact-header-body',
    matches: (m) => m.includes('üst/alt bilgisinde'),
    categoryLabel: 'Okunabilirlik',
    title: 'İletişim bilgisini sayfa gövdesine taşı',
    action: (_m, fix) =>
      fix || 'Word üstbilgi/altbilgi alanı birçok ATS tarafından atlanır; e-posta ve telefonu sayfa gövdesinin en üstüne yaz.',
    targetTab: 'xray',
  },
  {
    id: 'add-contact',
    matches: (m) => m.includes('E-posta adresi') || m.includes('Telefon numarası'),
    categoryLabel: 'Okunabilirlik',
    title: 'Eksik iletişim bilgisini üst satıra ekle',
    action: (m) =>
      m.includes('E-posta')
        ? 'E-posta adresini sayfanın en üstünde, düz metin olarak ekle; bağlantı veya görsel içine gizleme.'
        : m.includes('yer tutucu')
          ? 'Şablondaki "+90 5XX XXX XX XX" yer tutucusunu kendi telefon numaranla değiştir.'
          : 'Telefon numaranı adının hemen altındaki iletişim satırına uluslararası veya standart biçimde ekle.',
    targetTab: 'xray',
  },
  {
    id: 'fix-broken-chars',
    matches: (m) => m.includes('bozuk veya okunamayan karakter'),
    categoryLabel: 'Okunabilirlik',
    title: 'Standart yazı tipiyle yeniden dışa aktar',
    action: () =>
      'Bozuk karakterler (/CID) özel font kodlamasından kaynaklanır. Arial, Calibri veya Liberation Sans ile yeniden PDF/DOCX kaydet.',
    targetTab: 'xray',
  },
  {
    id: 'fix-spaced-letters',
    matches: (m) => m.includes('harfler ayrı ayrı okunuyor'),
    categoryLabel: 'Okunabilirlik',
    title: 'Açılmış harf aralığını normale getir',
    action: () =>
      'Başlıklarda genişletilmiş harf aralığı (ör. D E N E Y İ M) kelimelerin tanınmasını engeller; normal karakter aralığı kullan.',
    targetTab: 'xray',
  },
  {
    id: 'name-first-line',
    matches: (m) => m.includes('İlk satırdan ad soyad'),
    categoryLabel: 'Okunabilirlik',
    title: 'Ad soyadını ilk satıra tek başına yaz',
    action: () =>
      'En üst satırda yalnızca adın ve soyadın yer alsın; "CV", "Özgeçmiş" başlığı veya unvanı alt satıra al.',
    targetTab: 'xray',
  },
  {
    id: 'standard-headings',
    matches: (m) => m.includes('başlığı bulunamadı'),
    categoryLabel: 'Yapı',
    title: 'Standart bölüm başlıkları kullan',
    action: () =>
      'Yaratıcı başlıklar yerine ATS yazılımlarının doğrudan tanıdığı "İş Deneyimi", "Eğitim" ve "Yetenekler" başlıklarını kullan.',
    targetTab: 'findings',
  },
  {
    id: 'standard-bullets',
    matches: (m) => m.includes('Süslü simgeler'),
    categoryLabel: 'Yapı',
    title: 'Sade madde işaretleri kullan',
    action: () =>
      'Yıldız, daire veya özel ikonlar yerine standart tire (-) kullan; dil ve beceri seviyelerini metinle yaz.',
    targetTab: 'findings',
  },
  {
    id: 'trim-length',
    matches: (m) => m.includes('sayfa; en fazla') || m.includes('Çok uzun'),
    categoryLabel: 'Yapı',
    title: 'CV uzunluğunu 1–2 sayfaya indir',
    action: () =>
      'Hedef rolle ilgisiz eski görevleri özetleyip en güçlü deneyimlerine odaklanarak metni sıkılaştır.',
    targetTab: 'findings',
  },
  {
    id: 'expand-short-cv',
    matches: (m) => m.includes('Çok kısa'),
    categoryLabel: 'İçerik',
    title: 'Deneyim ve yetenek detaylarını güçlendir',
    action: () =>
      'Her pozisyon için yaptığın işi ve çıktısını anlatan 3–5 madde ile kullandığın araçları içeren Yetenekler bölümü ekle.',
    targetTab: 'findings',
  },
  {
    id: 'date-format',
    matches: (m) => m.includes('uzun tireyle') || m.includes('tarih aralığı okunamadı'),
    categoryLabel: 'Yapı',
    title: 'Tarih aralıklarını standart biçimde yaz',
    action: () =>
      'Her rol için "03/2022 - 08/2024" veya "03/2022 - Günümüz" şeklinde düz tire (-) içeren tutarlı tarihler kullan.',
    targetTab: 'xray',
  },
  {
    id: 'page-breaks',
    matches: (m) =>
      m.includes('yalnız kalmış') ||
      m.includes('ortasında başlıyor') ||
      m.includes('neredeyse boş') ||
      m.includes('sayfa tarih içeren'),
    categoryLabel: 'Yapı',
    title: 'Sayfa geçişlerini ve boşlukları hizala',
    action: () =>
      'Sayfa sonunda tek kalan başlıkları veya sarkan birkaç satırlık taşmaları kenar boşluğu ve satır aralığıyla toparla.',
    targetTab: 'xray',
  },
  {
    id: 'add-summary',
    matches: (m) => m.includes('Özet bölümü bulunamadı'),
    categoryLabel: 'İçerik',
    title: 'Kısa ve hedef odaklı bir Özet ekle',
    action: () =>
      'En üste hedef pozisyonunu, uzmanlık alanını ve en güçlü somut başarını anlatan 2–3 cümlelik bir Özet bölümü ekle.',
    targetTab: 'findings',
  },
  {
    id: 'add-metrics',
    matches: (m) => m.includes('tanesinde sayı yok'),
    categoryLabel: 'İçerik',
    title: 'Deneyim maddelerini rakamlarla somutlaştır',
    action: () =>
      'Gerçek verilerin varsa yüzde, süre, hacim veya ekip büyüklüğü ekle (ör. "yanıt süresini %30 kısalttım"). Uydurma sayı yazma.',
    targetTab: 'xray',
  },
  {
    id: 'strong-verbs',
    matches: (m) => m.includes('görev anlatıyor'),
    categoryLabel: 'İçerik',
    title: 'Zayıf görev kalıplarını eylem fiilleriyle değiştir',
    action: () =>
      '"...den sorumluydum" veya "yardımcı oldum" yerine ne yaptığını ve sonucunu doğrudan anlatan aktif fiiller kullan.',
    targetTab: 'xray',
  },
  {
    id: 'shorten-bullets',
    matches: (m) => m.includes('35 kelimeden uzun'),
    categoryLabel: 'İçerik',
    title: 'Uzun maddeleri 1–2 satıra kısalt',
    action: () =>
      '35 kelimeyi aşan maddeleri iki ayrı maddeye böl veya gereksiz bağlaçları çıkararak hızlı taranabilir hale getir.',
    targetTab: 'xray',
  },
  {
    id: 'replace-cliches',
    matches: (m) => m.includes('Klişe ifadeler'),
    categoryLabel: 'İçerik',
    title: 'Klişeleri somut kanıtlarla değiştir',
    action: () =>
      '"Takım oyuncusu, dinamik, sonuç odaklı" gibi genel sıfatları sil; o özelliği kanıtlayan gerçek bir proje veya sonuç yaz.',
    targetTab: 'xray',
  },
];

const PRIORITY_RANK: Record<TipPriority, number> = {
  urgent: 0,
  high: 1,
  polish: 2,
};

export interface GenerateProTipsOptions {
  hasJobInput: boolean;
  fileExt: 'pdf' | 'docx' | 'md' | 'txt';
}

export function generateProTips(
  result: AnalysisResult,
  options: GenerateProTipsOptions,
): ProTip[] {
  const tipMap = new Map<
    string,
    ProTip & { maxPoints: number; isCritical: boolean }
  >();

  // Bulgunun kestiği puan kategori puanından düşer; genel puana etkisi kategori ağırlığı kadardır
  // ve kategori 100'ü geçemez. Kullanıcıya bu genel puan kazancı gösterilir.
  const overallGain = (points: number, category: Finding['category']): number => {
    const cat = result.categories.find((c) => c.key === category);
    if (!cat) return points;
    return Math.max(1, Math.round(Math.min(points, 100 - cat.score) * cat.weight / 100));
  };

  // 1. Derive actionable tips from structured analysis findings (deduplicated per rule)
  for (const f of result.findings) {
    const matchedRule = FINDING_TIP_RULES.find((rule) => rule.matches(f.message));
    const key = matchedRule ? matchedRule.id : `finding-${f.id}`;
    const priority: TipPriority =
      f.severity === 'critical' ? 'urgent' : f.points >= 15 ? 'high' : 'polish';

    const existing = tipMap.get(key);
    if (existing) {
      const mergedLines = Array.from(new Set([...existing.lines, ...f.lines])).sort((a, b) => a - b);
      const nextCritical = existing.isCritical || f.severity === 'critical';
      const nextPoints = existing.maxPoints + f.points;
      existing.lines = mergedLines;
      existing.isCritical = nextCritical;
      existing.maxPoints = nextPoints;
      existing.priority = nextCritical ? 'urgent' : nextPoints >= 15 ? 'high' : existing.priority;
      existing.impact = nextCritical
        ? 'Sınırı kaldırır'
        : `+${overallGain(nextPoints, f.category)} puan potansiyeli`;
      continue;
    }

    const title = matchedRule ? matchedRule.title : f.message.replace(/\.$/, '');
    const action = matchedRule ? matchedRule.action(f.message, f.fix) : f.fix || f.message;
    const categoryLabel =
      matchedRule?.categoryLabel ??
      (f.category === 'okunabilirlik'
        ? 'Okunabilirlik'
        : f.category === 'yapi'
          ? 'Yapı'
          : 'İçerik');

    tipMap.set(key, {
      id: key,
      priority,
      categoryLabel,
      title,
      action,
      impact:
        f.severity === 'critical'
          ? 'Sınırı kaldırır'
          : f.points > 0
            ? `+${overallGain(f.points, f.category)} puan potansiyeli`
            : 'Kalite artışı',
      lines: [...f.lines].sort((a, b) => a - b),
      targetTab: matchedRule ? matchedRule.targetTab : f.lines.length > 0 ? 'xray' : 'findings',
      maxPoints: f.points,
      isCritical: f.severity === 'critical',
    });
  }

  // 2. Job posting alignment tips (missing keywords & copied echoes)
  if (result.job) {
    if (result.job.missing.length > 0 && result.job.percent < 80) {
      const topMissing = result.job.missing.slice(0, 4).join(', ');
      const priority: TipPriority = result.job.percent < 50 ? 'high' : 'polish';
      tipMap.set('job-keywords', {
        id: 'job-keywords',
        priority,
        categoryLabel: 'İlan Uyumu',
        title: 'Eksik anahtar kelimeleri doğal bağlamda ekle',
        action: `İlanda geçen ama CV'nde bulunmayan terimlerden gerçekten sahip olduklarını (ör. ${topMissing}) deneyim veya yetenek maddelerine yerleştir.`,
        impact: `Eşleşme: %${result.job.percent}`,
        lines: [],
        targetTab: 'job',
        maxPoints: result.job.percent < 50 ? 22 : 12,
        isCritical: false,
      });
    }

    if (result.job.echoes.length > 0) {
      tipMap.set('job-echoes', {
        id: 'job-echoes',
        priority: 'polish',
        categoryLabel: 'İlan Uyumu',
        title: 'İlandan birebir kopyalanan ifadeleri özgünleştir',
        action: `İlandaki ${result.job.echoes.length} ifade CV'nde aynen geçiyor. Teknik araç adlarını koru ama cümleleri kendi yaptığın iş üzerinden yeniden yaz.`,
        impact: 'Özgünlük artışı',
        lines: [],
        targetTab: 'job',
        maxPoints: 10,
        isCritical: false,
      });
    }
  }

  // 3. Privacy safety tip when personal data is detected
  if (result.privacy.length > 0) {
    const labels = result.privacy.map((p) => p.label).slice(0, 3).join(', ');
    const privacyLines = Array.from(new Set(result.privacy.flatMap((p) => p.lines))).sort(
      (a, b) => a - b,
    );
    const hasHighRisk = result.privacy.some(
      (p) => p.label.includes('TC kimlik') || p.label.includes('IBAN'),
    );
    tipMap.set('privacy-clean', {
      id: 'privacy-clean',
      priority: hasHighRisk ? 'urgent' : 'high',
      categoryLabel: 'Gizlilik',
      title: 'Gereksiz kişisel verileri CV’den çıkar',
      action: `Tespit edilenler: ${labels}. Başvuru öncesinde bu bilgileri silerek KVKK ve gizlilik riskini azalt.`,
      impact: hasHighRisk ? 'Yüksek gizlilik riski' : 'Gizlilik koruması',
      lines: privacyLines,
      targetTab: 'privacy',
      maxPoints: hasHighRisk ? 35 : 18,
      isCritical: hasHighRisk,
    });
  }

  // 4. Contextual bonus polish tips when CV is already strong or missing optional context
  if (result.fields.links.length === 0 && result.wordCount >= 20) {
    tipMap.set('add-profile-link', {
      id: 'add-profile-link',
      priority: 'polish',
      categoryLabel: 'Profil',
      title: 'LinkedIn veya portföy bağlantısı ekle',
      action:
        'İletişim satırına güncel LinkedIn, GitHub veya portföy adresini düz metin olarak eklemek İK incelemesini hızlandırır.',
      impact: 'Görünürlük artışı',
      lines: [],
      targetTab: 'xray',
      maxPoints: 6,
      isCritical: false,
    });
  }

  if (!options.hasJobInput && tipMap.size < 3) {
    tipMap.set('add-target-job', {
      id: 'add-target-job',
      priority: 'polish',
      categoryLabel: 'İlan Uyumu',
      title: 'Hedef iş ilanıyla anahtar kelime eşleşmesini test et',
      action:
        'Yukarıdaki İş İlanı alanına başvuracağın ilanın içeriğini veya bağlantısını ekleyerek eksik terimleri başvuru öncesi gör.',
      impact: 'Hedefli başvuru',
      lines: [],
      targetTab: 'job',
      maxPoints: 5,
      isCritical: false,
    });
  }

  if ((options.fileExt === 'md' || options.fileExt === 'txt') && tipMap.size < 3) {
    tipMap.set('verify-final-pdf', {
      id: 'verify-final-pdf',
      priority: 'polish',
      categoryLabel: 'Son Kontrol',
      title: 'Göndereceğin son PDF dosyasını tekrar röntgenden geçir',
      action:
        'Metin temiz görünüyor; "Bu metni PDF yap" ile PDF üretip son dosyayı yükleyerek sayfa geçişlerini ve okuma sırasını doğrula.',
      impact: 'Gönderim güvencesi',
      lines: [],
      targetTab: 'xray',
      maxPoints: 4,
      isCritical: false,
    });
  }

  return Array.from(tipMap.values())
    .sort((a, b) => {
      const rankDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (rankDiff !== 0) return rankDiff;
      return b.maxPoints - a.maxPoints;
    })
    .map(({ maxPoints: _mp, isCritical: _ic, ...tip }) => tip);
}
