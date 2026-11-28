// FETCH_RETURN_LABEL: opens the Amazon return label page in a background tab (the user's session), reads the
// label / slip / hazmat images off it, fetches their bytes here (host permissions skip CORS), and posts them
// to the tracker. The tab is always closed. Logs counts and roles only: never URLs, ids or tracking numbers.
import {
  buildReturnLabelBody, checkPart, findReturnTracking, imageAllowed, parseReturnLabelAnswer, pickImages, toBase64, MAX_PART_BYTES,
  type ImgRef, type Part, type PartRole, type ReturnLabelPlan,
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

async function fetchBytes(role: PartRole, src: string): Promise<Uint8Array> {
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
    let found: Partial<Record<PartRole, string>> = {};
    let text = '';
    const deadline = Date.now() + WAIT_MS;
    while (Date.now() < deadline) {
      await sleep(POLL_MS);
      try {
        const r = (await chrome.scripting.executeScript({ target: { tabId }, func: readPage }))[0]?.result;
        if (!r) continue;
        found = pickImages(r.imgs);
        text = r.text;
        if (found.label) break;
      } catch { /* still loading or navigating */ }
    }
    if (!found.label) {
      let signedOut = false;
      try { signedOut = /\/ap\/signin|\/ax\/claim/.test((await chrome.tabs.get(tabId)).url ?? ''); } catch { /* tab gone */ }
      return { status: 'failed', error: signedOut ? 'signed out of Amazon' : 'label image not found' };
    }
    const parts: Part[] = [];
    for (const role of ['label', 'slip', 'hazmat'] as const) {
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
    return report.status === 'done' ? { status: 'done', result: { ...report.result, parts: parts.length } } : report;
  } catch (e) {
    return { status: 'failed', error: `error ${e instanceof Error && e.name ? e.name : typeof e}`.slice(0, 60) };
  } finally {
    clearInterval(keep);
    running = false;
    if (tabId != null) await chrome.tabs.remove(tabId).catch(() => {});
  }
}
