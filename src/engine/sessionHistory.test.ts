import test from 'node:test';
import assert from 'node:assert/strict';
import type { AnalysisResult } from './types';
import {
  MAX_SAVED_SESSIONS,
  SESSION_STORAGE_KEY,
  clearSavedSessions,
  deleteSavedSession,
  deriveJobPreview,
  deriveSessionTitle,
  formatSessionDate,
  loadSavedSessions,
  saveAnalysisSession,
  type StorageLike,
} from './sessionHistory';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

function makeMockResult(score: number, name: string | null, jobPercent?: number): AnalysisResult {
  return {
    score,
    uncapped: score,
    capped: false,
    wordCount: 240,
    pages: 1,
    categories: [
      { key: 'okunabilirlik', label: 'Okunabilirlik', weight: 40, score: 90 },
      { key: 'yapi', label: 'Yapı', weight: 30, score: 90 },
      { key: 'icerik', label: 'İçerik', weight: 30, score: 85 },
    ],
    fields: {
      name,
      email: 'test@example.com',
      phone: '+905551112233',
      links: [],
      sections: [{ kind: 'deneyim', title: 'İş Deneyimi', start: 5, end: 12 }],
      experiences: [],
    },
    findings: [],
    privacy: [],
    job:
      jobPercent !== undefined
        ? {
            percent: jobPercent,
            found: ['python', 'docker'],
            missing: ['kubernetes'],
            echoes: [],
          }
        : null,
    lines: [`# ${name ?? 'Aday'}`, '## İş Deneyimi', '- API geliştirme'],
  };
}

test('saveAnalysisSession stores up to last 3 sessions and evicts the oldest on the 4th save', () => {
  const storage = createMemoryStorage();

  for (let i = 1; i <= 4; i++) {
    saveAnalysisSession(
      {
        sourceFileName: `cv-v${i}.pdf`,
        fileExt: 'pdf',
        cvText: `# Aday ${i}\n## İş Deneyimi`,
        jobInputMode: 'content',
        jobText: `Kıdemli Mühendis İlanı ${i}\nPython, Docker`,
        jobUrl: '',
        result: makeMockResult(60 + i * 8, `Aday ${i}`, 50 + i * 10),
        now: new Date(`2026-12-02T10:0${i}:00Z`),
      },
      storage,
    );
  }

  const loaded = loadSavedSessions(storage);
  assert.equal(loaded.length, MAX_SAVED_SESSIONS);
  assert.deepEqual(
    loaded.map((s) => s.sourceLabel),
    ['cv-v4.pdf', 'cv-v3.pdf', 'cv-v2.pdf'],
  );
  assert.equal(loaded[0].score, 92);
  assert.equal(loaded[0].jobMatchPercent, 90);
  assert.equal(loaded[0].jobPreview, 'Kıdemli Mühendis İlanı 4');
});

test('saveAnalysisSession deduplicates identical CV + job submissions and promotes to top', () => {
  const storage = createMemoryStorage();

  saveAnalysisSession(
    {
      sourceFileName: null,
      fileExt: 'md',
      cvText: '# Deniz Kaya\n## İş Deneyimi',
      jobInputMode: 'content',
      jobText: 'Backend Engineer\nPython',
      jobUrl: '',
      result: makeMockResult(81, 'Deniz Kaya', 75),
      now: new Date('2026-12-02T09:00:00Z'),
    },
    storage,
  );

  saveAnalysisSession(
    {
      sourceFileName: null,
      fileExt: 'md',
      cvText: '# Ece Demir\n## İş Deneyimi',
      jobInputMode: 'content',
      jobText: '',
      jobUrl: '',
      result: makeMockResult(88, 'Ece Demir'),
      now: new Date('2026-12-02T09:05:00Z'),
    },
    storage,
  );

  // Re-run Deniz Kaya with exact same CV + job
  saveAnalysisSession(
    {
      sourceFileName: null,
      fileExt: 'md',
      cvText: '# Deniz Kaya\n## İş Deneyimi',
      jobInputMode: 'content',
      jobText: 'Backend Engineer\nPython',
      jobUrl: '',
      result: makeMockResult(84, 'Deniz Kaya', 80),
      now: new Date('2026-12-02T09:10:00Z'),
    },
    storage,
  );

  const loaded = loadSavedSessions(storage);
  assert.equal(loaded.length, 2);
  assert.equal(loaded[0].sourceLabel, 'Deniz Kaya');
  assert.equal(loaded[0].score, 84);
  assert.equal(loaded[1].sourceLabel, 'Ece Demir');
});

test('deleteSavedSession and clearSavedSessions remove entries cleanly and handle corrupt storage', () => {
  const storage = createMemoryStorage();
  const { saved: first } = saveAnalysisSession(
    {
      sourceFileName: 'birinci.docx',
      fileExt: 'docx',
      cvText: '# Birinci',
      jobInputMode: 'link',
      jobText: 'Ürün Yöneticisi ilanı',
      jobUrl: 'https://example.com/jobs/pm',
      result: makeMockResult(78, 'Birinci'),
      now: new Date('2026-12-02T11:00:00Z'),
    },
    storage,
  );

  saveAnalysisSession(
    {
      sourceFileName: 'ikinci.md',
      fileExt: 'md',
      cvText: '# İkinci',
      jobInputMode: 'content',
      jobText: '',
      jobUrl: '',
      result: makeMockResult(91, 'İkinci'),
      now: new Date('2026-12-02T11:05:00Z'),
    },
    storage,
  );

  const afterDelete = deleteSavedSession(first.id, storage);
  assert.equal(afterDelete.length, 1);
  assert.equal(afterDelete[0].sourceLabel, 'ikinci.md');

  clearSavedSessions(storage);
  assert.equal(loadSavedSessions(storage).length, 0);

  // Corrupt JSON in localStorage should never throw
  storage.setItem(SESSION_STORAGE_KEY, '{not-valid-json');
  assert.deepEqual(loadSavedSessions(storage), []);
});

test('deriveSessionTitle, deriveJobPreview, and formatSessionDate produce clean Turkish labels', () => {
  assert.equal(
    deriveSessionTitle('  Ali_Yilmaz_CV.pdf  ', '', makeMockResult(90, 'Ali Yılmaz')),
    'Ali_Yilmaz_CV.pdf',
  );
  assert.equal(
    deriveSessionTitle(null, '# Zeynep Arslan\nİstanbul', makeMockResult(90, null)),
    'Zeynep Arslan',
  );
  assert.equal(
    deriveJobPreview('## Kıdemli Veri Mühendisi\nAranan nitelikler...'),
    'Kıdemli Veri Mühendisi',
  );
  assert.equal(deriveJobPreview('', 'https://www.kariyer.net/is-ilani/123'), 'kariyer.net');

  const refNow = new Date(2026, 11, 2, 15, 30, 0);
  const sameDay = new Date(2026, 11, 2, 14, 5, 0).toISOString();
  const yesterday = new Date(2026, 11, 1, 9, 15, 0).toISOString();
  const earlier = new Date(2026, 10, 20, 18, 45, 0).toISOString();

  assert.equal(formatSessionDate(sameDay, refNow), 'Bugün 14:05');
  assert.equal(formatSessionDate(yesterday, refNow), 'Dün 09:15');
  assert.equal(formatSessionDate(earlier, refNow), '20 Kas 18:45');
});
