// The return page as a PDF, through the debugger protocol (Page.printToPDF on the run's own tab, which
// can stay in the background). Chrome only: Firefox has no chrome.debugger. The page shows order details,
// so the PDF goes only to the tracker, never into a log. Returns null when it cannot be made; the caller
// carries on without it. The debugger is always detached.
import { checkPagePdf } from '../lib/returnLabel';

const PRINT_TIMEOUT_MS = 20_000;
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

export function pdfAvailable(): boolean {
  return typeof chrome.debugger?.attach === 'function';
}

export async function printPagePdf(tabId: number): Promise<string | null> {
  if (!pdfAvailable()) return null;
  const target: chrome.debugger.Debuggee = { tabId };
  let attached = false;
  try {
    await chrome.debugger.attach(target, '1.3');
    attached = true;
    await sleep(500); // let late images and fonts settle
    const r = await Promise.race([
      chrome.debugger.sendCommand(target, 'Page.printToPDF', { printBackground: true }) as Promise<{ data?: string }>,
      sleep(PRINT_TIMEOUT_MS).then(() => 'timeout' as const),
    ]);
    if (r === 'timeout') return null;
    const data = r?.data;
    return checkPagePdf(data).ok ? (data as string) : null;
  } catch {
    return null;
  } finally {
    if (attached) await chrome.debugger.detach(target).catch(() => {});
  }
}
