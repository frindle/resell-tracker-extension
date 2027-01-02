// A sanitized picture of the page a run was on when it failed, sent with the failure result so the tracker's
// local-fix lane can see which words, buttons and images were there without anything private.
//
// Pure: no chrome.* here. `readRawPage` runs inside the page (it is passed to chrome.scripting.executeScript and
// must stay self-contained); `buildDiag` runs in the worker and is the only thing that decides what leaves.
// Rules: the path has every id replaced; the title, headings, buttons, links and labels keep UI words, turn every
// digit into 0 and everything else into a placeholder; each image is {alt shaped, host, path shape}; a host on
// Amazon, AWS or a carrier stays as is, any other host is <host>. The tracker shapes all of it again.

export type RawImage = { alt: string; src: string };
export type RawPage = {
  url: string; title: string; headings: string[]; buttons: string[]; links: string[]; labels: string[]; images: RawImage[];
};
export type DiagImage = { alt: string; host: string; path: string };
export type PageDiag = {
  path: string; title: string; headings: string[]; buttons: string[]; links: string[]; labels: string[]; images: DiagImage[];
};

const MAX_ITEMS = 12;
const MAX_IMAGES = 10;
const MAX_TOKENS = 16;
const MAX_READ = 2000;

/** Words a page shows that say what it is (buttons, steps, errors). Lowercase. Anything else becomes <w>. */
const UI_WORDS = new Set(`
a about access account activate add address all amazon an and are as at back bag buy by cancel cancelled captcha card cards cart carrier
change check checkout click close code complete confirm contact continue copy costco create deliver delivered delivery
details done download drop dropoff edit email enter error estimated exception expected fedex for from gift go help here
history home how if image in info is it item items label labels left link load loading log login manage my need new
next no not number of off on open or order orders out package page password pay payment pending pickup please print privacy
problem qr question questions receipt redeem refund remove replace request required resend reset retry return returns reveal
review rma save search secure see select send service shipment shipped shipping sign signin signout sorry status step
submit support terms thank thanks the this to today track tracker tracking try unable update ups usps use verify view
visit wait we welcome what when where which with yes you your
`.split(/\s+/).filter(Boolean));

/** Plain words that may stand as a path segment. */
const PATH_WORDS = new Set(`
account accounts api asin bag buy cart checkout css details dp gp history label labels order orders progress receipt
returns return rma shipment track tracking your yourorders ship status help ref handler widgets images captcha ap signin
product products print pdf qr media store stores package packages delivery deliveries gift egift redeem css js
`.split(/\s+/).filter(Boolean));

const KEEP_HOST_RE = /(?:^|\.)(?:amazon\.(?:com|ca|co\.uk|de|fr|it|es|co\.jp|in|com\.au|com\.mx)|amazonaws\.com|media-amazon\.com|ssl-images-amazon\.com|cloudfront\.net|fedex\.com|ups\.com|usps\.com)$/;
const FILE_EXT = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'pdf', 'html', 'js', 'css']);

