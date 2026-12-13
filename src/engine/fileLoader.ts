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

export const MAX_CV_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_JOB_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_DOCX_XML_BYTES = 10 * 1024 * 1024;
const MAX_PDF_PAGES = 20;
const MAX_RENDER_PAGES = 5;

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (match, code) => {
      const num = Number.parseInt(code, 10);
      return Number.isInteger(num) && num >= 0 && num <= 0x10ffff ? String.fromCodePoint(num) : match;
    });
}

interface JSZipInternalStream {
  on(event: 'data', cb: (chunk: Uint8Array) => void): JSZipInternalStream;
  on(event: 'error', cb: (err: unknown) => void): JSZipInternalStream;
  on(event: 'end', cb: () => void): JSZipInternalStream;
  pause(): JSZipInternalStream;
  resume(): JSZipInternalStream;
}

type StreamableZipEntry = JSZip.JSZipObject & {
  internalStream?: (type: 'uint8array') => JSZipInternalStream;
};

async function readBoundedZipXml(
  entry: JSZip.JSZipObject,
  remainingBytes: { value: number },
): Promise<string> {
  const streamable = entry as StreamableZipEntry;
  if (typeof streamable.internalStream === 'function') {
    const stream = streamable.internalStream('uint8array');
    const decoder = new TextDecoder('utf-8', { fatal: false });
    const chunks: string[] = [];
    return new Promise<string>((resolve, reject) => {
      let settled = false;
      stream
        .on('data', (chunk) => {
          if (settled) return;
          remainingBytes.value -= chunk.byteLength;
          if (remainingBytes.value < 0) {
            settled = true;
            stream.pause();
            reject(new Error('DOCX içeriği çok büyük (10 MB sınırı aşıldı).'));
            return;
          }
          chunks.push(decoder.decode(chunk, { stream: true }));
        })
        .on('error', (err) => {
          if (settled) return;
          settled = true;
          reject(err);
        })
        .on('end', () => {
          if (settled) return;
          settled = true;
          chunks.push(decoder.decode());
          resolve(chunks.join(''));
        })
        .resume();
    });
  }

  const bytes = await entry.async('uint8array');
  remainingBytes.value -= bytes.byteLength;
  if (remainingBytes.value < 0) {
    throw new Error('DOCX içeriği çok büyük (10 MB sınırı aşıldı).');
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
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
  const remainingBytes = { value: MAX_DOCX_XML_BYTES };
  const xml = await readBoundedZipXml(docEntry, remainingBytes);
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
      if (f) headerFooterXml += await readBoundedZipXml(f, remainingBytes);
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
    const pagesToScan = Math.min(totalPages, MAX_PDF_PAGES);
    const pdfItems: PdfTextItemTuple[] = [];
    const pdfPages: RenderedPdfPage[] = [];
    const pageTexts: string[] = [];

    for (let n = 1; n <= pagesToScan; n++) {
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
  if (file.size > MAX_CV_FILE_BYTES) {
    throw new Error('Dosya boyutu en fazla 10 MB olabilir.');
  }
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
