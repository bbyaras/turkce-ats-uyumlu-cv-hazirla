const CSS_TEMPLATE = `
@page { size: A4; margin: 15mm; }
body { font-family: Arial, Calibri, sans-serif; font-size: {FONT}pt; line-height: 1.3; color: #000; max-width: 180mm; margin: 0 auto; }
h1 { font-size: 20pt; margin: 0 0 4pt; }
h2 { font-size: 12.5pt; border-bottom: 1px solid #000; margin: 14pt 0 6pt; padding-bottom: 2pt; break-after: avoid; }
p, ul { margin: 0 0 6pt; }
ul { padding-left: 16pt; }
li, p { break-inside: avoid; }
`;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function inlineMd(text: string): string {
  return escapeHtml(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

export function detectLang(md: string): 'tr' | 'en' {
  const words = md.toLowerCase().match(/[a-zçğıöşü]+/g) ?? [];
  const trSet = new Set(['ve', 'ile', 'için', 'bir', 'olarak', 'deneyim', 'deneyimi', 'eğitim', 'yetenekler', 'özet']);
  const enSet = new Set(['and', 'the', 'of', 'with', 'for', 'in', 'to', 'as', 'experience', 'education', 'skills']);
  let tr = 0;
  let en = 0;
  for (const w of words) {
    if (trSet.has(w)) tr++;
    if (enSet.has(w)) en++;
  }
  if (tr !== en) return tr > en ? 'tr' : 'en';
  return /[çğıöşüÇĞİÖŞÜ]/.test(md) ? 'tr' : 'en';
}

export function upperLocalized(text: string, lang: 'tr' | 'en'): string {
  if (lang === 'tr') {
    return text.replace(/i/g, 'İ').replace(/ı/g, 'I').toUpperCase();
  }
  return text.toUpperCase();
}

export function mdToHtml(md: string, title = 'Ad_Soyad_CV', fontSize = 11): string {
  const lang = detectLang(md);
  const out: string[] = [];
  let para: string[] = [];
  let items: string[] = [];

  const flush = () => {
    if (para.length > 0) {
      out.push(`<p>${para.map(inlineMd).join('<br>\n')}</p>`);
      para = [];
    }
    if (items.length > 0) {
      out.push(`<ul>\n${items.map((i) => `  <li>${inlineMd(i)}</li>`).join('\n')}\n</ul>`);
      items = [];
    }
  };

  for (const line of md.replace(/\r\n/g, '\n').split('\n')) {
    const s = line.trim();
    if (!s) {
      flush();
    } else if (s.startsWith('## ')) {
      flush();
      out.push(`<h2>${inlineMd(upperLocalized(s.slice(3), lang))}</h2>`);
    } else if (s.startsWith('# ')) {
      flush();
      out.push(`<h1>${inlineMd(s.slice(2))}</h1>`);
    } else if (s.startsWith('- ') || s.startsWith('• ')) {
      if (para.length > 0) flush();
      items.push(s.slice(2));
    } else {
      if (items.length > 0) flush();
      para.push(s);
    }
  }
  flush();

  const css = CSS_TEMPLATE.replace('{FONT}', String(fontSize));
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>${css}</style>
</head>
<body>
${out.join('\n')}
</body>
</html>`;
}
