import { getSettings, setLastSync } from '../lib/storage';
import { getScrape, initScrapeConfig } from '../lib/scrapeConfig';
import { fetchTrpcList, groupByTracking, notCheckedInNumbers } from '../lib/bigsky';

const pageFetch = (url: string, init: RequestInit) => fetch(url, init);

let syncing = false;

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === 'PING') { sendResponse({ ok: true }); return; }
  if (msg.type === 'START_SYNC' && msg.platform === 'BigSkyBuyers') {
    if (syncing) { sendResponse({ ok: false }); return; }
    runSync().then(() => sendResponse({ ok: true })).catch(e => sendResponse({ error: String(e) }));
    return true;
  }
});

function persistStatus(msg: Record<string, unknown>) {
  chrome.storage.local.set({ bigskyStatus: { ...msg, ts: Date.now() } });
}

function broadcast(msg: Record<string, unknown>) {
  persistStatus(msg);
  chrome.runtime.sendMessage(msg).catch(() => {});
}

async function runSync() {
  syncing = true;
  try {
    const settings = await getSettings();
    if (!settings.trackerUrl || !settings.userId) {
      broadcast({ type: 'SYNC_ERROR', platform: 'BigSkyBuyers', error: 'Not configured' });
      return;
    }

    broadcast({ type: 'SYNC_STARTED', platform: 'BigSkyBuyers' });

    await initScrapeConfig();
    const S = getScrape('bigsky');
    const items = await fetchTrpcList(S, 'scanProcedure', pageFetch);
    const groups = groupByTracking(items, S);
    // Best-effort: a fetch failure here shouldn't block the scan-data sync,
    // which is the primary purpose of this run. The not-checked-in rows name
    // the tracking number differently from the scan rows (labels say which).
    const notCheckedIn = await fetchTrpcList(S, 'notCheckedInProcedure', pageFetch).catch(() => [] as Record<string, unknown>[]);

    broadcast({
      type: 'SYNC_PROGRESS', platform: 'BigSkyBuyers', scraped: groups.length,
      message: `Syncing ${groups.length} tracking entries…`,
    });

    const result = await chrome.runtime.sendMessage({
      type: 'PUSH_BIGSKY_ORDERS',
      trackerUrl: settings.trackerUrl,
      apiKey: settings.apiKey,
      userId: settings.userId,
      groups,
      notCheckedInTracking: notCheckedInNumbers(notCheckedIn, S),
    });

    if (result?.error) throw new Error(result.error);

    await setLastSync('bigsky', new Date().toISOString().split('T')[0]);

    broadcast({
      type: 'SYNC_DONE',
      result: {
        platform: 'BigSkyBuyers',
        scraped: groups.length,
        imported: 0,
        updated: result?.updated ?? 0,
      },
    });
  } catch (e) {
    broadcast({ type: 'SYNC_ERROR', platform: 'BigSkyBuyers', error: String(e) });
  } finally {
    syncing = false;
  }
}
