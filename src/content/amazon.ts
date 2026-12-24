// Passive Amazon order-page capture.
//
// This script only READS the DOM of the Amazon page the user has opened in
// their own browser and hands a cleaned copy to the background worker. It never
// fetches, opens, navigates, clicks or prefetches anything, and it injects no
// UI into the page. Sign-in, CAPTCHA and block pages are ignored.
//
// During a Sync run the worker also asks this script to read the page now
// (AMAZON_CAPTURE_NOW): a hidden page's timers are slowed by the browser, so
// the timer below could fire after the run had given up on the page.
import { classifyAmazonUrl, cleanDocumentHtml, hashString, isBlockedPage, isPersonUrl, byteLength, MAX_CLEAN_BYTES } from '../lib/amazonCapture';
import { mayReadNow, type CaptureState, type PokeReply } from '../lib/capturePoke';
import { getScrape, initScrapeConfig } from '../lib/scrapeConfig';

const quietMs = () => getScrape('amazon').timeoutsMs.quietMs;       // wait for the DOM to stop changing
const maxWaitMs = () => getScrape('amazon').timeoutsMs.maxWaitMs;   // give up waiting for late rendering
const urlPollMs = () => getScrape('amazon').timeoutsMs.urlPollMs;
const MAX_RESENDS = 2;      // tries again when the worker did not get the page

// The scrape config (selectors, patterns, timeouts) is read once from storage
// before the first page is looked at; until then the page is left alone.
let cfgReady = false;

// One per loaded document, so the worker can tell this page from the one before it.
const PAGE_ID = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

let lastHandledUrl = '';
let lastState: CaptureState | null = null;
let lastMutationAt = Date.now();
let timer: ReturnType<typeof setTimeout> | null = null;
let deadline = 0;
let failUrl = '';
let sendFails = 0;

// The worker never got the page (it was restarting): let this URL be read again, a couple of times.
function sendFailed(url: string) {
  if (location.href !== url || lastHandledUrl !== url) return;
  if (failUrl !== url) { failUrl = url; sendFails = 0; }
  if (sendFails >= MAX_RESENDS) return;
  sendFails += 1;
  lastHandledUrl = '';
  lastState = null;
  schedule();
}

function capture(): CaptureState {
  const url = location.href;
  const kind = classifyAmazonUrl(url);
  if (isPersonUrl(url) || isBlockedPage(document)) {
    // Nothing from the page is sent; the worker only learns "blocked" so a
    // Sync now run can stop and leave the tab for the user.
    console.log('[Resell Tracker] Amazon page looks like a sign-in or block page; nothing sent.');
    chrome.runtime.sendMessage({ type: 'AMAZON_PAGE_BLOCKED', pageId: PAGE_ID }).catch(() => {});
    return 'blocked';
  }
  if (!kind) return 'unrecognised';
  const html = cleanDocumentHtml(document);
  if (byteLength(html) > MAX_CLEAN_BYTES) {
    console.log('[Resell Tracker] Amazon page too large after cleaning; skipped.');
    chrome.runtime.sendMessage({ type: 'AMAZON_PAGE_SKIPPED', reason: 'too_large', pageId: PAGE_ID }).catch(() => {});
    return 'too_large';
  }
  chrome.runtime.sendMessage({ type: 'AMAZON_PAGE_CAPTURE', url, kind, html, hash: hashString(html), pageId: PAGE_ID }).catch(() => sendFailed(url));
  return 'sent';
}

/** Reads the page once for its current URL and remembers what happened. */
function handleNow(): CaptureState {
  if (timer) { clearTimeout(timer); timer = null; }
  deadline = 0;
  lastHandledUrl = location.href;
  lastState = capture();
  return lastState;
}

function schedule() {
  if (!cfgReady) return;
  const url = location.href;
  if (url === lastHandledUrl) return;
  if (!deadline) deadline = Date.now() + maxWaitMs();
  if (timer) clearTimeout(timer);
  const remaining = Math.max(0, deadline - Date.now());
  timer = setTimeout(handleNow, Math.min(quietMs(), remaining));
}

function onUrlMaybeChanged() {
  if (location.href !== lastHandledUrl) {
    deadline = 0;
    schedule();
  }
}

const observer = new MutationObserver(() => {
  lastMutationAt = Date.now();
  if (location.href !== lastHandledUrl) schedule();
});
observer.observe(document.documentElement, { childList: true, subtree: true });
window.addEventListener('popstate', onUrlMaybeChanged);
window.addEventListener('hashchange', onUrlMaybeChanged);
// SPA soft navigation that mutates nothing observable still changes the URL.
initScrapeConfig().then(() => {
  cfgReady = true;
  setInterval(onUrlMaybeChanged, urlPollMs());
  schedule();
});

// The worker's ask during a run. Answers at once; the page itself is sent the
// usual way (AMAZON_PAGE_CAPTURE). Only the worker can send this.
chrome.runtime.onMessage.addListener((msg: { type?: string; force?: boolean; forceAny?: boolean } | undefined, _sender, sendResponse) => {
  if (msg?.type !== 'AMAZON_CAPTURE_NOW') return undefined;
  const reply = (state: PokeReply['state']): PokeReply => ({ state, pageId: PAGE_ID, path: location.pathname });
  // A blocked page is looked at again on every ask: a person may be getting through it.
  if (location.href === lastHandledUrl && lastState && lastState !== 'blocked') { sendResponse(reply(lastState)); return undefined; }
  if (!cfgReady) { sendResponse(reply('busy')); return undefined; }
  const ready = mayReadNow({ readyState: document.readyState, quietForMs: Date.now() - lastMutationAt, quietMs: quietMs(), force: msg.force, forceAny: msg.forceAny });
  if (!ready) { sendResponse(reply('busy')); return undefined; }
  sendResponse(reply(handleNow()));
  return undefined;
});
