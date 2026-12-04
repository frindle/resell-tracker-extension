// Brings a run's background tab to the front (and its window into focus) so a person can get through a
// bot check there. Only ever called for a tab the run itself opened.
// `ownWindowId` is the window the run created for the tab: only that one is un-minimized. A tab that opened in
// the person's own window just gets focus, so a maximized or fullscreen window keeps its state.
export async function bringToFront(tabId: number, ownWindowId?: number): Promise<void> {
  const t = await chrome.tabs.update(tabId, { active: true });
  if (t?.windowId == null) return;
  const own = ownWindowId != null && ownWindowId === t.windowId;
  await chrome.windows.update(t.windowId, own ? { focused: true, state: 'normal' } : { focused: true }).catch(() => {});
}
