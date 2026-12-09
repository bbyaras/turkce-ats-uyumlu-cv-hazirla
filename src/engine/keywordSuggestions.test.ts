import test from 'node:test';
import assert from 'node:assert/strict';
import type { AnalysisResult } from './types';
import { applyKeywordToCvText, buildSuggestedKeywords } from './keywordSuggestions';

function makeResult(missing: string[], hasSkillsSection = true): AnalysisResult {
  return {
    score: 84,
    uncapped: 84,
    capped: false,
    categories: [],
    findings: [],
    job: {
      percent: 70,
      found: ['python', 'docker'],
      missing,
      echoes: [],
    },
    privacy: [],
    pages: 1,
    lines: [],
    fields: {
      name: 'Ada Yılmaz',
      email: 'ada@example.com',
      phone: '+90 555 000 00 00',
      links: [],
      sections: hasSkillsSection
        ? [{ kind: 'yetenek', title: 'Yetenekler', start: 10, end: 15 }]
        : [{ kind: 'deneyim', title: 'İş Deneyimi', start: 2, end: 10 }],
      experiences: [],
    },
    wordCount: 220,
  };
}

test('buildSuggestedKeywords deduplicates missing terms and assigns priorities', () => {
  const items = buildSuggestedKeywords(
    makeResult(['Kubernetes', 'kubernetes', 'GraphQL', 'Terraform', 'Kafka', 'Redis']),
  );

  assert.equal(items.length, 5);
  assert.deepEqual(
    items.map((item) => item.term),
    ['Kubernetes', 'GraphQL', 'Terraform', 'Kafka', 'Redis'],
  );
  assert.equal(items[0].priority, 'high');
  assert.equal(items[3].priority, 'high');
  assert.equal(items[4].priority, 'medium');
  assert.equal(items[0].targetSection, 'yetenek');
});

test('applyKeywordToCvText adds Ek Yetenekler line under categorized Yetenekler section and appends subsequent terms', () => {
  const cv = [
    '# Ada Yılmaz',
    '',
    '## Yetenekler',
    '',
    '- **Diller:** Python, SQL',
    '- **Bulut:** AWS',
    '',
    '## Diller',
    '- Türkçe',
  ].join('\n');

  const firstPass = applyKeywordToCvText(cv, {
    term: 'Kubernetes',
    targetSection: 'yetenek',
    targetSectionLabel: 'Yetenekler',
    priority: 'high',
    reason: 'test',
  });

  assert.match(firstPass, /- \*\*Bulut:\*\* AWS\n- \*\*Ek Yetenekler:\*\* Kubernetes\n\n## Diller/);

  const secondPass = applyKeywordToCvText(firstPass, {
    term: 'Kafka',
    targetSection: 'yetenek',
    targetSectionLabel: 'Yetenekler',
    priority: 'high',
    reason: 'test',
  });

  assert.match(secondPass, /- \*\*Ek Yetenekler:\*\* Kubernetes, Kafka/);
});

test('applyKeywordToCvText appends to plain comma-separated skills list and is idempotent', () => {
  const cv = '## Yetenekler\nPython, SQL, Docker\n\n## Eğitim\nODTÜ';
  const item = {
    term: 'PostgreSQL',
    targetSection: 'yetenek' as const,
    targetSectionLabel: 'Yetenekler',
    priority: 'high' as const,
    reason: 'test',
  };

  const updated = applyKeywordToCvText(cv, item);
  assert.equal(updated, '## Yetenekler\nPython, SQL, Docker, PostgreSQL\n\n## Eğitim\nODTÜ');
  assert.equal(applyKeywordToCvText(updated, item), updated);
});

test('applyKeywordToCvText creates Yetenekler section when missing', () => {
  const cv = '# Ada Yılmaz\n\n## İş Deneyimi\n- API geliştirdim.';
  const updated = applyKeywordToCvText(cv, {
    term: 'Terraform',
    targetSection: 'yetenek',
    targetSectionLabel: 'Yetenekler',
    priority: 'high',
    reason: 'test',
  });

  assert.equal(
    updated,
    '# Ada Yılmaz\n\n## İş Deneyimi\n- API geliştirdim.\n\n## Yetenekler\n- Terraform',
  );
});
