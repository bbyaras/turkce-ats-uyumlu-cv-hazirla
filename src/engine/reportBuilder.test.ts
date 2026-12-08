import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAnalysisReportHtml,
  buildReportFilename,
  maskEmail,
  maskPhone,
} from './reportBuilder';
import { evaluateCvStructure } from './structureScore';
import { generateProTips } from './proTips';
import type { AnalysisResult } from './types';

function makeSampleResult(): AnalysisResult {
  return {
    score: 84,
    uncapped: 84,
    capped: false,
    categories: [
      { key: 'okunabilirlik', label: 'Okunabilirlik', weight: 40, score: 90 },
      { key: 'yapi', label: 'Yapı', weight: 30, score: 85 },
      { key: 'icerik', label: 'İçerik gücü', weight: 30, score: 75 },
    ],
    findings: [
      {
        id: 'f-1',
        category: 'icerik',
        severity: 'minor',
        message: 'Klişe ifadeler: dinamik.',
        fix: 'Somut proje örneği yaz.',
        points: 5,
        lines: [12],
      },
    ],
    job: {
      percent: 72,
      found: ['python', 'postgresql'],
      missing: ['kubernetes'],
      echoes: [],
    },
    privacy: [
      {
        key: 'Doğum bilgisi',
        label: 'Doğum bilgisi',
        advice: 'İlan istemiyorsa çıkar.',
        lines: [3],
        sample: '1994',
      },
    ],
    pages: 1,
    lines: ['Ayşe Yılmaz', 'ayse.yilmaz@eposta.com'],
    fields: {
      name: 'Ayşe Yılmaz',
      email: 'ayse.yilmaz@eposta.com',
      phone: '+90 532 111 22 44',
      links: ['linkedin.com/in/ayse'],
      sections: [
        { kind: 'deneyim', title: 'İş Deneyimi', start: 5, end: 15 },
        { kind: 'egitim', title: 'Eğitim', start: 17, end: 22 },
        { kind: 'yetenek', title: 'Yetenekler', start: 24, end: 28 },
      ],
      experiences: [{ title: 'Yazılım Mühendisi', date: '2022 - Günümüz', line: 6, titleLine: null }],
    },
    wordCount: 210,
  };
}

test('buildAnalysisReportHtml renders all selected sections and escapes untrusted HTML safely', () => {
  const result = makeSampleResult();
  result.fields.name = '<script>alert("xss")</script> Ayşe';
  const structure = evaluateCvStructure(result);
  const proTips = generateProTips(result, { hasJobInput: true, fileExt: 'pdf' });

  const html = buildAnalysisReportHtml({
    result,
    structure,
    proTips,
    sourceLabel: 'ayse_cv_<test>.pdf',
    generatedAt: new Date('2026-12-02T12:00:00Z'),
  });

  assert.match(html, /<!doctype html>/i);
  assert.match(html, /Tahmini Hazırlık Puanı/);
  assert.match(html, /Bölüm ve Başlık Yapısı/);
  assert.match(html, /Pro İpuçları/);
  assert.match(html, /Detaylı Bulgular/);
  assert.match(html, /İlan Anahtar Kelime Eşleşmesi/);
  assert.match(html, /Gizlilik Taraması/);
  assert.match(html, /kubernetes/);
  // Raw script tags must be escaped
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /&lt;script&gt;alert/);
});

test('buildAnalysisReportHtml respects section toggles and masks personal info when requested', () => {
  const result = makeSampleResult();
  const structure = evaluateCvStructure(result);
  const proTips = generateProTips(result, { hasJobInput: true, fileExt: 'pdf' });

  const html = buildAnalysisReportHtml({
    result,
    structure,
    proTips,
    sourceLabel: 'ayse_cv.pdf',
    options: {
      includeFindings: false,
      includeProTips: false,
      includeJobMatch: false,
      maskPersonalInfo: true,
    },
  });

  assert.doesNotMatch(html, /<h2>Detaylı Bulgular<\/h2>/);
  assert.doesNotMatch(html, /<h2>Pro İpuçları/);
  assert.doesNotMatch(html, /<h2>İlan Anahtar Kelime Eşleşmesi<\/h2>/);
  assert.doesNotMatch(html, /ayse\.yilmaz@eposta\.com/);
  assert.doesNotMatch(html, /\+90 532 111 22 44/);
  assert.match(html, /a\*\*\*\*\*@eposta\.com/);
  assert.match(html, /\(maskelendi\)/);
});

test('maskEmail, maskPhone, and buildReportFilename sanitize values deterministically', () => {
  assert.equal(maskEmail('berk@example.com'), 'b***@example.com');
  assert.match(maskPhone('+90 555 123 45 67'), /\+90.*\*\*\*.*67/);
  assert.equal(
    buildReportFilename('Özgeçmiş Şablonu (2026).pdf', 'pdf', new Date('2026-12-02T12:00:00Z')),
    'cv-rontgeni-ozgecmis-sablonu-2026-2026-12-02.pdf',
  );
});
