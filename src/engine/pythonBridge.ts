// Analiz kuralları tools/*.py içinde tek yerde durur; tarayıcıda Pyodide ile çalıştırılır.
import analyzePy from '../../tools/analyze.py?raw';
import atsCheckPy from '../../tools/ats_check.py?raw';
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
    py.runPython(`
import json, sys
sys.path.insert(0, ".")
import analyze

def run_analyze(path, job, items):
    return json.dumps(analyze.analyze(path, job, json.loads(items)), ensure_ascii=False)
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

export interface PythonInput {
  ext: 'pdf' | 'docx' | 'md' | 'txt';
  data: Uint8Array | string;
  jobText: string;
  pdfItems: PdfTextItemTuple[];
}

let fileSeq = 0;

export async function analyzeWithPython({ ext, data, jobText, pdfItems }: PythonInput): Promise<AnalysisResult> {
  const py = await python();
  if (ext === 'pdf') await pypdf(py);
  const path = `cv_${++fileSeq}.${ext}`;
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
