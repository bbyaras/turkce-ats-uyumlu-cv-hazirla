import test from 'node:test';
import assert from 'node:assert/strict';
import { generateProTips } from './proTips';
import type { AnalysisResult } from './types';

function makeBaseResult(overrides: Partial<AnalysisResult> = {}): AnalysisResult {
  return {
    score: 92,
    uncapped: 92,
    capped: false,
    categories: [
      { key: 'okunabilirlik', label: 'Okunabilirlik', weight: 40, score: 100 },
      { key: 'yapi', label: 'Yapı', weight: 30, score: 90 },
      { key: 'icerik', label: 'İçerik gücü', weight: 30, score: 85 },
    ],
    findings: [],
    job: null,
    privacy: [],
    pages: 1,
    lines: ['Ad Soyad', 'ad@eposta.com'],
    fields: {
      name: 'Ad Soyad',
      email: 'ad@eposta.com',
      phone: '+90 555 111 22 33',
      links: ['linkedin.com/in/adsoyad'],
      sections: [],
      experiences: [],
    },
    wordCount: 280,
    ...overrides,
  };
}

test('generateProTips maps graphics and missing heading findings to specific actionable fixes', () => {
  const result = makeBaseResult({
    score: 49,
    capped: true,
    findings: [
      {
        id: 'f-1',
        category: 'yapi',
        severity: 'minor',
        message: 'Deneyim başlığı bulunamadı.',
        fix: 'Standart başlık kullan.',
        points: 25,
        lines: [],
      },
      {
        id: 'f-2',
        category: 'yapi',
        severity: 'minor',
        message: 'Eğitim başlığı bulunamadı.',
        fix: 'Standart başlık kullan.',
        points: 25,
        lines: [],
      },
      {
        id: 'f-3',
        category: 'okunabilirlik',
        severity: 'critical',
        message: 'PDF içinde görsel/şekil var.',
        fix: 'Görseli kaldır.',
        points: 20,
        lines: [],
      },
    ],
  });

  const tips = generateProTips(result, { hasJobInput: true, fileExt: 'pdf' });
  const ids = tips.map((t) => t.id);

  assert.ok(ids.includes('remove-graphics'));
  assert.ok(ids.includes('standard-headings'));
  // Duplicate missing-heading findings should collapse into one tip
  assert.equal(ids.filter((id) => id === 'standard-headings').length, 1);
  // Critical graphics tip must rank ahead of minor heading tip
  assert.equal(tips[0].id, 'remove-graphics');
  assert.equal(tips[0].priority, 'urgent');
  assert.match(tips[0].title, /Görsel/);
});

test('generateProTips includes missing job keywords and high-risk privacy warnings', () => {
  const result = makeBaseResult({
    job: {
      percent: 42,
      found: ['python', 'sql'],
      missing: ['kubernetes', 'terraform', 'aws', 'docker'],
      echoes: ['dinamik ekiple çalışma deneyimi arıyoruz'],
    },
    privacy: [
      {
        key: 'TC kimlik numarası',
        label: 'TC kimlik numarası',
        advice: "CV'de gerekmez; mutlaka çıkar.",
        lines: [4],
        sample: '123******01',
      },
    ],
  });

  const tips = generateProTips(result, { hasJobInput: true, fileExt: 'pdf' });
  assert.equal(tips[0].id, 'privacy-clean');
  assert.equal(tips[0].priority, 'urgent');
  assert.deepEqual(tips[0].lines, [4]);

  const kwTip = tips.find((t) => t.id === 'job-keywords');
  assert.ok(kwTip);
  assert.match(kwTip.action, /kubernetes/);
  assert.equal(kwTip.targetTab, 'job');

  const echoTip = tips.find((t) => t.id === 'job-echoes');
  assert.ok(echoTip);
});

test('generateProTips returns helpful polish tips even for a clean high-scoring CV', () => {
  const result = makeBaseResult({
    score: 100,
    uncapped: 100,
    fields: {
      name: 'Ad Soyad',
      email: 'ad@eposta.com',
      phone: '+90 555 111 22 33',
      links: [],
      sections: [],
      experiences: [],
    },
  });

  const tips = generateProTips(result, { hasJobInput: false, fileExt: 'md' });
  assert.ok(tips.length >= 2);
  assert.ok(tips.some((t) => t.id === 'add-profile-link'));
  assert.ok(tips.some((t) => t.id === 'add-target-job'));
  assert.ok(tips.every((t) => t.priority === 'polish'));
});
