// Runs on the retailer sites the person switched "Use a portal here" on for. It reads nothing from the page
// except the referrer the browser shows it: the background decides whether to show the banner (setting, tracker
// answer, where the visit came from, "Not now"), this only draws it and reports the two buttons.

type Answer = { show: false } | { show: true; host: string; portal: string; rate: string };

function render(a: Extract<Answer, { show: true }>) {
  if (document.getElementById('rt-portal-nudge')) return;
  const host = document.createElement('div');
  host.id = 'rt-portal-nudge';
  host.style.cssText = 'all:initial;position:fixed;bottom:16px;left:16px;z-index:2147483647';
  const root = host.attachShadow({ mode: 'closed' });
  const box = document.createElement('div');
  box.style.cssText = 'font:13px system-ui,-apple-system,sans-serif;background:#111827;color:#f9fafb;padding:10px 12px;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.35);display:flex;gap:10px;align-items:center;max-width:min(520px,calc(100vw - 32px));flex-wrap:wrap';
  const text = document.createElement('span');
  text.textContent = `${a.portal} pays ${a.rate} here.`;
  const mk = (label: string, primary: boolean) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = `font:inherit;cursor:pointer;border-radius:6px;padding:4px 10px;border:1px solid ${primary ? '#2563eb' : '#4b5563'};background:${primary ? '#2563eb' : 'transparent'};color:#fff`;
    return b;
  };
  const open = mk('Open via portal', true);
  const later = mk('Not now', false);
  open.addEventListener('click', () => { chrome.runtime.sendMessage({ type: 'PORTAL_NUDGE_OPEN' }).catch(() => {}); host.remove(); });
  later.addEventListener('click', () => { chrome.runtime.sendMessage({ type: 'PORTAL_NUDGE_SNOOZE' }).catch(() => {}); host.remove(); });
  box.append(text, open, later);
  root.append(box);
  (document.body ?? document.documentElement).append(host);
}

if (window === window.top) {
  chrome.runtime.sendMessage({ type: 'PORTAL_NUDGE_CHECK', referrer: document.referrer })
    .then((a: Answer | undefined) => { if (a && a.show) render(a); })
    .catch(() => {});
}
