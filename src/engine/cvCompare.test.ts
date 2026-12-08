import test from 'node:test';
import assert from 'node:assert/strict';
import { compareCvAnalyses } from './cvCompare';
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
      sections: [
        { kind: 'ozet', title: 'Özet', start: 3, end: 5 },
        { kind: 'deneyim', title: 'İş Deneyimi', start: 7, end: 18 },
        { kind: 'egitim', title: 'Eğitim', start: 20, end: 24 },
        { kind: 'yetenek', title: 'Yetenekler', start: 26, end: 30 },
      ],
      experiences: [],
    },
    wordCount: 220,
    ...overrides,
  };
}

test('compareCvAnalyses identifies CV B as winner and computes deltas, resolved findings, and gained keywords', () => {
  const cvA = makeResult({
    score: 49,
    uncapped: 62,
    capped: true,
    categories: [
      { key: 'okunabilirlik', label: 'Okunabilirlik', weight: 40, score: 60 },
      { key: 'yapi', label: 'Yapı', weight: 30, score: 50 },
      { key: 'icerik', label: 'İçerik gücü', weight: 30, score: 45 },
    ],
    findings: [
      {
        id: 'f-1',
        category: 'yapi',
        severity: 'critical',
        message: 'Deneyim başlığı bulunamadı.',
        fix: 'Standart başlık kullan.',
        points: 25,
        lines: [],
      },
      {
        id: 'f-2',
        category: 'icerik',
        severity: 'minor',
        message: 'Klişe ifadeler: dinamik.',
        fix: 'Somut örnek yaz.',
        points: 5,
        lines: [8],
      },
    ],
    job: {
      percent: 45,
      found: ['python', 'sql'],
      missing: ['docker', 'fastapi', 'kubernetes'],
      echoes: [],
    },
    privacy: [
      {
        key: 'Doğum bilgisi',
        label: 'Doğum bilgisi',
        advice: 'Çıkar.',
        lines: [2],
        sample: '',
      },
    ],
    fields: {
      name: 'Ad Soyad',
      email: 'ad@eposta.com',
      phone: null,
      links: [],
      sections: [{ kind: 'egitim', title: 'Eğitim', start: 15, end: 18 }],
      experiences: [],
    },
  });

  const cvB = makeResult({
    score: 94,
    uncapped: 94,
    capped: false,
    findings: [],
    job: {
      percent: 82,
      found: ['python', 'sql', 'docker', 'fastapi'],
      missing: ['kubernetes'],
      echoes: [],
    },
    privacy: [],
  });

  const summary = compareCvAnalyses(cvA, cvB, 'Eski CV', 'Yeni CV');
  assert.equal(summary.overallWinner, 'B');
  assert.equal(summary.scoreDelta, 45);
  assert.equal(summary.findingsDiff.resolvedInB.length, 2);
  assert.equal(summary.findingsDiff.introducedInB.length, 0);

  const scoreRow = summary.metrics.find((m) => m.id === 'overall-score');
  assert.equal(scoreRow?.deltaLabel, '+45 puan');
  assert.equal(scoreRow?.winner, 'B');

  const critRow = summary.metrics.find((m) => m.id === 'critical-findings');
  assert.equal(critRow?.deltaLabel, '−1 kritik');
  assert.equal(critRow?.winner, 'B');

  assert.ok(summary.jobDiff);
  assert.deepEqual(summary.jobDiff.gainedInB, ['docker', 'fastapi']);
  assert.deepEqual(summary.jobDiff.lostInB, []);
  assert.deepEqual(summary.jobDiff.missingInBoth, ['kubernetes']);
});

test('compareCvAnalyses breaks score ties using critical count and structure score', () => {
  const cvA = makeResult({
    score: 80,
    fields: {
      name: 'Ad Soyad',
      email: 'ad@eposta.com',
      phone: null,
      links: [],
      sections: [{ kind: 'deneyim', title: 'İş Deneyimi', start: 4, end: 10 }],
      experiences: [],
    },
  });
  const cvB = makeResult({ score: 80 });

  const summary = compareCvAnalyses(cvA, cvB);
  assert.equal(summary.overallWinner, 'B');
  assert.equal(summary.scoreDelta, 0);
});

test('compareCvAnalyses returns tie when both versions are identical', () => {
  const cvA = makeResult();
  const cvB = makeResult();

  const summary = compareCvAnalyses(cvA, cvB);
  assert.equal(summary.overallWinner, 'tie');
  assert.equal(summary.scoreDelta, 0);
  assert.equal(summary.findingsDiff.resolvedInB.length, 0);
  assert.equal(summary.findingsDiff.introducedInB.length, 0);
});
