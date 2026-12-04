// Brings a run's background tab to the front (and its window into focus) so a person can get through a
// bot check there. Only ever called for a tab the run itself opened.
export async function bringToFront(tabId: number): Promise<void> {
  const t = await chrome.tabs.update(tabId, { active: true });
  if (t?.windowId != null) await chrome.windows.update(t.windowId, { focused: true, state: 'normal' }).catch(() => {});
}
