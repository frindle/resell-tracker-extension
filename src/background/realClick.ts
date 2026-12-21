// Trusted ("real") clicks through the debugger protocol. A synthetic el.click() or a dispatched
// MouseEvent has isTrusted=false and carries no user gesture, so a site that gates on trusted input
// rejects it and a click that must open a tab/window can be blocked (the reason egiftPage.keepInTab
// exists). A CDP Input.dispatchMouseEvent is a genuine input event: isTrusted=true, with a gesture,
// and it lands even on a background tab. Chrome only — chrome.debugger does not exist in Firefox, so
// realClickAt returns false there and callers keep their synthetic click as the fallback.
//
// One debugger client is allowed per tab, so this may share an attachment the screenshot camera
// (egiftShot.cardCamera) already made. We only ever auto-detach an attachment we opened ourselves,
// never one we found, so a trusted click never pulls the debugger out from under the camera.

const DETACH_IDLE_MS = 15_000;

type TabState = { attached: boolean; owned: boolean; idle?: ReturnType<typeof setTimeout> };
const tabs = new Map<number, TabState>();
// Why the last realClickAt returned false (an error message only, never page content), for failure notes.
let lastErr = '';
export const realClickError = (): string => lastErr;
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

function available(): boolean {
  return typeof chrome !== 'undefined' && typeof chrome.debugger?.attach === 'function';
}

function scheduleDetach(tabId: number): void {
  const st = tabs.get(tabId);
  if (!st || !st.owned) return; // only auto-detach what we opened
  if (st.idle) clearTimeout(st.idle);
  st.idle = setTimeout(() => { void detachRealClick(tabId); }, DETACH_IDLE_MS);
}

async function ensureAttached(tabId: number): Promise<boolean> {
  if (!available()) return false;
  let st = tabs.get(tabId);
  if (!st) { st = { attached: false, owned: false }; tabs.set(tabId, st); }
  if (!st.attached) {
    try {
      await chrome.debugger.attach({ tabId }, '1.3');
      st.attached = true;
      st.owned = true;
    } catch (e) {
      // Already attached (by us earlier, or by the screenshot camera): use that attachment, but do
      // not claim ownership, so we never detach it.
      if (/already attached/i.test(String((e as Error)?.message ?? e))) { st.attached = true; st.owned = false; }
      else { lastErr = String((e as Error)?.message ?? e); tabs.delete(tabId); return false; }
    }
  }
  scheduleDetach(tabId);
  return st.attached;
}

/** Detach a debugger attachment this module opened for `tabId`; a no-op for one we only borrowed. */
export async function detachRealClick(tabId: number): Promise<void> {
  const st = tabs.get(tabId);
  if (!st) return;
  if (st.idle) clearTimeout(st.idle);
  tabs.delete(tabId);
  if (st.attached && st.owned) await chrome.debugger.detach({ tabId }).catch(() => {});
}

/**
 * Trusted left click at viewport CSS-pixel (x, y) in the tab's top frame. Returns false when the
 * debugger is unavailable (Firefox), the coordinates are off-screen, or a CDP command fails — the
 * caller then does its synthetic click, so a false return never means no click happened.
 */
export async function realClickAt(tabId: number, x: number, y: number): Promise<boolean> {
  lastErr = '';
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0) { lastErr = 'bad-coords'; return false; }
  if (!available()) { lastErr = 'no-debugger'; return false; }
  if (!(await ensureAttached(tabId))) return false;
  const target: chrome.debugger.Debuggee = { tabId };
  const send = (params: Record<string, unknown>) =>
    chrome.debugger.sendCommand(target, 'Input.dispatchMouseEvent', params) as Promise<unknown>;
  try {
    await send({ type: 'mouseMoved', x, y, buttons: 0 });
    await send({ type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
    await sleep(20);
    await send({ type: 'mouseReleased', x, y, button: 'left', buttons: 1, clickCount: 1 });
    scheduleDetach(tabId);
    return true;
  } catch (e) {
    lastErr = String((e as Error)?.message ?? e);
    return false;
  }
}

if (typeof chrome !== 'undefined' && chrome.tabs?.onRemoved) {
  chrome.tabs.onRemoved.addListener(tabId => { tabs.delete(tabId); });
}
if (typeof chrome !== 'undefined' && chrome.debugger?.onDetach) {
  // The camera closed, the user canceled the debugger bar, or the page crashed: forget the state so
  // the next click re-attaches cleanly.
  chrome.debugger.onDetach.addListener(src => { if (src.tabId != null) tabs.delete(src.tabId); });
}
