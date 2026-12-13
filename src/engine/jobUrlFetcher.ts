export const MAX_JOB_RESPONSE_BYTES = 2 * 1024 * 1024;

function isPrivateOrLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host === '0.0.0.0'
  ) {
    return true;
  }
  if (host.includes(':')) {
    return (
      host === '::1' ||
      host === '::' ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe80:')
    );
  }
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!ipv4) return false;
  const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

export interface NormalizedUrlSuccess {
  ok: true;
  url: string;
  hostname: string;
}

export interface NormalizedUrlFailure {
  ok: false;
  error: string;
}

export type NormalizedUrlResult = NormalizedUrlSuccess | NormalizedUrlFailure;

export interface FetchedJobResult {
  ok: true;
  text: string;
  title: string | null;
  hostname: string;
  sourceUrl: string;
  wordCount: number;
}

export interface FetchedJobError {
  ok: false;
  error: string;
  suggestPaste: boolean;
}

export type FetchJobOutcome = FetchedJobResult | FetchedJobError;

export function normalizeJobUrl(raw: string): NormalizedUrlResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Önce bir iş ilanı bağlantısı gir.' };
  }
  if (/\s/.test(trimmed)) {
    return {
      ok: false,
      error: 'Bağlantı boşluk içeremez. İlan metnini aşağıdaki kutuya yapıştır.',
    };
  }

  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      ok: false,
      error: 'Geçerli bir bağlantı gir (ör. https://sirket.com/kariyer/ilan).',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      ok: false,
      error: 'Yalnızca http:// veya https:// bağlantıları desteklenir.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (isPrivateOrLocalHost(host)) {
    return {
      ok: false,
      error: 'Yerel veya özel ağ adresleri desteklenmez. Herkese açık bir ilan bağlantısı gir.',
    };
  }
  if (!host.includes('.') || host.startsWith('.') || host.endsWith('.')) {
    return {
      ok: false,
      error: 'Geçerli bir alan adı içeren bağlantı gir (ör. https://sirket.com/kariyer/ilan).',
    };
  }

  return {
    ok: true,
    url: parsed.toString(),
    hostname: host.replace(/^www\./, ''),
  };
}

export interface ResolvedFetchTarget {
  fetchUrl: string;
  format: 'auto' | 'greenhouse-json' | 'lever-json' | 'raw-text';
}

export function resolveFetchTarget(normalizedUrl: string): ResolvedFetchTarget {
  try {
    const parsed = new URL(normalizedUrl);
    const host = parsed.hostname.toLowerCase();

    // Greenhouse public job board URLs -> CORS-enabled official JSON API
    if (host === 'boards.greenhouse.io' || host === 'job-boards.greenhouse.io') {
      const ghMatch = parsed.pathname.match(/^\/([^/]+)\/jobs\/(\d+)/);
      if (ghMatch) {
        const [, board, jobId] = ghMatch;
        return {
          fetchUrl: `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs/${encodeURIComponent(jobId)}`,
          format: 'greenhouse-json',
        };
      }
    }

    // Lever public job posting URLs -> CORS-enabled official JSON API
    if (host === 'jobs.lever.co') {
      const leverMatch = parsed.pathname.match(/^\/([^/]+)\/([a-zA-Z0-9-]+)/);
      if (leverMatch) {
        const [, company, postingId] = leverMatch;
        return {
          fetchUrl: `https://api.lever.co/v0/postings/${encodeURIComponent(company)}/${encodeURIComponent(postingId)}`,
          format: 'lever-json',
        };
      }
    }

    // GitHub blob URL -> CORS-enabled raw file URL
    if (host === 'github.com') {
      const blobMatch = parsed.pathname.match(/^\/([^/]+)\/([^/]+)\/blob\/(.+)$/);
      if (blobMatch) {
        const [, owner, repo, rest] = blobMatch;
        return {
          fetchUrl: `https://raw.githubusercontent.com/${owner}/${repo}/${rest}`,
          format: 'raw-text',
        };
      }
    }
  } catch {
    // Fall through to default auto target
  }

  return { fetchUrl: normalizedUrl, format: 'auto' };
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  bull: '•',
  ccedil: 'ç',
  Ccedil: 'Ç',
  ouml: 'ö',
  Ouml: 'Ö',
  uuml: 'ü',
  Uuml: 'Ü',
};

export function decodeHtmlEntities(input: string): string {
  return input.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (match, code: string) => {
    if (code.startsWith('#x') || code.startsWith('#X')) {
      const num = Number.parseInt(code.slice(2), 16);
      return Number.isInteger(num) && num >= 0 && num <= 0x10ffff
        ? String.fromCodePoint(num)
        : match;
    }
    if (code.startsWith('#')) {
      const num = Number.parseInt(code.slice(1), 10);
      return Number.isInteger(num) && num >= 0 && num <= 0x10ffff
        ? String.fromCodePoint(num)
        : match;
    }
    return NAMED_ENTITIES[code] ?? match;
  });
}

