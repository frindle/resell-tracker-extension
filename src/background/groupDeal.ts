import { dealDestination } from '../lib/groupLinks';
import { GROUP_TABS_KEY, liveGroupTabs, parsePickerData, pickerDue, type GroupTabs } from '../lib/portalPicker';
import { showPortalPicker } from '../lib/portalPickerPage';
import { getScrape, initScrapeConfig } from '../lib/scrapeConfig';
import { getSettings } from '../lib/storage';

// A buying-group link click: open the clean merchant page, and on a deal link show the portal picker there once it loads.

function trackerBase(trackerUrl: string): string {
  const s = trackerUrl.trim().replace(/\/+$/, '');
  return /^http:\/\/(localhost|\d)/i.test(s) ? s : s.replace(/^http:\/\//i, 'https://');
}

async function trackerGet(path: string): Promise<unknown | null> {
  const s = await getSettings();
  if (!s.trackerUrl || !s.extensionSecret) return null;
  const headers: Record<string, string> = { 'X-Extension-Secret': s.extensionSecret };
  if (s.userId) headers['X-Extension-User-Id'] = s.userId;
  try {
    const res = await fetch(`${trackerBase(s.trackerUrl)}${path}`, { headers, signal: AbortSignal.timeout(6000) });
    return res.ok ? await res.json() : null;
  } catch { return null; }
}

/** A shortener's real merchant link from the tracker; the scrubbed link when the tracker cannot say. */
async function resolved(href: string, fallback: string): Promise<string> {
  const body = await trackerGet(`/api/bfmr/resolve-link?url=${encodeURIComponent(href)}`) as { url?: unknown } | null;
  try {
    const u = new URL(String(body?.url));
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch { /* fall back */ }
  return fallback;
}

export async function openGroupLink(msg: { url: string; background?: boolean; deal?: boolean }, sender: chrome.runtime.MessageSender): Promise<void> {
  const tab = sender.tab;
  if (!tab) return;
  let url: URL;
  try { url = new URL(String(msg.url)); } catch { return; }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return;
  let target = url.toString();
  if (msg.deal) {
    const d = dealDestination(target);
    target = d.resolve ? await resolved(target, d.url) : d.url;
  }
  const created = await chrome.tabs.create({ url: target, active: !msg.background, openerTabId: tab.id, index: tab.index + 1 });
  if (!msg.deal || created.id === undefined) return;
  const now = Date.now();
  const marks = liveGroupTabs((await chrome.storage.session.get(GROUP_TABS_KEY))[GROUP_TABS_KEY] as GroupTabs | undefined, now);
  marks[String(created.id)] = now;
  await chrome.storage.session.set({ [GROUP_TABS_KEY]: marks });
}

/** tabs.onUpdated: the first finished load of a marked tab gets the picker; the mark is spent either way. */
export async function maybeShowPicker(tabId: number, status: string | undefined, url: string | undefined): Promise<void> {
  if (status !== 'complete') return;
  const now = Date.now();
  const marks = liveGroupTabs((await chrome.storage.session.get(GROUP_TABS_KEY))[GROUP_TABS_KEY] as GroupTabs | undefined, now);
  const at = marks[String(tabId)];
  if (at === undefined) return;
  let trackerHost: string | undefined;
  try { trackerHost = new URL((await getSettings()).trackerUrl).hostname; } catch { /* unpaired */ }
  if (!pickerDue(at, url, now, trackerHost)) {
    // A page that is not a merchant page yet (a redirect hop, a group page) keeps its mark until it expires.
    if (url && /^https:/.test(url)) { delete marks[String(tabId)]; await chrome.storage.session.set({ [GROUP_TABS_KEY]: marks }); }
    return;
  }
  delete marks[String(tabId)];
  await chrome.storage.session.set({ [GROUP_TABS_KEY]: marks });
  await initScrapeConfig();
  const data = parsePickerData(await trackerGet(`/api/portal-rates/for-host?host=${encodeURIComponent(new URL(url!).hostname.toLowerCase())}`), now, getScrape('cashbackmonitor'));
  if (!data) return;
  await chrome.scripting.executeScript({ target: { tabId }, func: showPortalPicker, args: [data] }).catch(() => {});
}
