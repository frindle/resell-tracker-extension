import type { PickerData } from './portalPicker.ts';

/**
 * Runs inside the merchant tab (chrome.scripting.executeScript). Self-contained: it is serialised, so it uses no
 * imports at runtime. Draws the picker in a shadow root: the best five portals, the rest behind a button, each a
 * link that opens the portal in a new tab. Reads nothing from the page.
 */
export function showPortalPicker(data: PickerData): void {
  if (document.getElementById('rt-portal-picker')) return;
  const host = document.createElement('div');
  host.id = 'rt-portal-picker';
  host.style.cssText = 'all:initial;position:fixed;top:12px;right:12px;z-index:2147483647;';
  const root = host.attachShadow({ mode: 'closed' });
  const style = document.createElement('style');
  style.textContent = '.box{font:13px/1.4 system-ui,sans-serif;color:#111;background:#fff;border:1px solid #bbb;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.25);width:300px;max-height:calc(100vh - 24px);overflow:auto;box-sizing:border-box;padding:10px}' +
    '.top{display:flex;justify-content:space-between;align-items:center;font-weight:600;margin-bottom:6px}' +
    'button{font:inherit;border:0;background:none;cursor:pointer;color:#555;font-size:16px}' +
    'a,.row{display:flex;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:6px;text-decoration:none;color:#111}' +
    'a:hover,a:focus-visible{background:#eef4ff}small{display:block;color:#666;font-size:11px}b{white-space:nowrap}' +
    '.more,.all{display:block;width:100%;box-sizing:border-box;padding:6px 8px;font-size:12px;text-align:left;color:#1a56c4}';
  const box = document.createElement('div');
  box.className = 'box';
  const top = document.createElement('div');
  top.className = 'top';
  const title = document.createElement('span');
  title.textContent = 'Portal rates' + (data.merchant ? ' for ' + data.merchant : '');
  const updated = document.createElement('small');
  updated.textContent = data.updated === 'today' ? 'Updated today' : 'Rates: ' + data.updated;
  title.append(updated);
  const close = document.createElement('button');
  close.textContent = '×';
  close.title = 'Dismiss';
  close.addEventListener('click', () => host.remove());
  top.append(title, close);
  box.append(top);
  const link = (href: string) => {
    const a = document.createElement('a');
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener';
    a.referrerPolicy = 'origin'; // Cashback Monitor sends a visit without a referrer to its home page
    return a;
  };
  const rows = data.rows.map(r => {
    const row = r.link ? link(r.link) : document.createElement('div');
    row.className = 'row';
    const left = document.createElement('span');
    left.textContent = r.portal;
    if (r.note) {
      const note = document.createElement('small');
      note.textContent = r.note;
      left.append(note);
    }
    const rate = document.createElement('b');
    rate.textContent = r.rate;
    row.append(left, rate);
    return row;
  });
  const rest = rows.slice(5);
  box.append(...rows.slice(0, 5));
  if (rest.length) {
    const more = document.createElement('button');
    more.className = 'more';
    more.textContent = 'Show ' + rest.length + ' more';
    more.addEventListener('click', () => { more.replaceWith(...rest); rest[0].focus(); });
    box.append(more);
  }
  if (data.storeLink) {
    const all = link(data.storeLink);
    all.className = 'all';
    all.textContent = 'All rates on Cashback Monitor';
    box.append(all);
  }
  root.append(style, box);
  document.documentElement.append(host);
}
