import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildKeywordDensityReport,
  classifyKeywordBalance,
  filterAndSortKeywordEntries,
  formatDensityTr,
  stemToken,
  tokenizeText,
} from './keywordDensity';

test('tokenizeText and stemToken align with Turkish folding and protected slash compounds', () => {
  const tokens = tokenizeText('Python, CI/CD, Satış/Pazarlama ve İletişimi geliştirme');
  assert.deepEqual(tokens, ['python', 'ci/cd', 'satiş', 'pazarlama', 've', 'iletişimi', 'geliştirme']);

  assert.equal(stemToken('yönetimi'), 'yönet');
  assert.equal(stemToken('YÖNETİM'), 'yönet');
  assert.equal(stemToken('ci/cd'), 'ci/cd');
  assert.equal(stemToken('c++'), 'c++');
  assert.equal(stemToken('sql'), 'sql');
});

test('classifyKeywordBalance distinguishes missing, under, balanced, and overused keywords', () => {
  assert.equal(classifyKeywordBalance(0, 2, 0), 'missing');
  assert.equal(classifyKeywordBalance(1, 3, 0.5), 'under');
  assert.equal(classifyKeywordBalance(2, 2, 1.1), 'balanced');
  assert.equal(classifyKeywordBalance(4, 2, 1.8), 'balanced');
  assert.equal(classifyKeywordBalance(5, 1, 4.2), 'over');
  assert.equal(classifyKeywordBalance(6, 1, 2.0), 'over');
});

test('buildKeywordDensityReport computes accurate frequencies, densities, and CV line numbers', () => {
  const jobText = [
    'Backend Developer (Python)',
    'Python ve FastAPI ile REST API geliştirme.',
    'Python, PostgreSQL, Docker, CI/CD ve Kubernetes deneyimi.',
  ].join('\n');

  const cvLines = [
    '# Ada Yılmaz',
    '## Özet',
    'Python ile REST API ve PostgreSQL projeleri geliştirdim.',
    '## Yetenekler',
    '- Python, FastAPI, Docker, CI/CD',
    '- Python, Python, Python, Python, Python',
  ];

  const report = buildKeywordDensityReport(
    {
      job: {
        percent: 83,
        found: ['python', 'fastapi', 'postgresql', 'docker', 'ci/cd'],
        missing: ['kubernetes'],
        echoes: [],
      },
      lines: cvLines,
      wordCount: 28,
    },
    jobText,
  );

  assert.ok(report);
  assert.equal(report.matchedCount, 5);
  assert.equal(report.missingCount, 1);

  const pythonEntry = report.entries.find((e) => e.term === 'python');
  assert.ok(pythonEntry);
  assert.equal(pythonEntry.jobCount, 3);
  assert.equal(pythonEntry.cvCount, 7);
  assert.deepEqual(pythonEntry.cvLines, [3, 5, 6]);
  assert.equal(pythonEntry.status, 'over');

  const k8sEntry = report.entries.find((e) => e.term === 'kubernetes');
  assert.ok(k8sEntry);
  assert.equal(k8sEntry.jobCount, 1);
  assert.equal(k8sEntry.cvCount, 0);
  assert.equal(k8sEntry.cvDensityPct, 0);
  assert.deepEqual(k8sEntry.cvLines, []);
  assert.equal(k8sEntry.status, 'missing');

  const cicdEntry = report.entries.find((e) => e.term === 'ci/cd');
  assert.ok(cicdEntry);
  assert.equal(cicdEntry.jobCount, 1);
  assert.equal(cicdEntry.cvCount, 1);
  assert.deepEqual(cicdEntry.cvLines, [5]);
});

test('buildKeywordDensityReport returns null when no job analysis exists', () => {
  const report = buildKeywordDensityReport(
    {
      job: null,
      lines: ['# Ada Yılmaz'],
      wordCount: 2,
    },
    '',
  );
  assert.equal(report, null);
});

test('filterAndSortKeywordEntries filters by status and search query and sorts cleanly', () => {
  const report = buildKeywordDensityReport(
    {
      job: {
        percent: 67,
        found: ['python', 'docker'],
        missing: ['kubernetes'],
        echoes: [],
      },
      lines: ['Python Python Docker', 'PostgreSQL AWS Agile'],
      wordCount: 6,
    },
    'Python Python Python Docker Kubernetes',
  );
  assert.ok(report);

  const prioritySorted = filterAndSortKeywordEntries(report.entries, {
    statusFilter: 'all',
    sortBy: 'priority',
    query: '',
  });
  assert.equal(prioritySorted[0].term, 'kubernetes');

  const onlyMissing = filterAndSortKeywordEntries(report.entries, {
    statusFilter: 'missing',
    sortBy: 'alpha',
    query: '',
  });
  assert.deepEqual(
    onlyMissing.map((e) => e.term),
    ['kubernetes'],
  );

  const searchDock = filterAndSortKeywordEntries(report.entries, {
    statusFilter: 'all',
    sortBy: 'job_freq',
    query: 'dock',
  });
  assert.deepEqual(
    searchDock.map((e) => e.term),
    ['docker'],
  );

  assert.equal(formatDensityTr(2.5), '%2,50');
});
