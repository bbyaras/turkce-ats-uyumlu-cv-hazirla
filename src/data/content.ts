import CV_TR_TEMPLATE from '../../templates/cv-tr.md?raw';
import SAMPLE_CV_SATIS from '../../templates/cv-satis-tr.md?raw';
import SAMPLE_CV_EN from '../../templates/cv-en.md?raw';
import SAMPLE_CV_HTML from '../../templates/cv.html?raw';
import SAMPLE_CV_YENI_MEZUN from '../../templates/cv-yeni-mezun-tr.md?raw';
import SAMPLE_CV_URUN from '../../templates/cv-urun-yoneticisi-tr.md?raw';
import SAMPLE_CV_VERI from '../../templates/cv-veri-analisti-tr.md?raw';
import SAMPLE_CV_PAZARLAMA from '../../templates/cv-pazarlama-tr.md?raw';
import SAMPLE_CV_TASARIM from '../../templates/cv-ui-ux-tasarim-tr.md?raw';
import SAMPLE_CV_FINANS from '../../templates/cv-finans-tr.md?raw';
import SAMPLE_JOB_TR from '../../examples/ilan.txt?raw';
import CHECKLIST_MD from '../../docs/kontrol-listesi.md?raw';

// Şablon yer tutucu telefonla gelir; örnek analizde gerçekçi bir numara kullanılır ki örnek tam puan alsın.
const SAMPLE_CV_TR = CV_TR_TEMPLATE.replace('+90 5XX XXX XX XX', '+90 532 000 00 00');

export { SAMPLE_CV_TR, SAMPLE_JOB_TR };

export type TemplateCategory = 'all' | 'tech' | 'business' | 'marketing-design' | 'entry' | 'global-html';

export interface CvTemplateItem {
  category: Exclude<TemplateCategory, 'all'>;
  id: string;
  title: string;
  subtitle: string;
  filename: string;
  format: 'Markdown' | 'HTML';
  language: 'Türkçe' | 'İngilizce';
  roleArea: string;
  content: string;
  canAnalyzeDirectly: boolean;
}

