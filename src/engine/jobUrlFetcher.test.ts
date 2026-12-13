import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeHtmlEntities,
  extractJobTextFromHtml,
  extractJobTextFromJson,
  fetchJobPostingFromUrl,
  MAX_JOB_RESPONSE_BYTES,
  normalizeJobUrl,
  resolveFetchTarget,
} from './jobUrlFetcher';

test('normalizeJobUrl accepts https URLs and prepends https when scheme is omitted', () => {
  const full = normalizeJobUrl('https://www.linkedin.com/jobs/view/12345/');
  assert.equal(full.ok, true);
  if (full.ok) {
    assert.equal(full.url, 'https://www.linkedin.com/jobs/view/12345/');
    assert.equal(full.hostname, 'linkedin.com');
  }

  const noScheme = normalizeJobUrl('kariyer.net/is-ilani/yazilim-uzmani-123');
  assert.equal(noScheme.ok, true);
  if (noScheme.ok) {
    assert.equal(noScheme.url, 'https://kariyer.net/is-ilani/yazilim-uzmani-123');
    assert.equal(noScheme.hostname, 'kariyer.net');
  }
});

test('normalizeJobUrl rejects empty, whitespace, unsafe schemes, and invalid hosts', () => {
  assert.equal(normalizeJobUrl('   ').ok, false);
  assert.equal(normalizeJobUrl('yazılım geliştirici aranıyor').ok, false);
  assert.equal(normalizeJobUrl('javascript:alert(1)').ok, false);
  assert.equal(normalizeJobUrl('data:text/html,hi').ok, false);
  assert.equal(normalizeJobUrl('gecersiz-link').ok, false);
  assert.equal(normalizeJobUrl('http://localhost:3000/job').ok, false);
  assert.equal(normalizeJobUrl('http://127.0.0.1:8080/job').ok, false);
  assert.equal(normalizeJobUrl('http://192.168.1.10/job').ok, false);
  assert.equal(normalizeJobUrl('https://[::1]/job').ok, false);
  assert.equal(normalizeJobUrl('https://fcbarcelona.com/careers/engineer').ok, true);
  assert.equal(normalizeJobUrl('https://fdm.com/jobs/analyst').ok, true);
});

test('decodeHtmlEntities ignores out-of-range numeric entities without throwing RangeError', () => {
  assert.equal(decodeHtmlEntities('A&#99999999;B&#x110000;C&#65;'), 'A&#99999999;B&#x110000;CA');
});

test('fetchJobPostingFromUrl rejects oversized responses above 2 MB limit', async () => {
  const mockTooBig: typeof fetch = async () =>
    new Response('a'.repeat(MAX_JOB_RESPONSE_BYTES + 1024), {
      status: 200,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });

  const res = await fetchJobPostingFromUrl('https://example.com/huge.txt', mockTooBig);
  assert.equal(res.ok, false);
  if (!res.ok) {
    assert.equal(res.suggestPaste, true);
    assert.match(res.error, /2 MB/);
  }
});

test('resolveFetchTarget maps Greenhouse, Lever, and GitHub blob URLs to CORS-friendly endpoints', () => {
  const gh = resolveFetchTarget('https://boards.greenhouse.io/acme/jobs/987654');
  assert.equal(gh.format, 'greenhouse-json');
  assert.equal(gh.fetchUrl, 'https://boards-api.greenhouse.io/v1/boards/acme/jobs/987654');

  const lever = resolveFetchTarget('https://jobs.lever.co/acme/abc-123-def');
  assert.equal(lever.format, 'lever-json');
  assert.equal(lever.fetchUrl, 'https://api.lever.co/v0/postings/acme/abc-123-def');

  const github = resolveFetchTarget('https://github.com/user/repo/blob/main/examples/ilan.txt');
  assert.equal(github.format, 'raw-text');
  assert.equal(github.fetchUrl, 'https://raw.githubusercontent.com/user/repo/main/examples/ilan.txt');

  const plain = resolveFetchTarget('https://example.com/careers/backend');
  assert.equal(plain.format, 'auto');
  assert.equal(plain.fetchUrl, 'https://example.com/careers/backend');
});

