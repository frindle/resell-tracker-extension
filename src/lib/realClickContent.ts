// Content-script side of trusted clicks. A content script cannot use chrome.debugger, so it asks the
// background (src/background/realClick.ts) to dispatch a real input event at the element's position.
// Returns true only when the background reports the trusted click landed; callers keep a synthetic
// el.click() for when it returns false (Firefox, an off-screen element, or a messaging failure), so a
// false return never means no click happened.

export async function realClick(el: HTMLElement): Promise<boolean> {
  try {
    el.scrollIntoView({ block: 'center', inline: 'center' });
    await new Promise<void>(r => requestAnimationFrame(() => r()));
    const r = el.getBoundingClientRect();
    const x = Math.round(r.left + r.width / 2);
    const y = Math.round(r.top + r.height / 2);
    if (r.width < 1 || r.height < 1 || x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) return false;
    const res = (await chrome.runtime.sendMessage({ type: 'REAL_CLICK', x, y })) as { ok?: boolean } | undefined;
    return !!res?.ok;
  } catch {
    return false;
  }
}