export function htmlFragmentToText(html: string): string {
  const cleaned = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<header\b[^>]*>[\s\S]*?<\/header>/gi, ' ')
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|section|article|h[1-6]|ul|ol|tr|dd|dt)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  const decoded = decodeHtmlEntities(cleaned);
  return decoded
    .split('\n')
    .map((line) => line.replace(/[ \t\r]+/g, ' ').trim())
    .filter((line) => line.length > 0)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function findJobPostingJsonLd(node: unknown): Record<string, unknown> | null {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const hit = findJobPostingJsonLd(item);
      if (hit) return hit;
    }
    return null;
  }
  const obj = node as Record<string, unknown>;
  const rawType = obj['@type'];
  const types = Array.isArray(rawType) ? rawType : [rawType];
  if (types.some((t) => typeof t === 'string' && t.toLowerCase() === 'jobposting')) {
    return obj;
  }
  if (obj['@graph']) {
    return findJobPostingJsonLd(obj['@graph']);
  }
  return null;
}

function asStringList(value: unknown): string[] {
  if (typeof value === 'string' && value.trim()) return [value.trim()];
  if (Array.isArray(value)) {
    return value.flatMap((item) => asStringList(item));
  }
  return [];
}

export function extractJobTextFromHtml(html: string): { text: string; title: string | null } {
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = titleMatch ? decodeHtmlEntities(titleMatch[1]).replace(/\s+/g, ' ').trim() : null;

  // Prefer structured JSON-LD JobPosting schema when available
  const ldRegex = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = ldRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const posting = findJobPostingJsonLd(parsed);
      if (posting) {
        const parts: string[] = [];
        const jobTitle = typeof posting.title === 'string' ? posting.title.trim() : null;
        if (jobTitle) parts.push(jobTitle);

        const org = posting.hiringOrganization as Record<string, unknown> | undefined;
        if (org && typeof org.name === 'string' && org.name.trim()) {
          parts.push(org.name.trim());
        }

        for (const field of ['description', 'responsibilities', 'qualifications', 'skills', 'experienceRequirements']) {
          for (const entry of asStringList(posting[field])) {
            parts.push(htmlFragmentToText(entry));
          }
        }

        const combined = parts.filter(Boolean).join('\n\n').trim();
        if (combined.length >= 30) {
          return { text: combined, title: jobTitle || pageTitle };
        }
      }
    } catch {
      // Ignore invalid JSON-LD blocks and continue
    }
  }

  // Try <main> or <article> first if substantial, otherwise whole body
  const mainMatch = html.match(/<(main|article)\b[^>]*>([\s\S]*?)<\/\1>/i);
  if (mainMatch) {
    const mainText = htmlFragmentToText(mainMatch[2]);
    if (mainText.length >= 80) {
      return { text: mainText, title: pageTitle };
    }
  }

  const bodyMatch = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  const bodyHtml = bodyMatch ? bodyMatch[1] : html;
  return { text: htmlFragmentToText(bodyHtml), title: pageTitle };
}

