// FETCH_RETURN_LABEL: opens the Amazon return label page in a background tab (the user's session), reads the
// label / slip / hazmat images off it, fetches their bytes here (host permissions skip CORS), and posts them
// to the tracker. A page with a QR drop-off code and no printed label sends the QR image plus a PDF print of
// the page (Chrome only; without the debugger the QR goes alone and the result says the PDF was skipped). The tab is always closed. Logs counts and roles only: never URLs, ids or tracking numbers.
import { printPagePdf } from './pagePdf';
import {
  buildReturnLabelBody, checkPart, findReturnTracking, imageAllowed, pageFormat, parseReturnLabelAnswer, pickImages, roleForAlt, toBase64, MAX_PART_BYTES,
  type ImageRole, type ImgRef, type Part, type ReturnLabelPlan,
} from '../lib/returnLabel';

const POLL_MS = 1500;
const WAIT_MS = 30_000;
const KEEPALIVE_MS = 20_000;
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

let running = false;
export function returnLabelRunActive(): boolean { return running; }

// Runs inside the page.
function readPage(): { imgs: ImgRef[]; text: string } {
  const imgs = Array.from(document.images).map(i => ({ alt: i.alt || '', src: i.currentSrc || i.src || '' }));
  return { imgs, text: (document.body?.innerText ?? '').slice(0, 100_000) };
}

async function fetchBytes(role: ImageRole, src: string): Promise<Uint8Array> {
  // Amazon's own download needs the session; the presigned S3 urls carry their own signature.
  const res = await fetch(src, { credentials: role === 'label' ? 'include' : 'omit', redirect: 'follow' });
  if (!res.ok) throw new Error(`${role} http ${res.status}`);
  if (res.url && !imageAllowed(role, res.url)) throw new Error(`${role} redirected off-host`);
  const len = Number(res.headers.get('content-length') ?? 0);
  if (len > MAX_PART_BYTES) throw new Error(`${role} too large`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  const ok = checkPart(bytes);
  if (!ok.ok) throw new Error(`${role} ${ok.error}`);
  return bytes;
}

export type ReturnLabelReport = { status: 'done'; result: Record<string, unknown> } | { status: 'failed'; error: string };

export async function runReturnLabel(base: string, headers: Record<string, string>, plan: ReturnLabelPlan): Promise<ReturnLabelReport> {
  if (running) return { status: 'failed', error: 'another return label run is active' };
  running = true;
  const keep = setInterval(() => { chrome.runtime.getPlatformInfo().catch(() => {}); }, KEEPALIVE_MS);
  let tabId: number | undefined;
  try {
    const tab = await chrome.tabs.create({ url: plan.labelUrl, active: false });
    tabId = tab.id;
    if (tabId == null) return { status: 'failed', error: 'tab failed to open' };
    // The images are read once the label image is on the page (or the wait runs out).
    let found: Partial<Record<ImageRole, string>> = {};
    let text = '';
    const deadline = Date.now() + WAIT_MS;
    while (Date.now() < deadline) {
      await sleep(POLL_MS);
      try {
        const r = (await chrome.scripting.executeScript({ target: { tabId }, func: readPage }))[0]?.result;
        if (!r) continue;
        found = pickImages(r.imgs);
        // The label may be served from a host outside ROLE_HOST; still read it off the page.
        if (!found.label) {
          const off = r.imgs.find(i => roleForAlt(String(i?.alt ?? '')) === 'label' && i.src);
          if (off) found.label = String(off.src);
        }
        text = r.text;
        if (pageFormat(found) !== 'none') break;
      } catch { /* still loading or navigating */ }
    }
    const format = pageFormat(found);
    if (format === 'none') {
      let signedOut = false;
      try { signedOut = /\/ap\/signin|\/ax\/claim/.test((await chrome.tabs.get(tabId)).url ?? ''); } catch { /* tab gone */ }
      return { status: 'failed', error: signedOut ? 'signed out of Amazon' : 'label image not found' };
    }
    const parts: Part[] = [];
    let pagePdf: boolean | undefined;
    if (format === 'qr') {
      // A store drop-off: the QR image is required; the printed page is a bonus.
      try {
        parts.push({ role: 'qr', data: toBase64(await fetchBytes('qr', found.qr as string)) });
      } catch (e) {
        return { status: 'failed', error: String(e instanceof Error ? e.message : 'qr fetch failed').slice(0, 60) };
      }
      const pdf = await printPagePdf(tabId);
      pagePdf = pdf != null;
      if (pdf) parts.push({ role: 'page', data: pdf });
    }
    for (const role of (format === 'qr' ? [] : ['label', 'slip', 'hazmat']) as ('label' | 'slip' | 'hazmat')[]) {
      const src = found[role];
      if (!src) { if (role === 'label') return { status: 'failed', error: 'label image not found' }; continue; }
      try {
        parts.push({ role, data: toBase64(await fetchBytes(role, src)) });
      } catch (e) {
        // The label is required; the others are skipped.
        if (role === 'label') return { status: 'failed', error: String(e instanceof Error ? e.message : 'label fetch failed').slice(0, 60) };
        console.log('[return-label] skipped', role);
      }
    }
    console.log('[return-label] parts', parts.map(p => p.role).join(','));
    const body = buildReturnLabelBody(plan, parts, findReturnTracking(text));
    const r = await fetch(`${base}/api/extension/return-label`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
    let answer: unknown = null;
    try { answer = await r.json(); } catch { /* no body */ }
    const report = parseReturnLabelAnswer(r.status, answer);
    return report.status === 'done' ? { status: 'done', result: { ...report.result, parts: parts.length, ...(format === 'qr' ? { format: 'qr', pagePdf, ...(pagePdf ? {} : { note: 'page PDF skipped' }) } : {}) } } : report;
  } catch (e) {
    return { status: 'failed', error: `error ${e instanceof Error && e.name ? e.name : typeof e}`.slice(0, 60) };
  } finally {
    clearInterval(keep);
    running = false;
    if (tabId != null) await chrome.tabs.remove(tabId).catch(() => {});
  }
}
