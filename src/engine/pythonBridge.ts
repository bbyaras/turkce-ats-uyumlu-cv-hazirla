// Analiz kuralları tools/*.py içinde tek yerde durur; tarayıcıda Pyodide ile çalıştırılır.
import analyzePy from '../../tools/analyze.py?raw';
import atsCheckPy from '../../tools/ats_check.py?raw';
import buildPdfPy from '../../tools/build_pdf.py?raw';
import type { AnalysisResult, PdfTextItemTuple } from './types';

const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';

interface PyodideApi {
  FS: { writeFile(path: string, data: string | Uint8Array): void; unlink(path: string): void };
  globals: { get(name: string): ((...args: string[]) => string) & { destroy(): void } };
  loadPackage(name: string): Promise<void>;
  runPython(code: string): void;
  runPythonAsync(code: string): Promise<void>;
}

let pythonReady: Promise<PyodideApi> | undefined;
let pypdfReady: Promise<void> | undefined;

function python(): Promise<PyodideApi> {
  pythonReady ??= (async () => {
    const lib = await import(/* @vite-ignore */ PYODIDE + 'pyodide.mjs');
    const py: PyodideApi = await lib.loadPyodide({ indexURL: PYODIDE });
    py.FS.writeFile('ats_check.py', atsCheckPy);
    py.FS.writeFile('analyze.py', analyzePy);
    py.FS.writeFile('build_pdf.py', buildPdfPy);
    py.runPython(`
import json, sys
sys.path.insert(0, ".")
import analyze, build_pdf

def run_analyze(path, job, items):
    return json.dumps(analyze.analyze(path, job, json.loads(items)), ensure_ascii=False)

def run_md_to_html(md, font):
    return build_pdf.md_to_html(md, 'Ad_Soyad_CV', float(font), justify=True)
`);
    return py;
  })().catch((e) => {
    pythonReady = undefined;
    throw e;
  });
  return pythonReady;
}

function pypdf(py: PyodideApi): Promise<void> {
  pypdfReady ??= (async () => {
    await py.loadPackage('micropip');
    await py.runPythonAsync('import micropip\nawait micropip.install("pypdf==5.1.0")');
  })().catch((e) => {
    pypdfReady = undefined;
    throw e;
  });
  return pypdfReady;
}

// Kullanıcı analiz alanına yöneldiğinde Pyodide'ı önceden indirir; ilk "Analiz et" beklemesi kısalır.
export function warmUpPython(): void {
  python().catch(() => {});
}

export interface PythonInput {
  ext: 'pdf' | 'docx' | 'md' | 'txt';
  data: Uint8Array | string;
  jobText: string;
  pdfItems: PdfTextItemTuple[];
}

export async function analyzeWithPython({ ext, data, jobText, pdfItems }: PythonInput): Promise<AnalysisResult> {
  const py = await python();
  if (ext === 'pdf') await pypdf(py);
  const path = `cv.${ext}`;
  py.FS.writeFile(path, data);
  const run = py.globals.get('run_analyze');
  try {
    const r = JSON.parse(run(path, jobText.trim(), JSON.stringify(pdfItems)));
    return {
      ...r,
      findings: r.findings.map((f: object, i: number) => ({ id: `f-${i + 1}`, ...f })),
      privacy: r.privacy.map((p: { label: string }) => ({ key: p.label, ...p })),
      wordCount: r.lines.join(' ').split(/\s+/).filter(Boolean).length,
    };
  } finally {
    run.destroy();
    py.FS.unlink(path);
  }
}

// Markdown CV'den yazdırmaya hazır HTML üretir (tools/build_pdf.py).
export async function mdToHtml(md: string, fontSize: number): Promise<string> {
  const py = await python();
  const run = py.globals.get('run_md_to_html');
  try {
    return run(md, String(fontSize));
  } finally {
    run.destroy();
  }
}

export function formatAnalysisError(err: unknown, mode: 'single' | 'compare' = 'single'): string {
  const raw = err instanceof Error ? err.message : String(err);
  const tail = raw.trim().split('\n').pop() ?? raw;
  const lower = raw.toLowerCase();

  if (
    lower.includes('en fazla 10 mb') ||
    lower.includes('çok büyük') ||
    lower.includes('desteklenen formatlar')
  ) {
    return tail;
  }

  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('load failed') ||
    lower.includes('dynamically imported module') ||
    lower.includes('err_name_not_resolved') ||
    lower.includes('micropip')
  ) {
    return 'Analiz motoru (jsDelivr/PyPI) indirilemedi. İnternet bağlantını veya kurumsal ağ engelini kontrol edip tekrar dene.';
  }

  const prefix =
    mode === 'compare'
      ? 'Karşılaştırma yapılamadı: dosyalardan biri bozuk veya şifreli olabilir.'
      : 'Analiz yapılamadı: dosya bozuk veya şifreli olabilir.';
  return tail ? `${prefix} ${tail}` : prefix;
}