export const CV_TEMPLATES: CvTemplateItem[] = [
  {
    id: 'cv-tr',
    category: 'tech',
    title: 'Türkçe CV — Yazılım Örneği',
    subtitle: 'Backend / yazılım mühendisliği için tek sütunlu, ölçülebilir metrikli standart Markdown şablonu.',
    filename: 'cv-tr.md',
    format: 'Markdown',
    language: 'Türkçe',
    roleArea: 'Yazılım & Mühendislik',
    content: CV_TR_TEMPLATE,
    canAnalyzeDirectly: true,
  },
  {
    id: 'cv-yeni-mezun-tr',
    title: 'Türkçe CV — Yeni Mezun & Stajyer',
    subtitle: 'Eğitim, üniversite projeleri ve staj deneyimini öne çıkaran öğrenci ve yeni mezun şablonu.',
    filename: 'cv-yeni-mezun-tr.md',
    format: 'Markdown',
    language: 'Türkçe',
    roleArea: 'Yeni Mezun & Staj',
    category: 'entry',
    content: SAMPLE_CV_YENI_MEZUN,
    canAnalyzeDirectly: true,
  },
  {
    id: 'cv-urun-tr',
    title: 'Türkçe CV — Ürün Yöneticisi (PM)',
    subtitle: 'Yol haritası, ARR/dönüşüm metrikleri ve A/B testi odaklı ürün yönetimi şablonu.',
    filename: 'cv-urun-yoneticisi-tr.md',
    format: 'Markdown',
    language: 'Türkçe',
    roleArea: 'Ürün Yönetimi',
    category: 'business',
    content: SAMPLE_CV_URUN,
    canAnalyzeDirectly: true,
  },
  {
    id: 'cv-veri-tr',
    title: 'Türkçe CV — Veri Analisti',
    subtitle: 'SQL, Python, Power BI ve iş etkisi metriklerini vurgulayan veri analitiği şablonu.',
    filename: 'cv-veri-analisti-tr.md',
    format: 'Markdown',
    language: 'Türkçe',
    roleArea: 'Veri & Analitik',
    category: 'tech',
    content: SAMPLE_CV_VERI,
    canAnalyzeDirectly: true,
  },
  {
    id: 'cv-pazarlama-tr',
    title: 'Türkçe CV — Dijital Pazarlama & Büyüme',
    subtitle: 'ROAS, SEO, CAC ve bütçe yönetimi sonuçlarına odaklanan performans pazarlama şablonu.',
    filename: 'cv-pazarlama-tr.md',
    format: 'Markdown',
    language: 'Türkçe',
    roleArea: 'Pazarlama & Büyüme',
    category: 'marketing-design',
    content: SAMPLE_CV_PAZARLAMA,
    canAnalyzeDirectly: true,
  },
  {
    id: 'cv-tasarim-tr',
    title: 'Türkçe CV — UI/UX Ürün Tasarımcısı',
    subtitle: 'Tasarım sistemleri, kullanıcı araştırması ve erişilebilirlik odaklı ATS uyumlu tasarım CV’si.',
    filename: 'cv-ui-ux-tasarim-tr.md',
    format: 'Markdown',
    language: 'Türkçe',
    roleArea: 'Tasarım & UX',
    category: 'marketing-design',
    content: SAMPLE_CV_TASARIM,
    canAnalyzeDirectly: true,
  },
  {
    id: 'cv-finans-tr',
    title: 'Türkçe CV — Finans & Raporlama',
    subtitle: 'FP&A, UFRS/TFRS, SAP FI/CO ve maliyet optimizasyonu odaklı finans uzmanlığı şablonu.',
    filename: 'cv-finans-tr.md',
    format: 'Markdown',
    language: 'Türkçe',
    roleArea: 'Finans & Mali İşler',
    category: 'business',
    content: SAMPLE_CV_FINANS,
    canAnalyzeDirectly: true,
  },
  {
    id: 'cv-satis-tr',
    category: 'business',
    title: 'Türkçe CV — Satış / Saha Örneği',
    subtitle: 'Bölge satış, bayi yönetimi ve Türkiye saha ilanlarına uygun Ek Bilgiler bölümü içeren şablon.',
    filename: 'cv-satis-tr.md',
    format: 'Markdown',
    language: 'Türkçe',
    roleArea: 'Satış & Saha',
    content: SAMPLE_CV_SATIS,
    canAnalyzeDirectly: true,
  },
  {
    id: 'cv-en',
    category: 'global-html',
    title: 'İngilizce CV — Uluslararası',
    subtitle: 'Global teknoloji şirketleri ve İngilizce ilanlar için standart başlıklarla hazırlanmış şablon.',
    filename: 'cv-en.md',
    format: 'Markdown',
    language: 'İngilizce',
    roleArea: 'Uluslararası Başvuru',
    content: SAMPLE_CV_EN,
    canAnalyzeDirectly: true,
  },
  {
    id: 'cv-html',
    category: 'global-html',
    title: 'Yazdırmaya Hazır HTML Şablonu',
    subtitle: 'Tarayıcıdan doğrudan A4 PDF olarak kaydedilebilen, tek sütunlu ve temiz CSS kurallı HTML dosyası.',
    filename: 'cv.html',
    format: 'HTML',
    language: 'Türkçe',
    roleArea: 'Doğrudan PDF Çıktısı',
    content: SAMPLE_CV_HTML,
    canAnalyzeDirectly: false,
  },
];

export interface ChecklistGroup {
  id: string;
  title: string;
  description: string;
  items: Array<{ id: string; text: string }>;
}

// Maddeler docs/kontrol-listesi.md dosyasından gelir; yalnızca açıklamalar arayüze aittir.
const GROUP_META: Record<string, { id: string; key: string; description: string }> = {
  'Biçim': { id: 'bicim', key: 'b', description: 'ATS ayrıştırıcısının metni sırayla ve kayıpsız çıkarabilmesi için yapısal kontroller.' },
  'İçerik': { id: 'icerik', key: 'i', description: 'İşe alımcının ve yazılımın temel alanları doğru eşleştirmesi için içerik kuralları.' },
  'Anahtar kelime': { id: 'anahtar', key: 'a', description: 'İlan gereksinimleriyle dürüst ve bağlama dayalı eşleşme kontrolü.' },
  'Son test': { id: 'son-test', key: 's', description: 'Başvuruyu göndermeden önceki son okunabilirlik doğrulaması.' },
};

export const CHECKLIST_GROUPS: ChecklistGroup[] = CHECKLIST_MD.split(/^## /m)
  .slice(1)
  .map((block) => {
    const [title, ...rest] = block.trim().split(/\r?\n/);
    const meta = GROUP_META[title.trim()];
    const items = rest
      .filter((l) => l.startsWith('- [ ] '))
      .map((l, n) => ({ id: `${meta.key}${n + 1}`, text: l.slice(6).replace(/`/g, '').trim() }));
    return { id: meta.id, title: title.trim(), description: meta.description, items };
  });
