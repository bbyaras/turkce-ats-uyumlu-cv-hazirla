import GUIDE_MD from '../../docs/ats-rehberi.md?raw';

// docs/ats-rehberi.md dosyasını bölümlere ayırır; arayüzdeki kartlar buradan beslenir.
export interface Lead {
  lead: string;
  text: string;
}

const LINES = GUIDE_MD.split(/\r?\n/);

function section(heading: string): string[] {
  const start = LINES.findIndex((l) => l.trim() === heading);
  if (start < 0) throw new Error(`docs/ats-rehberi.md içinde "${heading}" başlığı yok`);
  const end = LINES.findIndex((l, i) => i > start && /^#{1,3} /.test(l));
  return LINES.slice(start + 1, end < 0 ? undefined : end);
}

const bullets = (lines: string[]) => lines.filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim());
const numbered = (lines: string[]) =>
  lines.filter((l) => /^\d+\. /.test(l)).map((l) => l.replace(/^\d+\. /, '').trim());

// "**Başlık:** metin" biçimini ayırır; başlıktaki son iki nokta atılır.
function withLead(item: string, keepColon: boolean): Lead {
  const m = /^\*\*(.+?)\*\*\s*(.*)$/.exec(item);
  if (!m) return { lead: '', text: item };
  const lead = keepColon ? m[1] : m[1].replace(/:$/, '');
  return { lead, text: m[2] };
}

export const GUIDE_INTRO = LINES.slice(1).find((l) => l.trim() && !l.startsWith('#'))?.trim() ?? '';
export const HOW_IT_WORKS = numbered(section('## ATS nasıl çalışır?')).map((i) => withLead(i, false));
export const DO_LIST = bullets(section('## Yapılması gerekenler')).map((i) => withLead(i, true));
export const BEFORE_AFTER_NOTE = section('## Önce ve sonra').find((l) => l.trim() && !l.startsWith('- '))?.trim() ?? '';
export const BEFORE_AFTER = bullets(section('## Önce ve sonra')).map((i) => {
  const [before, after] = i.split(' => ');
  return { before, after };
});
export const DONT_LIST = bullets(section('## Kaçınılması gerekenler'));
export const KEYWORD_STEPS = numbered(section('## Anahtar kelime stratejisi'));
export const ECHO_TRAPS = bullets(section('### Yankı tuzakları'));
export const TURKISH_NOTES = bullets(section('## Türkçe CV notları'));
export const TURKEY_NOTES = bullets(section("## Türkiye'ye özgü notlar")).map((i) => withLead(i, false));
