import { notifyAttention } from './attention.ts';

// Brings a run's background tab to the front (and its window into focus) so a person can get through a
// bot check there. Only ever called for a tab the run opened or adopted (a portal tab opened from it).
// `ownWindowId` is the window the run created for the tab: only that one is un-minimized. A tab that opened in
// the person's own window just gets focus, so a maximized or fullscreen window keeps its state.
export async function bringToFront(tabId: number, ownWindowId?: number): Promise<void> {
  const t = await chrome.tabs.update(tabId, { active: true });
  if (t?.windowId == null) return;
  let own = ownWindowId != null && ownWindowId === t.windowId;
  // An adopted or portal tab has no recorded window; it still sits in a minimized one when it opened from a run tab.
  if (!own) own = (await chrome.windows.get(t.windowId).catch(() => null))?.state === 'minimized';
  await chrome.windows.update(t.windowId, own ? { focused: true, state: 'normal' } : { focused: true }).catch(() => {});
  void notifyAttention(tabId); // after the window is restored and focused, so Clamshell sees the right one; not awaited, never fails the run
}