test('extractJobTextFromHtml prioritizes JSON-LD JobPosting schema and preserves Turkish characters', () => {
  const html = `
    <html>
      <head>
        <title>Kıdemli Yazılım Mühendisi | Örnek A.Ş.</title>
        <script type="application/ld+json">
          {
            "@context": "https://schema.org/",
            "@type": "JobPosting",
            "title": "Kıdemli Backend Geliştirici",
            "hiringOrganization": { "name": "Anadolu Teknoloji" },
            "description": "<p>Python, PostgreSQL ve Docker deneyimi arıyoruz.</p><ul><li>REST API tasarımı</li><li>CI/CD süreçleri</li></ul>"
          }
        </script>
      </head>
      <body><nav>Menü</nav><p>Çerez bildirimi</p></body>
    </html>
  `;

  const extracted = extractJobTextFromHtml(html);
  assert.equal(extracted.title, 'Kıdemli Backend Geliştirici');
  assert.match(extracted.text, /Anadolu Teknoloji/);
  assert.match(extracted.text, /Python, PostgreSQL ve Docker/);
  assert.match(extracted.text, /REST API tasarımı/);
  assert.doesNotMatch(extracted.text, /Çerez bildirimi/);
});

test('extractJobTextFromHtml falls back to main content and strips scripts/nav/footer', () => {
  const html = `
    <html>
      <head><title>Ürün Yöneticisi</title></head>
      <body>
        <nav>Ana Sayfa | İletişim</nav>
        <main>
          <h1>Ürün Yöneticisi</h1>
          <p>SQL, A/B testi ve yol haritası planlaması konusunda en az 3 yıl deneyim arıyoruz.</p>
          <script>window.secret = 1;</script>
        </main>
        <footer>Tüm hakları saklıdır.</footer>
      </body>
    </html>
  `;

  const extracted = extractJobTextFromHtml(html);
  assert.equal(extracted.title, 'Ürün Yöneticisi');
  assert.match(extracted.text, /SQL, A\/B testi/);
  assert.doesNotMatch(extracted.text, /Ana Sayfa/);
  assert.doesNotMatch(extracted.text, /window\.secret/);
  assert.doesNotMatch(extracted.text, /Tüm hakları saklıdır/);
});

test('extractJobTextFromJson handles Greenhouse and Lever payloads', () => {
  const gh = extractJobTextFromJson(
    {
      title: 'Frontend Engineer',
      content: '&lt;p&gt;React, TypeScript ve Tailwind CSS ile modern arayüzler geliştir.&lt;/p&gt;',
    },
    'greenhouse-json',
  );
  assert.equal(gh.title, 'Frontend Engineer');
  assert.match(gh.text, /React, TypeScript ve Tailwind CSS/);

  const lever = extractJobTextFromJson(
    {
      text: 'Data Analyst',
      descriptionPlain: 'SQL ve Python ile veri analizi.',
      lists: [{ text: 'Gereksinimler', content: '<li>Power BI</li><li>BigQuery</li>' }],
    },
    'lever-json',
  );
  assert.equal(lever.title, 'Data Analyst');
  assert.match(lever.text, /Power BI/);
  assert.match(lever.text, /BigQuery/);
});

test('fetchJobPostingFromUrl handles success and CORS failure cleanly', async () => {
  const mockSuccess: typeof fetch = async () =>
    new Response('Kıdemli Frontend Geliştirici\nReact, TypeScript, CSS, erişilebilirlik ve test deneyimi.', {
      status: 200,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });

  const okRes = await fetchJobPostingFromUrl('https://example.com/ilan.txt', mockSuccess);
  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.hostname, 'example.com');
    assert.match(okRes.text, /TypeScript/);
    assert.ok(okRes.wordCount >= 8);
  }

  const mockCorsFail: typeof fetch = async () => {
    throw new TypeError('Failed to fetch');
  };

  const failRes = await fetchJobPostingFromUrl('https://linkedin.com/jobs/view/999', mockCorsFail);
  assert.equal(failRes.ok, false);
  if (!failRes.ok) {
    assert.equal(failRes.suggestPaste, true);
    assert.match(failRes.error, /CORS|İçerik/);
  }
});
