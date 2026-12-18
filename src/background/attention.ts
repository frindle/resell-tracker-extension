// Tells the local Clamshell app (if running) that a run is paused at a bot check, so the owner can get a
// phone notice and solve it by hand. Nothing here solves or gets around a check. Fire-and-forget: a missing
// Clamshell, a refused call or a timeout never stops or slows a run. Only the hostname is sent, never a URL.
const BASE = 'http://127.0.0.1:5931';
const SOURCE = 'resell-tracker-extension';

type Rect = { x: number; y: number; w: number; h: number };

// Runs in the page (read-only). Returns the first known challenge element's rect in screen points, or null.
// shortcut: assumes page zoom 100% and the toolbar above the page (outer minus inner height); macOS screen points equal CSS px at that zoom, so no devicePixelRatio scaling. Fine for a notice, wrong by a few points otherwise.
function challengeRect(): Rect | null {
  const sel = 'iframe[src*="hcaptcha"],iframe[src*="recaptcha"],iframe[src*="challenges.cloudflare.com"],iframe[src*="_Incapsula_Resource"],iframe[src*="captcha"],.cf-turnstile,.g-recaptcha,.h-captcha,#px-captcha';
  const el = document.querySelector(sel);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  return {
    x: Math.round(window.screenX + r.left),
    y: Math.round(window.screenY + (window.outerHeight - window.innerHeight) + r.top),
    w: Math.round(r.width),
    h: Math.round(r.height),
  };
}

function post(path: string, body: unknown): Promise<void> {
  return Promise.resolve()
    .then(() => fetch(`${BASE}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(2000) }))
    .then(() => {}, () => {});
}

// The last notify for this source: a clear waits for it, so a slow notify cannot land after its clear and leave a stale pending.
let lastNotify: Promise<void> = Promise.resolve();

/** Never rejects. Callers do not await it. */
export function notifyAttention(tabId: number): Promise<void> {
  return (lastNotify = send(tabId));
}

async function send(tabId: number): Promise<void> {
  try {
    const tab = await chrome.tabs.get(tabId);
    const host = new URL(tab.url ?? '').hostname.toLowerCase();
    if (!host) return;
    const rect = (await chrome.scripting.executeScript({ target: { tabId }, func: challengeRect }).catch(() => null))?.[0]?.result ?? null;
    await post('/attention', rect ? { source: SOURCE, host, rect } : { source: SOURCE, host });
  } catch { /* best-effort */ }
}

/** Never rejects. */
export function clearAttention(): Promise<void> {
  return lastNotify.then(() => post('/attention/clear', { source: SOURCE }));
}