/** One text as a shape: UI words kept, number-like tokens with every digit as 0, everything else <w>. */
export function shapeText(text: unknown, maxTokens = MAX_TOKENS): string {
  const out: string[] = [];
  for (const raw of String(text ?? '').slice(0, MAX_READ).split(/\s+/)) {
    const bare = raw.replace(/^[^\p{L}\p{N}$]+|[^\p{L}\p{N}]+$/gu, '');
    if (!bare) continue;
    let k: string;
    if (/^[\p{N}$.,:/#-]+$/u.test(bare) && /\d/.test(bare)) k = bare.replace(/\d/g, '0');
    else if (/\d/.test(bare) || bare.includes('@') || /^https?:/i.test(bare)) k = '<w>';
    else k = UI_WORDS.has(bare.toLowerCase()) ? bare.toLowerCase() : '<w>';
    if (k === '<w>' && out[out.length - 1] === '<w>') out[out.length - 1] = '<w>+';
    else if (k === '<w>' && out[out.length - 1] === '<w>+') continue;
    else out.push(k);
    if (out.length >= maxTokens) break;
  }
  return out.join(' ');
}

/** The host, as it may leave: Amazon, AWS and carrier hosts as they are, any other host <host>. */
export function shapeHost(host: unknown): string {
  const h = String(host ?? '').toLowerCase();
  return /^[a-z0-9.-]{3,100}$/.test(h) && KEEP_HOST_RE.test(h) ? h : '<host>';
}

/** The path with every segment that is not a plain known word replaced by <id>; no query, no fragment. */
export function shapePath(pathname: unknown): string {
  const p = String(pathname ?? '').split(/[?#]/)[0];
  const segs = p.split('/').filter(Boolean).slice(0, 8).map(seg => {
    const m = /^([a-z][a-z-]{0,23})(?:\.([a-z]{2,4}))?$/.exec(seg.toLowerCase());
    if (!m) return '<id>';
    if (!m[1].split('-').every(w => PATH_WORDS.has(w) || UI_WORDS.has(w))) return '<id>';
    return m[2] && FILE_EXT.has(m[2]) ? `${m[1]}.${m[2]}` : m[2] ? `${m[1]}.<w>` : m[1];
  });
  return '/' + segs.join('/');
}

function parts(url: unknown): { host: string; path: string } {
  try {
    const u = new URL(String(url ?? ''));
    return { host: u.hostname, path: u.pathname };
  } catch {
    return { host: '', path: String(url ?? '').startsWith('/') ? String(url) : '' };
  }
}

const list = (v: unknown): string[] =>
  (Array.isArray(v) ? v : []).slice(0, MAX_ITEMS * 2).map(x => shapeText(x)).filter(Boolean).slice(0, MAX_ITEMS);

/** Raw page facts -> what may leave. Never throws; anything unexpected gives an empty piece. */
export function buildDiag(raw: Partial<RawPage> | null | undefined): PageDiag {
  const r = raw ?? {};
  const images: DiagImage[] = (Array.isArray(r.images) ? r.images : []).slice(0, MAX_IMAGES).map(im => {
    const { host, path } = parts(im?.src);
    return { alt: shapeText(im?.alt, 12), host: shapeHost(host), path: shapePath(path) };
  });
  return {
    path: shapePath(parts(r.url).path),
    title: shapeText(r.title),
    headings: list(r.headings),
    buttons: list(r.buttons),
    links: list(r.links),
    labels: list(r.labels),
    images,
  };
}

/**
 * Runs inside the page (chrome.scripting.executeScript func). Self-contained: reads visible text only, no values the
 * person typed, nothing outside the document. `doc` is a parameter so a test can hand it a small fake.
 */
export function readRawPage(doc: Document = document): RawPage {
  const texts = (sel: string, max: number): string[] => {
    const out: string[] = [];
    const nodes = doc.querySelectorAll(sel);
    for (let i = 0; i < nodes.length && out.length < max; i++) {
      const n = nodes[i] as HTMLElement;
      const t = (n.getAttribute('aria-label') || n.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 200);
      if (t) out.push(t);
    }
    return out;
  };
  const images: RawImage[] = [];
  const imgs = doc.querySelectorAll('img');
  for (let i = 0; i < imgs.length && images.length < 10; i++) {
    const im = imgs[i] as HTMLImageElement;
    const src = im.getAttribute('src') || '';
    if (src && !src.startsWith('data:')) images.push({ alt: (im.getAttribute('alt') || '').slice(0, 200), src: src.slice(0, 500) });
  }
  return {
    url: String(doc.location?.href ?? ''),
    title: String(doc.title ?? '').slice(0, 200),
    headings: texts('h1,h2,h3', 12),
    buttons: texts('button,[role="button"],input[type="submit"],input[type="button"]', 12),
    links: texts('a[href]', 12),
    labels: texts('label', 12),
    images,
  };
}
