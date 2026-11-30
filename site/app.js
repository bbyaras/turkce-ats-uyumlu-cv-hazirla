// Analiz, repodaki Python araçlarıyla (Pyodide) yapılır; kurallar JS'te tekrarlanmaz.
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/";
const MARKED = "https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js";
const MAX_PAGES = 5;  // Röntgen'de çizilen sayfa sayısı
const KINDS = { ozet: "Özet", deneyim: "Deneyim", egitim: "Eğitim", yetenek: "Yetenekler", sertifika: "Sertifikalar",
                proje: "Projeler", dil: "Diller", referans: "Referanslar", diger: "Diğer" };

const $ = (id) => document.getElementById(id);
const scripts = {};
let pythonReady, pypdfReady, pdfjsReady;
let generation = 0;  // girdi değişince süren analizin sonucu atılır

// CV'den gelen metin yalnızca textContent ile yazılır.
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null));
  return node;
}

function loadScript(src) {
  scripts[src] ??= new Promise((resolve, reject) => {
    const s = el("script", { src });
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
    for (const name of ["ats_check.py", "build_pdf.py", "analyze.py"]) py.FS.writeFile(name, await fetchText("tools/" + name));
    py.runPython(`
import json, sys
sys.path.insert(0, ".")
import analyze, build_pdf

def run_analyze(cv, job, items):
    return json.dumps(analyze.analyze(cv, job, json.loads(items)), ensure_ascii=False)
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

function pdfjs() {
  pdfjsReady ??= import(PDFJS + "pdf.min.mjs").then((lib) => {
    lib.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.mjs";
    return lib;
  }).catch((e) => { pdfjsReady = undefined; throw e; });
  return pdfjsReady;
}

// PDF'i sayfa sayfa çizer; metin parçalarının konumunu sütun kontrolü ve okuma sırası için toplar.
async function renderPdf(bytes) {
  const lib = await pdfjs();
  const task = lib.getDocument({ data: bytes, isEvalSupported: false });
  const items = [], views = [];
  try {
    const doc = await task.promise;
    for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n++) {
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 1.5 });
      const canvas = el("canvas", { width: viewport.width, height: viewport.height });
      await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
      const texts = (await page.getTextContent()).items.filter((i) => i.str?.trim());
      for (const t of texts) items.push([n, t.transform[4], t.transform[5], t.width, base.width, t.str]);
      views.push(el("div", { className: "page" }, canvas, orderOverlay(texts, viewport)));
    }
    return { items, views, total: doc.numPages };
  } finally {
    await task.destroy();
  }
}

// Dosyadaki metin akışı sırasıyla satır başlarını numaralayıp çizgiyle birleştirir.
function orderOverlay(texts, viewport) {
  const points = [];
  let prev;
  for (const t of texts) {
    const [x, y] = [t.transform[4], t.transform[5]];
    const sameRun = prev && Math.abs(y - prev.y) < 3 && x >= prev.end - 2 && x - prev.end < 25;
    if (!sameRun) points.push(viewport.convertToViewportPoint(x, y + 3));
    prev = { y, end: x + t.width };
  }
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", `0 0 ${viewport.width} ${viewport.height}`);
  const add = (tag, attrs, text) => {
    const node = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (text) node.textContent = text;
    svg.append(node);
  };
  add("polyline", { points: points.map((p) => p.join(",")).join(" "), pathLength: 1 });
  points.forEach(([x, y], i) => {
    const style = `--delay: ${(2.5 * i / points.length).toFixed(2)}s`;  // çizgiyle birlikte ilerler
    add("circle", { cx: x - 12, cy: y, r: 10, style });
    add("text", { x: x - 12, y: y + 4, style }, String(i + 1));
  });
  return svg;
}

function lineLinks(lines) {
  if (!lines.length) return null;
  const box = el("span", { className: "refs" }, "Satır: ");
  for (const n of lines.slice(0, 12)) box.append(el("button", { type: "button", textContent: n, onclick: () => showLine(n) }));
  if (lines.length > 12) box.append(`+${lines.length - 12}`);
  return box;
}

function showLine(n) {
  showTab("xray");
  const li = $("lines").children[n - 1];
  if (!li) return;
  li.scrollIntoView({ block: "center" });
  li.classList.remove("flash");
  void li.offsetWidth;  // animasyonu yeniden başlat
  li.classList.add("flash");
}

function showTab(name) {
  for (const b of document.querySelectorAll("[data-tab]")) {
    const on = b.dataset.tab === name;
    b.setAttribute("aria-selected", on);
    $("tab-" + b.dataset.tab).hidden = !on;
  }
}

let scoreFrame;

// Puan halkasını ve kategori çubuklarını sıfırdan hedef değere doldurur.
function animateScores(total, bars) {
  cancelAnimationFrame(scoreFrame);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let start;
  const step = (now) => {
    start ??= now;
    const done = still ? 1 : Math.min(1, (now - start) / 1100);
    const eased = 1 - (1 - done) ** 3;
    $("score").textContent = Math.round(total * eased);
    $("score-ring").style.setProperty("--value", total * eased);
    for (const { meter, label, value } of bars) {
      meter.value = value * eased;
      label.textContent = Math.round(value * eased);
    }
    if (done < 1) scoreFrame = requestAnimationFrame(step);
  };
  scoreFrame = requestAnimationFrame(step);
}

function renderSummary(r) {
  const tone = (s) => (s >= 80 ? "pass" : s >= 50 ? "risk" : "fail");
  $("score-ring").className = tone(r.score);
  const critical = r.findings.filter((f) => f.severity === "critical").length;
  $("score-note").textContent =
    (r.capped ? `Kritik sorun olduğu için puan ${r.score} ile sınırlandı (sınırsız hesap: ${r.uncapped}). ` : "") +
    (critical ? `${critical} kritik, ` : "Kritik sorun yok, ") +
    `${r.findings.length - critical} küçük bulgu. İlan eşleşmesi bu puana dahil değil.`;
  const bars = r.categories.map((c) => ({
    name: `${c.label} (%${c.weight})`, value: c.score,
    meter: el("meter", { min: 0, max: 100, low: 50, high: 80, optimum: 100, value: 0 }),
    label: el("b", { textContent: 0 }),
  }));
  $("bars").replaceChildren(...bars.map((b) => el("div", { className: "bar" },
    el("span", { textContent: b.name }), b.meter, b.label)));
  animateScores(r.score, bars);
}

function renderFindings(r) {
  const panel = $("tab-findings");
  panel.replaceChildren();
  if (!r.findings.length) panel.append(el("p", { textContent: "Bu kurallara göre sorun bulunamadı. Yazım ve içerik doğruluğunu yine de kendin kontrol et." }));
  for (const c of r.categories) {
    const list = r.findings.filter((f) => f.category === c.key);
    if (!list.length) continue;
    panel.append(el("h3", { textContent: `${c.label}: ${c.score}/100` }));
    for (const f of list) {
      panel.append(el("article", { className: "card finding " + f.severity },
        el("p", {}, el("span", { className: "tag", textContent: f.severity === "critical" ? "Kritik" : "Küçük" }),
          el("strong", { textContent: f.message }),
          el("span", { className: "points", textContent: `−${f.points}` })),
        f.fix ? el("p", { textContent: f.fix }) : null,
        lineLinks(f.lines)));
    }
  }
}

function chips(words, className) {
  return el("p", { className: "chips " + className }, ...(words.length ? words.map((w) => el("span", { textContent: w })) : ["-"]));
}

function renderJob(r, hasJob) {
  const panel = $("tab-job");
  const j = r.job;
  if (!j) {
    panel.replaceChildren(el("p", { textContent: hasJob
      ? "Eşleşme hesaplanamadı: CV okunamadı veya ilanda anlamlı anahtar kelime yok."
      : "İlan metni eklemedin. Yukarıya yapıştırıp yeniden analiz et." }));
    return;
  }
  panel.replaceChildren(
    el("h3", { textContent: `Anahtar kelime eşleşmesi: %${j.percent} (${j.found.length}/${j.found.length + j.missing.length})` }),
    el("p", { className: "note", textContent: "Yalnızca kelime kökü karşılaştırmasıdır (uzun kelimelerin ilk 5 harfi); yanlış eşleşme olabilir ve uygunluğunu ölçmez." }),
    el("h4", { textContent: "CV'de bulunan" }), chips(j.found, "ok"),
    el("h4", { textContent: "CV'de bulunmayan" }), chips(j.missing, "no"),
    el("p", { textContent: "Eksik kelimeleri yalnızca gerçekten sahipsen ekle." }));
  if (j.echoes.length) {
    panel.append(el("h4", { textContent: "İlandan kopyalanmış görünen ifadeler" }),
      el("ul", {}, ...j.echoes.map((t) => el("li", { textContent: t }))));
  }
}

function renderPrivacy(r) {
  const panel = $("tab-privacy");
  panel.replaceChildren(el("p", { className: "note", textContent: "CV'ni paylaşmadan önce gözden geçir. Bu tarama puanı etkilemez, her kişisel bilgiyi yakalayamaz ve fotoğrafı her dosya türünde algılayamaz." }));
  if (!r.privacy.length) panel.append(el("p", { textContent: "Taranan türlerde (TC kimlik no, IBAN, doğum bilgisi, medeni hal, açık adres, referans iletişimi) bulgu yok." }));
  for (const p of r.privacy) {
    panel.append(el("article", { className: "card finding" },
      el("p", {}, el("strong", { textContent: p.label + (p.sample ? ` (${p.sample})` : "") })),
      el("p", { textContent: p.advice }),
      lineLinks(p.lines)));
  }
}

function renderXray(r, pdf, ext) {
  $("original-pane").hidden = !pdf;
  $("xray").classList.toggle("single", !pdf);
  $("pages").replaceChildren(...(pdf?.views ?? []));
  let note = "Sağdaki metin, bu aracın dosyandan çıkardığı metindir. Her ATS farklı okuyabilir; eksik, birleşik veya sırası bozuk satır arıyorsan buraya bak.";
  if (pdf) note += " Soldaki numaralar PDF'in içindeki metin akışı sırasını gösterir; çizgi yukarı veya yana sıçrıyorsa sağdaki metni kontrol et.";
  if (pdf && pdf.total > MAX_PAGES) note += ` Yalnızca ilk ${MAX_PAGES} sayfa çizildi.`;
  if (ext === "pdf" && !pdf) note += " PDF görüntüsü hazırlanamadı; okuma sırası ve sütun kontrolü yapılamadı.";
  if (ext === "docx") note += " DOCX için sayfa görüntüsü ve sütun kontrolü yoktur.";
  $("xray-note").textContent = note;

  const f = r.fields;
  const row = (name, value) => [el("dt", { textContent: name }),
    el("dd", { textContent: value || "Bulunamadı", className: value ? "" : "missing" })];
  $("fields").replaceChildren(
    ...row("Ad soyad", f.name), ...row("E-posta", f.email), ...row("Telefon", f.phone),
    ...row("Bağlantılar", f.links.join(", ")),
    ...row("Bölümler", f.sections.map((s) => KINDS[s.kind]).join(", ")),
    ...row("Deneyim kayıtları", f.experiences.map((x) => `${x.title || "(unvan okunamadı)"} · ${x.date}`).join("\n")));

  const flagged = new Set(r.findings.flatMap((x) => x.lines));
  const privacy = new Set(r.privacy.flatMap((x) => x.lines));
  const starts = new Map(f.sections.map((s) => [s.start, KINDS[s.kind]]));
  $("lines").replaceChildren(...r.lines.map((text, i) => {
    const li = el("li", {}, el("span", { textContent: text }));
    if (starts.has(i + 1)) { li.className = "section"; li.append(el("span", { className: "tag", textContent: starts.get(i + 1) })); }
    if (flagged.has(i + 1)) li.classList.add("flagged");
    if (privacy.has(i + 1)) li.classList.add("private");
    return li;
  }));
}

function reset() {
  generation++;
  $("result").hidden = true;
  $("status").textContent = "";
}

async function check() {
  const file = $("cv-file").files[0];
  const text = $("cv-text").value.trim();
  if (!file && !text) { $("status").textContent = "Önce CV dosyası seç veya metni yapıştır."; return; }
  const ext = file ? file.name.split(".").pop().toLowerCase() : "md";
  if (!["pdf", "docx", "md", "txt"].includes(ext)) { $("status").textContent = "Desteklenen formatlar: PDF, DOCX, MD, TXT."; return; }

  reset();
  const mine = generation;
  $("check").disabled = true;
  $("status").classList.add("busy");
  $("status").textContent = "Hazırlanıyor…";
  try {
    const py = await python();
    if (ext === "pdf") await pypdf(py);
    const bytes = file ? new Uint8Array(await file.arrayBuffer()) : null;
    let pdf = null;
    if (ext === "pdf") {
      try { pdf = await renderPdf(bytes.slice()); }  // pdf.js tamponu devraldığı için kopya
      catch (e) { console.error(e); }
    }
    if (mine !== generation) return;
    py.FS.writeFile("cv." + ext, bytes ?? text);
    const job = $("job-text").value.trim();
    const run = py.globals.get("run_analyze");
    let r;
    try { r = JSON.parse(run("cv." + ext, job, JSON.stringify(pdf?.items ?? []))); }
    finally { run.destroy(); py.FS.unlink("cv." + ext); }

    renderSummary(r);
    renderXray(r, pdf, ext);
    renderFindings(r);
    renderJob(r, Boolean(job));
    renderPrivacy(r);
    document.querySelector('[data-tab="findings"]').textContent = `Bulgular (${r.findings.length})`;
    document.querySelector('[data-tab="privacy"]').textContent = `Gizlilik (${r.privacy.length})`;
    $("result").hidden = false;
    showTab("xray");
    $("status").textContent = file ? `Analiz edilen: ${file.name}` : "Analiz edilen: yapıştırılan metin";
    $("result").scrollIntoView({ behavior: "smooth" });
  } catch (e) {
    console.error(e);
    if (mine === generation) $("status").textContent = "Analiz yapılamadı: dosya bozuk veya şifreli olabilir ya da kütüphaneler indirilemedi. " + String(e.message).trim().split("\n").pop();
  } finally {
    $("check").disabled = false;
    $("status").classList.remove("busy");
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

async function readInto(file, target) {
  if (file && /\.(md|txt)$/i.test(file.name)) $(target).value = await file.text();
}

function fileChosen() {
  const file = $("cv-file").files[0];
  reset();
  $("cv-text").value = "";  // dosya seçilince eski metin PDF'e karışmasın
  $("drop-title").textContent = file ? file.name : "CV dosyanı buraya bırak";
  readInto(file, "cv-text").catch((e) => { $("status").textContent = "Dosya okunamadı. " + e.message; });
}

function clearFile() {
  $("cv-file").value = "";
  $("drop-title").textContent = "CV dosyanı buraya bırak";
}

$("check").onclick = check;
$("print").onclick = printPdf;
$("cv-file").onchange = fileChosen;
$("cv-text").oninput = () => { reset(); clearFile(); };  // elle yazılan metin dosyanın önüne geçer
$("job-text").oninput = reset;
$("job-file").onchange = async (e) => { reset(); await readInto(e.target.files[0], "job-text"); };
$("order").onchange = (e) => $("pages").classList.toggle("no-order", !e.target.checked);
for (const b of document.querySelectorAll("[data-tab]")) b.onclick = () => showTab(b.dataset.tab);

// Bırakılan dosya sayfanın tarayıcıda açılmasına yol açmasın.
for (const type of ["dragover", "drop"]) addEventListener(type, (e) => e.preventDefault());
$("drop").ondragover = () => $("drop").classList.add("over");
$("drop").ondragleave = () => $("drop").classList.remove("over");
$("drop").ondrop = (e) => {
  $("drop").classList.remove("over");
  if (!e.dataTransfer.files.length) return;
  $("cv-file").files = e.dataTransfer.files;
  fileChosen();
};

$("sample").onclick = async () => {
  try {
    reset();
    clearFile();
    $("cv-text").value = await fetchText("templates/cv-tr.md");
    $("job-text").value = await fetchText("examples/ilan.txt");
    await check();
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
function showRoute() {
  route().catch((e) => console.error(e));
}
addEventListener("hashchange", showRoute);
showRoute();
