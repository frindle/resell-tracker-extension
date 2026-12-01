// Takes a sanitized page diagnostic from a tab BEFORE it is closed, and hands it to the next failure report.
// One slot: a report that is not a failure never reads it, and starting a command clears it, so a stale picture
// is never attached to another command. All shaping is in lib/pageDiag.ts; this file only reaches the tab.
import { buildDiag, readRawPage, type PageDiag } from '../lib/pageDiag.ts';

let last: PageDiag | null = null;
const CAPTURE_MS = 3000;

/** Reads the tab as it is now and keeps the shaped result. Never throws; a tab that is gone or a page that refuses leaves the slot as it was. */
export async function captureDiag(tabId: number | undefined): Promise<void> {
  if (tabId == null) return;
  try {
    // Capped: a page that never finishes loading must not hold up closing its tab and ending the run.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const res = await Promise.race([
      chrome.scripting.executeScript({ target: { tabId }, func: readRawPage, injectImmediately: true }),
      new Promise<null>(done => { timer = setTimeout(() => done(null), CAPTURE_MS); }),
    ]).finally(() => clearTimeout(timer));
    const raw = res?.[0]?.result;
    if (raw) last = buildDiag(raw);
  } catch { /* tab closed, or a page the extension may not read */ }
}

export function clearDiag(): void { last = null; }

/** The kept diagnostic, once. */
export function takeDiag(): PageDiag | null {
  const d = last;
  last = null;
  return d;
}

/** A failure result with the diagnostic added when there is one. A text result becomes {error}. */
export function withDiag(result: unknown): unknown {
  const diag = takeDiag();
  if (!diag) return result;
  if (typeof result === 'string') return { error: result, diag };
  if (result && typeof result === 'object' && !Array.isArray(result)) return { ...(result as object), diag };
  return result;
}
