import JSZip from 'jszip';
import type { DocxHeaderInfo, ExtraWarning, PdfTextItemTuple } from './types';

export interface RenderedPdfPage {
  pageNumber: number;
  width: number;
  height: number;
  dataUrl: string;
  orderPoints: Array<[number, number]>;
}

export interface LoadedCvDocument {
  text: string;
  ext: 'pdf' | 'docx' | 'md' | 'txt';
  pages: number | null;
  extraWarnings: ExtraWarning[];
  pdfItems: PdfTextItemTuple[];
  pdfPages: RenderedPdfPage[];
  pdfTotalPages: number;
  docxHeaderInfo: DocxHeaderInfo | null;
}

export interface LoadCvFileOptions {
  renderPages?: boolean;
}

const MAX_RENDER_PAGES = 5;

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function xmlToPlainText(xml: string): string {
  const withNewlines = xml.replace(/<\/w:p>/g, '\n').replace(/<w:tab\/>/g, ' ');
  return decodeXmlEntities(withNewlines.replace(/<[^>]+>/g, ''));
}

async function parseDocx(file: File): Promise<LoadedCvDocument> {
  const buffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);
  const docEntry = zip.file('word/document.xml');
  if (!docEntry) {
    throw new Error('Geçerli bir DOCX dosyası değil (word/document.xml bulunamadı).');
  }
  const xml = await docEntry.async('string');
  const extraWarnings: ExtraWarning[] = [];
  if (xml.includes('<w:tbl>') || xml.includes('<w:tbl ')) {
    extraWarnings.push({
      critical: true,
      message: 'Word dosyasında tablo var; ATS tabloları yanlış okuyabilir.',
    });
  }
  if (xml.includes('<w:drawing') || xml.includes('<w:pict')) {
    extraWarnings.push({
      critical: true,
      message: 'Word dosyasında görsel/şekil var; ATS bunları okuyamaz.',
    });
  }

  let headerFooterXml = '';
  for (const name of Object.keys(zip.files)) {
    if (/^word\/(header|footer)\d*\.xml$/.test(name)) {
      const f = zip.file(name);
      if (f) headerFooterXml += await f.async('string');
    }
  }

  return {
    text: xmlToPlainText(xml),
    ext: 'docx',
    pages: null,
    extraWarnings,
    pdfItems: [],
    pdfPages: [],
    pdfTotalPages: 0,
    docxHeaderInfo: { headerFooterText: xmlToPlainText(headerFooterXml) },
  };
}

interface PdfJsTextItem {
  str?: string;
  width?: number;
  transform?: number[];
  hasEOL?: boolean;
}

async function parsePdf(file: File, renderPages = true): Promise<LoadedCvDocument> {
  const pdfjsLib = await import('pdfjs-dist');
  const workerUrl = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

  const bytes = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({ data: bytes });

  try {
    const doc = await loadingTask.promise;
    const totalPages = doc.numPages;
    const pdfItems: PdfTextItemTuple[] = [];
    const pdfPages: RenderedPdfPage[] = [];
    const pageTexts: string[] = [];

    for (let n = 1; n <= totalPages; n++) {
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const textContent = await page.getTextContent();
      const rawItems = (textContent.items as PdfJsTextItem[]).filter((i) => i.str && i.str.trim());

      // Extract readable page text grouped by visual baseline
      const linesOut: string[] = [];
      let currentLine = '';
      let lastY: number | null = null;
      for (const item of textContent.items as PdfJsTextItem[]) {
        const str = item.str ?? '';
        const y = item.transform ? item.transform[5] : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 3.5) {
          linesOut.push(currentLine.trimEnd());
          currentLine = str;
        } else {
          if (currentLine && str && !currentLine.endsWith(' ') && !str.startsWith(' ')) {
            currentLine += ' ';
          }
          currentLine += str;
        }
        if (item.hasEOL) {
          linesOut.push(currentLine.trimEnd());
          currentLine = '';
          lastY = null;
        } else if (y !== null) {
          lastY = y;
        }
      }
      if (currentLine.trim()) linesOut.push(currentLine.trimEnd());
      pageTexts.push(linesOut.join('\n'));

      for (const t of rawItems) {
        const x = t.transform?.[4] ?? 0;
        const y = t.transform?.[5] ?? 0;
        pdfItems.push([n, x, y, t.width ?? 0, base.width, t.str ?? '']);
      }

      if (renderPages && n <= MAX_RENDER_PAGES) {
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport, canvas }).promise;
          const orderPoints: Array<[number, number]> = [];
          let prev: { y: number; end: number } | null = null;
          for (const t of rawItems) {
            const x = t.transform?.[4] ?? 0;
            const y = t.transform?.[5] ?? 0;
            const w = t.width ?? 0;
            const sameRun = prev !== null && Math.abs(y - prev.y) < 3 && x >= prev.end - 2 && x - prev.end < 25;
            if (!sameRun) {
              const pt = viewport.convertToViewportPoint(x, y + 3);
              orderPoints.push([pt[0], pt[1]]);
            }
            prev = { y, end: x + w };
          }
          pdfPages.push({
            pageNumber: n,
            width: viewport.width,
            height: viewport.height,
            dataUrl: canvas.toDataURL('image/png'),
            orderPoints,
          });
        }
      }
    }

    return {
      text: pageTexts.join('\f'),
      ext: 'pdf',
      pages: totalPages,
      extraWarnings: [],
      pdfItems,
      pdfPages,
      pdfTotalPages: totalPages,
      docxHeaderInfo: null,
    };
  } finally {
    await loadingTask.destroy();
  }
}

export async function loadCvFile(
  file: File,
  options: LoadCvFileOptions = {},
): Promise<LoadedCvDocument> {
  const { renderPages = true } = options;
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'pdf') return parsePdf(file, renderPages);
  if (ext === 'docx') return parseDocx(file);
  if (ext === 'md' || ext === 'txt') {
    const text = await file.text();
    return {
      text,
      ext,
      pages: null,
      extraWarnings: [],
      pdfItems: [],
      pdfPages: [],
      pdfTotalPages: 0,
      docxHeaderInfo: null,
    };
  }
  throw new Error('Desteklenen formatlar: PDF, DOCX, MD, TXT.');
}