export function extractJobTextFromJson(
  payload: unknown,
  format: ResolvedFetchTarget['format'],
): { text: string; title: string | null } {
  if (!payload || typeof payload !== 'object') {
    return { text: '', title: null };
  }
  const obj = payload as Record<string, unknown>;

  if (format === 'greenhouse-json' || (typeof obj.content === 'string' && typeof obj.title === 'string')) {
    const title = typeof obj.title === 'string' ? obj.title.trim() : null;
    const rawContent = typeof obj.content === 'string' ? decodeHtmlEntities(obj.content) : '';
    const body = htmlFragmentToText(rawContent);
    const parts = [title, body].filter(Boolean);
    return { text: parts.join('\n\n').trim(), title };
  }

  if (format === 'lever-json' || (typeof obj.text === 'string' && Array.isArray(obj.lists))) {
    const title = typeof obj.text === 'string' ? obj.text.trim() : null;
    const parts: string[] = [];
    if (title) parts.push(title);
    if (typeof obj.descriptionPlain === 'string' && obj.descriptionPlain.trim()) {
      parts.push(obj.descriptionPlain.trim());
    } else if (typeof obj.description === 'string') {
      parts.push(htmlFragmentToText(obj.description));
    }
    if (Array.isArray(obj.lists)) {
      for (const item of obj.lists) {
        if (!item || typeof item !== 'object') continue;
        const listObj = item as Record<string, unknown>;
        if (typeof listObj.text === 'string' && listObj.text.trim()) {
          parts.push(listObj.text.trim());
        }
        if (typeof listObj.content === 'string') {
          parts.push(htmlFragmentToText(listObj.content));
        }
      }
    }
    if (typeof obj.additionalPlain === 'string' && obj.additionalPlain.trim()) {
      parts.push(obj.additionalPlain.trim());
    }
    return { text: parts.filter(Boolean).join('\n\n').trim(), title };
  }

  return { text: '', title: null };
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

async function readResponseTextBounded(
  response: Response,
  maxBytes: number,
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const declaredLen = Number(response.headers.get('content-length'));
  if (Number.isFinite(declaredLen) && declaredLen > maxBytes) {
    return {
      ok: false,
      error: 'İlan sayfası çok büyük (2 MB sınırı aşıldı). İlan metnini aşağıdaki kutuya yapıştırabilirsin.',
    };
  }

  if (response.body && typeof response.body.getReader === 'function') {
    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8', { fatal: false });
    let total = 0;
    const chunks: string[] = [];
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          total += value.byteLength;
          if (total > maxBytes) {
            void reader.cancel();
            return {
              ok: false,
              error:
                'İlan sayfası çok büyük (2 MB sınırı aşıldı). İlan metnini aşağıdaki kutuya yapıştırabilirsin.',
            };
          }
          chunks.push(decoder.decode(value, { stream: true }));
        }
      }
      chunks.push(decoder.decode());
      return { ok: true, text: chunks.join('') };
    } finally {
      reader.releaseLock();
    }
  }

  const text = await response.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    return {
      ok: false,
      error: 'İlan sayfası çok büyük (2 MB sınırı aşıldı). İlan metnini aşağıdaki kutuya yapıştırabilirsin.',
    };
  }
  return { ok: true, text };
}

export async function fetchJobPostingFromUrl(
  rawUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<FetchJobOutcome> {
  const normalized = normalizeJobUrl(rawUrl);
  if (!normalized.ok) {
    return { ok: false, error: normalized.error, suggestPaste: false };
  }

  const target = resolveFetchTarget(normalized.url);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetchImpl(target.fetchUrl, {
      method: 'GET',
      mode: 'cors',
      headers: { Accept: 'application/json, text/html, text/plain;q=0.9, */*;q=0.8' },
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        ok: false,
        error: `İlan sayfası okunamadı (HTTP ${response.status}). Bağlantı gizli veya süresi dolmuş olabilir; metni aşağıdaki kutuya yapıştırabilirsin.`,
        suggestPaste: true,
      };
    }

    const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
    const bodyRead = await readResponseTextBounded(response, MAX_JOB_RESPONSE_BYTES);
    if (!bodyRead.ok) {
      return {
        ok: false,
        error: bodyRead.error,
        suggestPaste: true,
      };
    }

    let extracted: { text: string; title: string | null };

    if (
      target.format === 'greenhouse-json' ||
      target.format === 'lever-json' ||
      contentType.includes('application/json')
    ) {
      const json: unknown = JSON.parse(bodyRead.text);
      extracted = extractJobTextFromJson(json, target.format);
    } else {
      const rawBody = bodyRead.text;
      if (target.format === 'raw-text' || contentType.includes('text/plain') || contentType.includes('text/markdown')) {
        extracted = { text: rawBody.trim(), title: null };
      } else if (contentType.includes('text/html') || /<html|<body|<div|<p\b/i.test(rawBody)) {
        extracted = extractJobTextFromHtml(rawBody);
      } else {
        extracted = { text: rawBody.trim(), title: null };
      }
    }

    if (extracted.text.length < 30) {
      return {
        ok: false,
        error:
          'Bağlantıdan yeterli ilan metni çıkarılamadı (giriş duvarı veya dinamik içerik olabilir). Metni aşağıdaki kutuya yapıştırabilirsin.',
        suggestPaste: true,
      };
    }

    return {
      ok: true,
      text: extracted.text,
      title: extracted.title,
      hostname: normalized.hostname,
      sourceUrl: normalized.url,
      wordCount: countWords(extracted.text),
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        ok: false,
        error: 'İlan bağlantısı zaman aşımına uğradı. Metni aşağıdaki kutuya yapıştırabilirsin.',
        suggestPaste: true,
      };
    }
    return {
      ok: false,
      error:
        'Bu site tarayıcıdan doğrudan okunmaya izin vermiyor (CORS / giriş engeli). İlan metnini kopyalayıp aşağıdaki kutuya yapıştırabilirsin.',
      suggestPaste: true,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
