import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateCvStructure } from './structureScore';
import type { AnalysisResult } from './types';

function makeResult(overrides: Partial<AnalysisResult> = {}): AnalysisResult {
  return {
    score: 90,
    uncapped: 90,
    capped: false,
    categories: [
      { key: 'okunabilirlik', label: 'Okunabilirlik', weight: 40, score: 95 },
      { key: 'yapi', label: 'Yapı', weight: 30, score: 90 },
      { key: 'icerik', label: 'İçerik gücü', weight: 30, score: 85 },
    ],
    findings: [],
    job: null,
    privacy: [],
    pages: 1,
    lines: [],
    fields: {
      name: 'Ad Soyad',
      email: 'ad@eposta.com',
      phone: '+90 555 111 22 33',
      links: [],
      sections: [],
      experiences: [],
    },
    wordCount: 250,
    ...overrides,
  };
}

test('evaluateCvStructure scores 100 when all standard sections and clean headings are present', () => {
  const res = makeResult({
    fields: {
      name: 'Ad Soyad',
      email: 'ad@eposta.com',
      phone: '+90 555 111 22 33',
      links: [],
      sections: [
        { kind: 'ozet', title: 'Özet', start: 4, end: 7 },
        { kind: 'deneyim', title: 'İş Deneyimi', start: 9, end: 20 },
        { kind: 'egitim', title: 'Eğitim', start: 22, end: 26 },
        { kind: 'yetenek', title: 'Yetenekler', start: 28, end: 32 },
        { kind: 'sertifika', title: 'Sertifikalar', start: 34, end: 38 },
      ],
      experiences: [],
    },
  });

  const evaluation = evaluateCvStructure(res);
  assert.equal(evaluation.score, 100);
  assert.equal(evaluation.band, 'strong');
  assert.equal(evaluation.coreFoundCount, 3);
  assert.equal(evaluation.detectedHeadingCount, 5);
  assert.equal(evaluation.headingIssues.length, 0);
});

test('evaluateCvStructure scores 0 and weak band when no standard headings are detected', () => {
  const res = makeResult();
  const evaluation = evaluateCvStructure(res);

  assert.equal(evaluation.score, 0);
  assert.equal(evaluation.band, 'weak');
  assert.equal(evaluation.coreFoundCount, 0);
  assert.equal(evaluation.sections.filter((s) => s.found).length, 0);
});

test('evaluateCvStructure handles partial sections and deducts for heading clarity issues', () => {
  const res = makeResult({
    findings: [
      {
        id: 'f-1',
        category: 'okunabilirlik',
        severity: 'minor',
        message: '2 satırda harfler ayrı ayrı okunuyor.',
        fix: 'Harf aralığını normale getir.',
        points: 15,
        lines: [5, 12],
      },
      {
        id: 'f-2',
        category: 'okunabilirlik',
        severity: 'critical',
        message: 'Sütunlu düzen olabilir (sayfa 1).',
        fix: 'Tek sütuna geç.',
        points: 30,
        lines: [],
      },
    ],
    fields: {
      name: 'Ad Soyad',
      email: 'ad@eposta.com',
      phone: null,
      links: [],
      sections: [
        { kind: 'deneyim', title: 'İş Deneyimi', start: 5, end: 11 },
        { kind: 'egitim', title: 'Eğitim', start: 12, end: 16 },
      ],
      experiences: [],
    },
  });

  const evaluation = evaluateCvStructure(res);
  // 30 (deneyim) + 25 (egitim) + (10 - 4 - 5 = 1 clarity) = 56
  assert.equal(evaluation.score, 56);
  assert.equal(evaluation.band, 'moderate');
  assert.equal(evaluation.coreFoundCount, 2);
  assert.equal(evaluation.headingIssues.length, 2);
  assert.equal(evaluation.sections.find((s) => s.kind === 'yetenek')?.found, false);
});
