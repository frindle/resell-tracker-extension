import { PORTAL_NUDGE_KEY, originsForRetailers } from './portalNudge';

// Registers the banner's content script only on the retailer sites, and only while the Settings switch is on
// and the person granted the site permission. Same approach as the buying-group links: no static
// content_scripts entry.

const SCRIPT_ID = 'portal-nudge';

export async function isNudgeEnabled(): Promise<boolean> {
  const got = await chrome.storage.sync.get(PORTAL_NUDGE_KEY).catch(() => ({} as Record<string, unknown>));
  return got[PORTAL_NUDGE_KEY] === true;
}

export async function syncPortalNudgeScript(): Promise<void> {
  try { await chrome.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] }); } catch { /* not registered */ }
  if (!(await isNudgeEnabled())) return;
  const origins = originsForRetailers();
  if (!(await chrome.permissions.contains({ origins }).catch(() => false))) return;
  await chrome.scripting.registerContentScripts([{
    id: SCRIPT_ID, matches: origins, js: ['content/portal-nudge.js'], runAt: 'document_idle',
  }]).catch(() => {});
}
