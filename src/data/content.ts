import SAMPLE_CV_TR from '../../templates/cv-tr.md?raw';
import SAMPLE_CV_SATIS from '../../templates/cv-satis-tr.md?raw';
import SAMPLE_CV_EN from '../../templates/cv-en.md?raw';
import SAMPLE_CV_HTML from '../../templates/cv.html?raw';
import SAMPLE_JOB_TR from '../../examples/ilan.txt?raw';
import CHECKLIST_MD from '../../docs/kontrol-listesi.md?raw';

export { SAMPLE_CV_TR, SAMPLE_JOB_TR };

export interface CvTemplateItem {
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
    title: 'Türkçe CV — Yazılım Örneği',
    subtitle: 'Backend / yazılım mühendisliği için tek sütunlu, ölçülebilir metrikli standart Markdown şablonu.',
    filename: 'cv-tr.md',
    format: 'Markdown',
    language: 'Türkçe',
    roleArea: 'Yazılım & Mühendislik',
    content: SAMPLE_CV_TR,
    canAnalyzeDirectly: true,
  },
  {
    id: 'cv-satis-tr',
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
