import { getSettings } from '../lib/storage';
import {
  NUDGE_CACHE_KEY, NUDGE_SKIP_TABS_KEY, NUDGE_SNOOZE_KEY, decideNudge, nudgeGoUrl, retailerForHost, snoozeHost,
  type ForHostCache, type NudgeAnswer, type NudgeDeps, type Snoozes,
} from '../lib/portalNudge';
import { isRunPage } from './pageWindow';
import { isNudgeEnabled } from '../lib/portalNudgeScripts';

// The "Use a portal here" banner's background side: the content script (content/portal-nudge.ts) asks, this
// decides (lib/portalNudge.ts), looks the host up on the tracker (cached 6 hours), and opens the tracker's /go page.

const session = () => chrome.storage.session ?? chrome.storage.local;

function upgrade(trackerUrl: string): string {
  const stripped = trackerUrl.replace(/\/$/, '');
  if (/^http:\/\/(localhost|\d)/i.test(stripped)) return stripped;
  return stripped.replace(/^http:\/\//i, 'https://');
}

async function trackerBase(): Promise<{ base: string; headers: Record<string, string> } | null> {
  const { trackerUrl, apiKey, extensionSecret, userId } = await getSettings();
  if (!trackerUrl) return null;
  const headers: Record<string, string> = {};
  if (apiKey) headers['X-API-Key'] = apiKey;
  if (extensionSecret) headers['X-Extension-Secret'] = extensionSecret;
  if (userId) headers['X-Extension-User-Id'] = userId;
  return { base: upgrade(trackerUrl), headers };
}

export function initPortalNudge() {
  const readSkip = async (): Promise<number[]> => {
    const got = await session().get(NUDGE_SKIP_TABS_KEY).catch(() => ({} as Record<string, unknown>));
    const v = got[NUDGE_SKIP_TABS_KEY];
    return Array.isArray(v) ? v.filter((n): n is number => typeof n === 'number') : [];
  };
  const markSkipTab = async (tabId: number) => {
    const ids = await readSkip();
    if (ids.includes(tabId)) return;
    await session().set({ [NUDGE_SKIP_TABS_KEY]: [...ids, tabId].slice(-200) });
  };

  const deps: NudgeDeps = {
    now: () => Date.now(),
    enabled: isNudgeEnabled,
    trackerHost: async () => {
      const t = await trackerBase();
      try { return t ? new URL(t.base).hostname : undefined; } catch { return undefined; }
    },
    isRunTab: isRunPage,
    isSkipTab: async id => (await readSkip()).includes(id),
    markSkipTab,
    readSnoozes: async () => ((await chrome.storage.local.get(NUDGE_SNOOZE_KEY))[NUDGE_SNOOZE_KEY] ?? {}) as Snoozes,
    readCache: async () => ((await chrome.storage.local.get(NUDGE_CACHE_KEY))[NUDGE_CACHE_KEY] ?? {}) as ForHostCache,
    writeCache: c => chrome.storage.local.set({ [NUDGE_CACHE_KEY]: c }),
    fetchForHost: async host => {
      const t = await trackerBase();
      if (!t) throw new Error('no tracker');
      const res = await fetch(`${t.base}/api/portal-rates/for-host?host=${encodeURIComponent(host)}`, { headers: t.headers });
      let body: unknown = null;
      if (res.ok) { try { body = await res.json(); } catch { body = null; } }
      return { status: res.status, body };
    },
  };

  /** A tab's retailer address as the browser reports it (never what the page says), or null. */
  const pageOf = (sender: chrome.runtime.MessageSender): string | null => {
    const url = sender.tab?.url;
    try { return url && retailerForHost(new URL(url).hostname) ? url : null; } catch { return null; }
  };

  function handle(message: { type: string; referrer?: unknown }, sender: chrome.runtime.MessageSender): Promise<NudgeAnswer | { ok: boolean }> | null {
    const pageUrl = pageOf(sender);
    if (!pageUrl || sender.tab?.id == null) return null;
    const tabId = sender.tab.id;
    if (message.type === 'PORTAL_NUDGE_CHECK') {
      return decideNudge({ tabId, windowId: sender.tab?.windowId, pageUrl, referrer: typeof message.referrer === 'string' ? message.referrer.slice(0, 2000) : '' }, deps);
    }
    if (message.type === 'PORTAL_NUDGE_SNOOZE') {
      return (async () => {
        const next = snoozeHost(await deps.readSnoozes(), new URL(pageUrl).hostname, deps.now());
        await chrome.storage.local.set({ [NUDGE_SNOOZE_KEY]: next });
        return { ok: true };
      })();
    }
    // PORTAL_NUDGE_OPEN: the tracker's /go page for this very page, in a tab next to it.
    return (async () => {
      const t = await trackerBase();
      if (!t || !(await deps.enabled())) return { ok: false };
      const tab = await chrome.tabs.create({ url: nudgeGoUrl(t.base, pageUrl), active: true, openerTabId: tabId, index: (sender.tab?.index ?? 0) + 1 });
      if (tab?.id != null) await markSkipTab(tab.id).catch(() => {});
      return { ok: true };
    })();
  }

  return { handle, markSkipTab };
}
