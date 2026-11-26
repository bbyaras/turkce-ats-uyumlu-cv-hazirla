// Kontrol ve HTML üretimi, repodaki Python araçlarının kendisiyle (Pyodide) yapılır; kurallar JS'te tekrarlanmaz.
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
const MARKED = "https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js";

const $ = (id) => document.getElementById(id);
const scripts = {};
let pythonReady, pypdfReady;

function loadScript(src) {
  scripts[src] ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = resolve;
    s.onerror = () => { delete scripts[src]; s.remove(); reject(new Error("İndirilemedi: " + src)); };
    document.head.append(s);
  });
  return scripts[src];
}

async function fetchText(path) {
  const r = await fetch(path);
  if (!r.ok) throw new Error(`${path} okunamadı (${r.status})`);
  return r.text();
}

function python() {
  pythonReady ??= (async () => {
    await loadScript(PYODIDE + "pyodide.js");
    const py = await loadPyodide({ indexURL: PYODIDE });
    for (const name of ["ats_check.py", "build_pdf.py"]) py.FS.writeFile(name, await fetchText("tools/" + name));
    py.runPython(`
import contextlib, io, sys
sys.path.insert(0, ".")
import ats_check, build_pdf

class _Out(io.StringIO):
    def reconfigure(self, **kw): pass

def run_check(cv, job):
    out = _Out()
    sys.argv = ["ats_check.py", cv] + ([job] if job else [])
    with contextlib.redirect_stdout(out):
        try:
            ats_check.main()
        except SystemExit as e:
            print(e)
    return out.getvalue()
`);
    return py;
  })().catch((e) => { pythonReady = undefined; throw e; });
  return pythonReady;
}

function pypdf(py) {
  pypdfReady ??= (async () => {
    await py.loadPackage("micropip");
    await py.runPythonAsync('import micropip\nawait micropip.install("pypdf==5.1.0")');
  })().catch((e) => { pypdfReady = undefined; throw e; });
  return pypdfReady;
}

function showResult(text) {
  const verdict = text.match(/== ATS sonucu: (.+?) ==/)?.[1] ?? "";
  $("verdict").textContent = verdict ? "ATS sonucu: " + verdict : "Sonuç üretilemedi";
  $("verdict").className = verdict.startsWith("GEÇEMEZ") || !verdict ? "fail" : verdict.startsWith("RİSKLİ") ? "risk" : "pass";
  $("output").textContent = text.trim();
  $("result").hidden = false;
}

async function check() {
  const file = $("cv-file").files[0];
  const text = $("cv-text").value.trim();
  if (!file && !text) { $("status").textContent = "Önce CV dosyası seç veya metni yapıştır."; return; }
  const ext = file ? file.name.split(".").pop().toLowerCase() : "md";
  if (!["pdf", "docx", "md", "txt"].includes(ext)) { $("status").textContent = "Desteklenen formatlar: PDF, DOCX, MD, TXT."; return; }

  $("check").disabled = true;
  $("result").hidden = true;
  $("status").textContent = "Hazırlanıyor…";
  try {
    const py = await python();
    if (ext === "pdf") await pypdf(py);
    if (file) py.FS.writeFile("cv." + ext, new Uint8Array(await file.arrayBuffer()));
    else py.FS.writeFile("cv.md", text);
    const job = $("job-text").value.trim();
    if (job) py.FS.writeFile("ilan.txt", job);
    const run = py.globals.get("run_check");
    try { showResult(run("cv." + ext, job ? "ilan.txt" : "")); }
    finally { run.destroy(); py.FS.unlink("cv." + ext); }
    $("status").textContent = file ? `Kontrol edilen: ${file.name}` : "Kontrol edilen: yapıştırılan metin";
  } catch (e) {
    console.error(e);
    $("status").textContent = "Kontrol yapılamadı: dosya bozuk olabilir veya kütüphaneler indirilemedi. " + String(e.message).trim().split("\n").pop();
  } finally {
    $("check").disabled = false;
  }
}

async function printPdf() {
  const text = $("cv-text").value.trim();
  if (!text) { $("status").textContent = "PDF için CV metnini (Markdown) metin kutusuna yapıştır."; return; }
  $("print").disabled = true;
  $("status").textContent = "Hazırlanıyor…";
  try {
    const py = await python();
    const toHtml = py.runPython("lambda md, font: build_pdf.md_to_html(md, 'Ad_Soyad_CV', font)");
    const frame = $("printframe");
    frame.onload = () => { frame.contentWindow.focus(); frame.contentWindow.print(); };
    frame.srcdoc = toHtml(text, $("small").checked ? 10 : 11);  // md_to_html içeriği HTML-escape eder
    toHtml.destroy();
    $("status").textContent = "Yazdırma penceresinde \"PDF olarak kaydet\" seç.";
  } catch (e) {
    console.error(e);
    $("status").textContent = "PDF hazırlanamadı. " + e.message;
  } finally {
    $("print").disabled = false;
  }
}

async function readInto(input, target) {
  const f = input.files[0];
  if (f && /\.(md|txt)$/i.test(f.name)) $(target).value = await f.text();
}

$("check").onclick = check;
$("print").onclick = printPdf;
$("cv-file").onchange = (e) => {
  $("cv-text").value = "";  // dosya seçilince eski metin PDF'e karışmasın
  readInto(e.target, "cv-text");
};
$("cv-text").oninput = () => { $("cv-file").value = ""; };  // elle yazılan metin dosyanın önüne geçer
$("job-file").onchange = (e) => readInto(e.target, "job-text");
$("sample").onclick = async () => {
  try {
    $("cv-file").value = "";
    $("cv-text").value = await fetchText("templates/cv-tr.md");
    $("job-text").value = await fetchText("examples/ilan.txt");
    check();
  } catch (e) { $("status").textContent = e.message; }
};

async function route() {
  const sections = [...document.querySelectorAll("main > section")];
  const active = sections.find((s) => "#" + s.id === location.hash) ?? sections[0];
  for (const s of sections) s.hidden = s !== active;
  for (const a of document.querySelectorAll("nav a")) {
    if (a.hash === "#" + active.id) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  if (active.dataset.src && !active.dataset.loaded) {
    active.textContent = "Yükleniyor…";
    try {
      await loadScript(MARKED);
      active.innerHTML = marked.parse(await fetchText(active.dataset.src));  // yalnızca repodaki belgeler
      for (const box of active.querySelectorAll("input[type=checkbox]")) box.disabled = false;
      active.dataset.loaded = "1";
    } catch (e) { active.textContent = e.message; }
  }
}
addEventListener("hashchange", route);
route();
