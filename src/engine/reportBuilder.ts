import { KIND_LABELS, type AnalysisResult } from './types';
import type { ProTip } from './proTips';
import type { StructureEvaluation } from './structureScore';

export interface ReportSectionOptions {
  includeStructure: boolean;
  includeProTips: boolean;
  includeFindings: boolean;
  includeJobMatch: boolean;
  includePrivacy: boolean;
  includeParsedFields: boolean;
  maskPersonalInfo: boolean;
}

export const DEFAULT_REPORT_OPTIONS: ReportSectionOptions = {
  includeStructure: true,
  includeProTips: true,
  includeFindings: true,
  includeJobMatch: true,
  includePrivacy: true,
  includeParsedFields: true,
  maskPersonalInfo: false,
};

export interface BuildReportInput {
  result: AnalysisResult;
  structure: StructureEvaluation;
  proTips: ProTip[];
  sourceLabel: string;
  generatedAt?: Date;
  options?: Partial<ReportSectionOptions>;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function maskEmail(email: string): string {
  const atIdx = email.indexOf('@');
  if (atIdx <= 1) return '***@***';
  const local = email.slice(0, atIdx);
  const domain = email.slice(atIdx + 1);
  return `${local[0]}${'*'.repeat(Math.min(5, Math.max(2, local.length - 1)))}@${domain}`;
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '***';
  const last2 = digits.slice(-2);
  const prefix = phone.trim().startsWith('+') ? phone.trim().slice(0, 4) : phone.trim().slice(0, 2);
  return `${prefix} *** ** ${last2}`;
}

export function buildReportFilename(sourceLabel: string, ext: 'pdf' | 'html', date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const base = sourceLabel
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const slug = base || 'cv';
  return `cv-rontgeni-${slug}-${yyyy}-${mm}-${dd}.${ext}`;
}

function scoreColor(score: number): string {
  if (score >= 80) return '#0F766E';
  if (score >= 50) return '#C26D2D';
  return '#BE123C';
}

function scoreLabel(score: number): string {
  if (score >= 80) return 'Güçlü ATS Uyumu';
  if (score >= 50) return 'İyileştirilebilir';
  return 'Kritik Sorun Var';
}

function formatDateTr(date: Date): string {
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function renderScoreRingSvg(score: number): string {
  const color = scoreColor(score);
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (circumference * Math.max(0, Math.min(100, score))) / 100;
  return `
    <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true">
      <circle cx="48" cy="48" r="${radius}" fill="none" stroke="#EBE7DD" stroke-width="8" />
      <circle
        cx="48" cy="48" r="${radius}" fill="none"
        stroke="${color}" stroke-width="8" stroke-linecap="round"
        stroke-dasharray="${circumference.toFixed(2)}"
        stroke-dashoffset="${offset.toFixed(2)}"
        transform="rotate(-90 48 48)"
      />
      <text x="48" y="48" text-anchor="middle" dominant-baseline="central" font-family="ui-monospace, Menlo, monospace" font-size="22" font-weight="700" fill="#0C2127">${score}</text>
      <text x="48" y="66" text-anchor="middle" font-family="ui-monospace, Menlo, monospace" font-size="9" fill="#78716C">/100</text>
    </svg>`;
}

function renderStructureGaugeSvg(structure: StructureEvaluation): string {
  const color = scoreColor(structure.score);
  const cx = 80;
  const cy = 72;
  const r = 56;
  const clamped = Math.max(0, Math.min(100, structure.score));
  const arcLen = Math.PI * r;
  const offset = arcLen * (1 - clamped / 100);
  const angle = Math.PI * (1 - clamped / 100);
  const dotX = (cx + r * Math.cos(angle)).toFixed(2);
  const dotY = (cy - r * Math.sin(angle)).toFixed(2);
  const d = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;

  return `
    <svg width="160" height="92" viewBox="0 0 160 92" aria-hidden="true">
      <path d="${d}" fill="none" stroke="#E6E1D6" stroke-width="9" stroke-linecap="round" />
      <path d="${d}" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round"
        stroke-dasharray="${arcLen.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" />
      <circle cx="${dotX}" cy="${dotY}" r="5.5" fill="#FFFFFF" stroke="${color}" stroke-width="2" />
      <text x="${cx}" y="58" text-anchor="middle" font-family="ui-monospace, Menlo, monospace" font-size="22" font-weight="700" fill="#0C2127">${clamped}</text>
      <text x="${cx}" y="72" text-anchor="middle" font-family="ui-monospace, Menlo, monospace" font-size="9" fill="#78716C">/100 yapı</text>
    </svg>`;
}

export function buildAnalysisReportHtml(input: BuildReportInput): string {
  const { result, structure, proTips, sourceLabel } = input;
  const generatedAt = input.generatedAt ?? new Date();
  const opts: ReportSectionOptions = { ...DEFAULT_REPORT_OPTIONS, ...input.options };

  const titleSlug = buildReportFilename(sourceLabel, 'pdf', generatedAt).replace(/\.pdf$/, '');
  const criticalCount = result.findings.filter((f) => f.severity === 'critical').length;
  const minorCount = result.findings.length - criticalCount;

  const displayEmail = result.fields.email
    ? opts.maskPersonalInfo
      ? maskEmail(result.fields.email)
      : result.fields.email
    : 'Bulunamadı';

  const displayPhone = result.fields.phone
    ? opts.maskPersonalInfo
      ? maskPhone(result.fields.phone)
      : result.fields.phone
    : 'Bulunamadı';

  const categoriesHtml = result.categories
    .map((cat) => {
      const barColor = scoreColor(cat.score);
      return `
        <div class="cat-box">
          <div class="cat-head">
            <span>${escapeHtml(cat.label)} <span class="muted">(%${cat.weight})</span></span>
            <strong class="mono" style="color:${barColor}">${cat.score}</strong>
          </div>
          <div class="bar-track">
            <div class="bar-fill" style="width:${Math.max(0, Math.min(100, cat.score))}%;background:${barColor}"></div>
          </div>
        </div>`;
    })
    .join('');

  const structureHtml = opts.includeStructure
    ? `
      <section class="section">
        <div class="section-head">
          <h2>Bölüm ve Başlık Yapısı</h2>
          <span class="mono muted">${structure.detectedHeadingCount} başlık · ${structure.coreFoundCount}/${structure.coreTotalCount} temel bölüm</span>
        </div>
        <div class="structure-grid">
          <div class="gauge-box">
            ${renderStructureGaugeSvg(structure)}
            <div class="gauge-caption" style="color:${scoreColor(structure.score)}">${escapeHtml(structure.bandLabel)}</div>
          </div>
          <div class="structure-list">
            <p class="lead">${escapeHtml(structure.summary)}</p>
            <table class="data-table">
              <thead>
                <tr>
                  <th>Standart Bölüm</th>
                  <th>Durum</th>
                  <th>Okunan Başlık</th>
                  <th class="num">Satır</th>
                </tr>
              </thead>
              <tbody>
                ${structure.sections
                  .map(
                    (sec) => `
                  <tr>
                    <td><strong>${escapeHtml(sec.label)}</strong></td>
                    <td><span class="tag ${sec.found ? 'tag-ok' : sec.required ? 'tag-bad' : 'tag-muted'}">${
                      sec.found ? 'Bulundu' : sec.required ? 'Eksik (Temel)' : 'Bulunmadı'
                    }</span></td>
                    <td>${sec.detectedTitle ? escapeHtml(sec.detectedTitle) : '<span class="muted">—</span>'}</td>
                    <td class="num mono">${sec.line !== null ? sec.line : '—'}</td>
                  </tr>`,
                  )
                  .join('')}
              </tbody>
            </table>
            ${
              structure.headingIssues.length > 0
                ? `<p class="callout callout-warn"><strong>Yapı netliği uyarısı:</strong> ${escapeHtml(
                    structure.headingIssues.join(' · '),
                  )}.</p>`
                : ''
            }
          </div>
        </div>
      </section>`
    : '';

  const proTipsHtml =
    opts.includeProTips && proTips.length > 0
      ? `
      <section class="section">
        <div class="section-head">
          <h2>Pro İpuçları (Öncelikli Aksiyonlar)</h2>
          <span class="mono muted">${proTips.length} öneri</span>
        </div>
        <div class="tips-grid">
          ${proTips
            .map((tip) => {
              const priClass =
                tip.priority === 'urgent'
                  ? 'pri-urgent'
                  : tip.priority === 'high'
                    ? 'pri-high'
                    : 'pri-polish';
              const priText =
                tip.priority === 'urgent'
                  ? 'Kritik engel'
                  : tip.priority === 'high'
                    ? 'Yüksek etki'
                    : 'İnce ayar';
              return `
                <article class="tip-card ${priClass}">
                  <div class="tip-meta">
                    <span class="pri-label">${priText}</span>
                    <span>·</span>
                    <span>${escapeHtml(tip.categoryLabel)}</span>
                    <span>·</span>
                    <span class="mono">${escapeHtml(tip.impact)}</span>
                  </div>
                  <h3>${escapeHtml(tip.title)}</h3>
                  <p>${escapeHtml(tip.action)}</p>
                  ${
                    tip.lines.length > 0
                      ? `<div class="tip-lines mono">İlgili satır: ${tip.lines.slice(0, 8).join(', ')}</div>`
                      : ''
                  }
                </article>`;
            })
            .join('')}
        </div>
      </section>`
      : '';

  const findingsHtml = opts.includeFindings
    ? `
      <section class="section">
        <div class="section-head">
          <h2>Detaylı Bulgular</h2>
          <span class="mono muted">${criticalCount} kritik · ${minorCount} küçük</span>
        </div>
        ${
          result.findings.length === 0
            ? `<p class="callout callout-ok">Bu kurallara göre yapısal veya okunabilirlik sorunu bulunamadı.</p>`
            : result.categories
                .map((cat) => {
                  const list = result.findings.filter((f) => f.category === cat.key);
                  if (list.length === 0) return '';
                  return `
                    <div class="finding-group">
                      <h3 class="group-title">${escapeHtml(cat.label)} <span class="mono muted">(${cat.score}/100)</span></h3>
                      ${list
                        .map(
                          (f) => `
                        <div class="finding-item">
                          <div class="finding-top">
                            <span class="tag ${f.severity === 'critical' ? 'tag-bad' : 'tag-warn'}">${
                              f.severity === 'critical' ? 'Kritik' : 'Küçük'
                            }</span>
                            <strong>${escapeHtml(f.message)}</strong>
                            <span class="mono muted right">−${f.points} puan</span>
                          </div>
                          ${f.fix ? `<p class="finding-fix">${escapeHtml(f.fix)}</p>` : ''}
                          ${
                            f.lines.length > 0
                              ? `<div class="finding-lines mono muted">Satırlar: ${f.lines.slice(0, 12).join(', ')}</div>`
                              : ''
                          }
                        </div>`,
                        )
                        .join('')}
                    </div>`;
                })
                .join('')
        }
      </section>`
    : '';

  const jobMatchHtml =
    opts.includeJobMatch && result.job
      ? `
      <section class="section">
        <div class="section-head">
          <h2>İlan Anahtar Kelime Eşleşmesi</h2>
          <span class="mono" style="color:${scoreColor(result.job.percent)};font-weight:700">%${result.job.percent} (${result.job.found.length}/${result.job.found.length + result.job.missing.length})</span>
        </div>
        <div class="bar-track" style="height:8px;margin-bottom:10px;">
          <div class="bar-fill" style="width:${result.job.percent}%;background:${scoreColor(result.job.percent)}"></div>
        </div>
        <div class="two-col">
          <div class="kw-panel">
            <h3>CV'de bulunan (${result.job.found.length})</h3>
            <p class="kw-list">${
              result.job.found.length > 0
                ? result.job.found.map((w) => `<span class="kw kw-ok">✓ ${escapeHtml(w)}</span>`).join(' ')
                : '<span class="muted">—</span>'
            }</p>
          </div>
          <div class="kw-panel">
            <h3>CV'de bulunmayan (${result.job.missing.length})</h3>
            <p class="kw-list">${
              result.job.missing.length > 0
                ? result.job.missing.map((w) => `<span class="kw kw-miss">${escapeHtml(w)}</span>`).join(' ')
                : '<span class="muted">Eksik terim yok</span>'
            }</p>
          </div>
        </div>
        ${
          result.job.echoes.length > 0
            ? `<p class="callout callout-warn"><strong>İlandan birebir görünen ifadeler:</strong> ${result.job.echoes
                .map((e) => `“${escapeHtml(e)}”`)
                .join(' · ')}</p>`
            : ''
        }
      </section>`
      : '';

  const privacyHtml = opts.includePrivacy
    ? `
      <section class="section">
        <div class="section-head">
          <h2>Gizlilik Taraması</h2>
          <span class="mono muted">${result.privacy.length} uyarı</span>
        </div>
        ${
          result.privacy.length === 0
            ? `<p class="callout callout-ok">Taranan türlerde (TC kimlik no, IBAN, doğum bilgisi, medeni hal, açık adres, referans iletişimi) kişisel veri uyarısı bulunmadı.</p>`
            : `<ul class="privacy-list">
                ${result.privacy
                  .map((p) => {
                    const samplePart =
                      p.sample && !opts.maskPersonalInfo
                        ? ` <span class="mono muted">(${escapeHtml(p.sample)})</span>`
                        : p.sample && opts.maskPersonalInfo
                          ? ' <span class="mono muted">(maskelendi)</span>'
                          : '';
                    return `<li><strong>${escapeHtml(p.label)}</strong>${samplePart} — ${escapeHtml(p.advice)}${
                      p.lines.length > 0 ? ` <span class="mono muted">[Satır: ${p.lines.join(', ')}]</span>` : ''
                    }</li>`;
                  })
                  .join('')}
              </ul>`
        }
      </section>`
    : '';

  const parsedFieldsHtml = opts.includeParsedFields
    ? `
      <section class="section">
        <div class="section-head">
          <h2>Yazılımın Okuduğu Temel Alanlar</h2>
          ${opts.maskPersonalInfo ? '<span class="tag tag-muted">İletişim maskeli</span>' : ''}
        </div>
        <div class="fields-grid">
          <div class="field-item"><span class="field-label">Ad Soyad</span><strong>${escapeHtml(result.fields.name || 'Bulunamadı')}</strong></div>
          <div class="field-item"><span class="field-label">E-posta</span><strong>${escapeHtml(displayEmail)}</strong></div>
          <div class="field-item"><span class="field-label">Telefon</span><strong>${escapeHtml(displayPhone)}</strong></div>
          <div class="field-item"><span class="field-label">Bölümler</span><strong>${
            result.fields.sections.length > 0
              ? escapeHtml(result.fields.sections.map((s) => KIND_LABELS[s.kind]).join(' · '))
              : 'Bulunamadı'
          }</strong></div>
          <div class="field-item field-wide"><span class="field-label">Bağlantılar</span><strong>${
            result.fields.links.length > 0
              ? escapeHtml(opts.maskPersonalInfo ? `${result.fields.links.length} bağlantı (gizlendi)` : result.fields.links.join(', '))
              : 'Bulunamadı'
          }</strong></div>
          <div class="field-item field-wide"><span class="field-label">Deneyim Kayıtları</span><strong>${
            result.fields.experiences.length > 0
              ? result.fields.experiences
                  .map((x) => `${escapeHtml(x.title || '(unvan okunamadı)')} · ${escapeHtml(x.date)}`)
                  .join('<br>')
              : 'Bulunamadı'
          }</strong></div>
        </div>
      </section>`
    : '';

  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(titleSlug)}</title>
<style>
  @page { size: A4; margin: 13mm 14mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 20px;
    background: #FFFFFF;
    color: #111C20;
    font-family: "DM Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
    font-size: 11px;
    line-height: 1.48;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .page { max-width: 760px; margin: 0 auto; }
  .mono { font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace; }
  .muted { color: #78716C; }
  h1, h2, h3 { margin: 0; color: #0C2127; font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif; }
  .masthead {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 16px;
    border-bottom: 2px solid #0C2127;
    padding-bottom: 10px;
    margin-bottom: 16px;
  }
  .brand { font-size: 18px; font-weight: 800; letter-spacing: -0.02em; }
  .brand span { color: #0F766E; }
  .brand-sub { font-size: 10.5px; color: #57534E; margin-top: 2px; }
  .meta-right { text-align: right; font-size: 10px; color: #57534E; }
  .meta-right strong { color: #0C2127; display: block; font-size: 11px; }

  .summary-card {
    display: flex;
    align-items: center;
    gap: 18px;
    border: 1px solid #DFD9CC;
    border-radius: 12px;
    background: #FAF8F4;
    padding: 14px 16px;
    margin-bottom: 16px;
    break-inside: avoid;
  }
  .summary-body { flex: 1; min-width: 0; }
  .summary-top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .summary-top h1 { font-size: 15px; font-weight: 700; }
  .tone-label { font-size: 11px; font-weight: 700; }
  .summary-note { margin: 4px 0 10px; font-size: 10.5px; color: #57534E; }
  .cat-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .cat-box { background: #FFFFFF; border: 1px solid #EAE5DA; border-radius: 8px; padding: 8px 10px; }
  .cat-head { display: flex; justify-content: space-between; font-size: 10px; margin-bottom: 5px; }
  .bar-track { height: 6px; background: #EAE5DA; border-radius: 99px; overflow: hidden; }
  .bar-fill { height: 100%; border-radius: 99px; }

  .section { margin-bottom: 16px; }
  .section-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    border-bottom: 1px solid #E5E0D5;
    padding-bottom: 5px;
    margin-bottom: 10px;
    break-after: avoid;
  }
  .section-head h2 { font-size: 13px; font-weight: 700; }
  .lead { margin: 0 0 8px; color: #44403C; font-size: 10.5px; }

  .structure-grid { display: flex; gap: 14px; align-items: flex-start; break-inside: avoid; }
  .gauge-box {
    width: 176px;
    flex-shrink: 0;
    border: 1px solid #EAE5DA;
    border-radius: 10px;
    background: #FAF8F4;
    padding: 8px 8px 10px;
    text-align: center;
  }
  .gauge-caption { font-size: 10.5px; font-weight: 700; margin-top: 2px; }
  .structure-list { flex: 1; min-width: 0; }

  .data-table { width: 100%; border-collapse: collapse; font-size: 10px; }
  .data-table th { text-align: left; font-weight: 600; color: #57534E; border-bottom: 1px solid #E5E0D5; padding: 4px 6px; }
  .data-table td { border-bottom: 1px solid #F1EDE4; padding: 5px 6px; vertical-align: middle; }
  .data-table .num { text-align: right; }

  .tag { display: inline-block; padding: 1px 6px; border-radius: 4px; font-size: 9.5px; font-weight: 600; }
  .tag-ok { background: #ECFDF5; color: #0F766E; border: 1px solid #A7F3D0; }
  .tag-warn { background: #FFFBEB; color: #B45309; border: 1px solid #FDE68A; }
  .tag-bad { background: #FFF1F2; color: #BE123C; border: 1px solid #FECDD3; }
  .tag-muted { background: #F5F5F4; color: #57534E; border: 1px solid #E7E5E4; }

  .tips-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
  .tip-card {
    border: 1px solid #EAE5DA;
    border-left-width: 3px;
    border-radius: 8px;
    background: #FAF8F4;
    padding: 8px 10px;
    break-inside: avoid;
  }
  .pri-urgent { border-left-color: #BE123C; }
  .pri-urgent .pri-label { color: #BE123C; font-weight: 700; }
  .pri-high { border-left-color: #C26D2D; }
  .pri-high .pri-label { color: #B45309; font-weight: 700; }
  .pri-polish { border-left-color: #0F766E; }
  .pri-polish .pri-label { color: #0F766E; font-weight: 700; }
  .tip-meta { display: flex; flex-wrap: wrap; gap: 4px; font-size: 9.5px; color: #57534E; margin-bottom: 3px; }
  .tip-card h3 { font-size: 11px; font-weight: 700; margin-bottom: 3px; }
  .tip-card p { margin: 0; font-size: 10px; color: #44403C; }
  .tip-lines { margin-top: 4px; font-size: 9.5px; color: #0F766E; }

  .finding-group { margin-bottom: 10px; }
  .group-title { font-size: 11.5px; font-weight: 700; margin: 0 0 5px; break-after: avoid; }
  .finding-item {
    border: 1px solid #EAE5DA;
    border-radius: 8px;
    padding: 7px 10px;
    margin-bottom: 6px;
    background: #FFFFFF;
    break-inside: avoid;
  }
  .finding-top { display: flex; align-items: baseline; gap: 6px; font-size: 10.5px; }
  .finding-top .right { margin-left: auto; font-size: 9.5px; white-space: nowrap; }
  .finding-fix { margin: 4px 0 0; font-size: 10px; color: #57534E; }
  .finding-lines { margin-top: 3px; font-size: 9.5px; }

  .two-col { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
  .kw-panel { border: 1px solid #EAE5DA; border-radius: 8px; padding: 8px 10px; background: #FAF8F4; break-inside: avoid; }
  .kw-panel h3 { font-size: 10.5px; margin-bottom: 6px; }
  .kw-list { margin: 0; display: flex; flex-wrap: wrap; gap: 4px; }
  .kw { display: inline-block; padding: 2px 6px; border-radius: 4px; font-family: ui-monospace, Menlo, monospace; font-size: 9.5px; }
  .kw-ok { background: #ECFDF5; color: #0F766E; border: 1px solid #A7F3D0; }
  .kw-miss { background: #FFFFFF; color: #44403C; border: 1px solid #DFD9CC; }

  .callout { padding: 8px 10px; border-radius: 8px; font-size: 10px; margin: 8px 0 0; break-inside: avoid; }
  .callout-ok { background: #ECFDF5; border: 1px solid #A7F3D0; color: #065F46; }
  .callout-warn { background: #FFFBEB; border: 1px solid #FDE68A; color: #78350F; }

  .privacy-list { margin: 0; padding-left: 16px; font-size: 10.5px; }
  .privacy-list li { margin-bottom: 4px; break-inside: avoid; }

  .fields-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
  .field-item { border: 1px solid #EAE5DA; border-radius: 8px; background: #FAF8F4; padding: 7px 10px; break-inside: avoid; }
  .field-wide { grid-column: span 2; }
  .field-label { display: block; font-size: 9.5px; color: #78716C; margin-bottom: 2px; }
  .field-item strong { font-size: 10.5px; font-weight: 600; color: #0C2127; word-break: break-word; }

  .report-footer {
    margin-top: 18px;
    padding-top: 8px;
    border-top: 1px solid #E5E0D5;
    font-size: 9.5px;
    color: #78716C;
    display: flex;
    justify-content: space-between;
    gap: 12px;
  }

  @media print {
    body { padding: 0; }
    .page { max-width: none; }
  }
</style>
</head>
<body>
  <div class="page">
    <header class="masthead">
      <div>
        <div class="brand">CV<span>Röntgeni</span></div>
        <div class="brand-sub">ATS Analiz ve Bulgu Özet Raporu</div>
      </div>
      <div class="meta-right">
        <strong>${escapeHtml(sourceLabel)}</strong>
        <span>${escapeHtml(formatDateTr(generatedAt))} · ${result.wordCount} kelime${
          result.pages !== null ? ` · ${result.pages} sayfa` : ''
        }</span>
      </div>
    </header>

    <section class="summary-card">
      ${renderScoreRingSvg(result.score)}
      <div class="summary-body">
        <div class="summary-top">
          <h1>Tahmini Hazırlık Puanı</h1>
          <span class="tone-label" style="color:${scoreColor(result.score)}">${escapeHtml(scoreLabel(result.score))}</span>
        </div>
        <p class="summary-note">
          ${
            result.capped
              ? `<strong style="color:#BE123C">Kritik sorun nedeniyle puan ${result.score} ile sınırlandı (sınırsız: ${result.uncapped}). </strong>`
              : ''
          }
          ${criticalCount > 0 ? `${criticalCount} kritik, ` : 'Kritik sorun yok, '}${minorCount} küçük bulgu. İlan eşleşmesi genel puana dahil değildir.
        </p>
        <div class="cat-grid">
          ${categoriesHtml}
        </div>
      </div>
    </section>

    ${structureHtml}
    ${proTipsHtml}
    ${findingsHtml}
    ${jobMatchHtml}
    ${privacyHtml}
    ${parsedFieldsHtml}

    <footer class="report-footer">
      <span>Bu rapor CV Röntgeni’nin açık kurallarına dayanan yerel bir tahmindir; geçiş veya mülakat garantisi vermez.</span>
      <span class="mono">Tarayıcıda üretildi</span>
    </footer>
  </div>
</body>
</html>`;
}
