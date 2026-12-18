import type { PickerData } from './portalPicker.ts';

/**
 * Runs inside the merchant tab (chrome.scripting.executeScript). Self-contained: it is serialised, so it uses no
 * imports at runtime. Draws the picker in a shadow root; a portal with a saved link is a plain link that opens it
 * in this tab, one without is greyed out and says so. Reads nothing from the page.
 */
export function showPortalPicker(data: PickerData): void {
  if (document.getElementById('rt-portal-picker')) return;
  const host = document.createElement('div');
  host.id = 'rt-portal-picker';
  host.style.cssText = 'all:initial;position:fixed;top:12px;right:12px;z-index:2147483647;';
  const root = host.attachShadow({ mode: 'closed' });
  const style = document.createElement('style');
  style.textContent = '.box{font:13px/1.4 system-ui,sans-serif;color:#111;background:#fff;border:1px solid #bbb;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.25);width:300px;padding:10px}' +
    '.top{display:flex;justify-content:space-between;align-items:center;font-weight:600;margin-bottom:6px}' +
    'button{font:inherit;border:0;background:none;cursor:pointer;color:#555;font-size:16px}' +
    'a,.na{display:flex;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:6px;text-decoration:none;color:#111}' +
    'a:hover{background:#eef4ff}.na{color:#888}small{display:block;color:#777;font-size:11px}b{white-space:nowrap}';
  const box = document.createElement('div');
  box.className = 'box';
  const top = document.createElement('div');
  top.className = 'top';
  const title = document.createElement('span');
  title.textContent = 'Portal rates' + (data.merchant ? ' for ' + data.merchant : '');
  const close = document.createElement('button');
  close.textContent = '×';
  close.title = 'Dismiss';
  close.addEventListener('click', () => host.remove());
  top.append(title, close);
  box.append(top);
  for (const r of data.rows) {
    const row = document.createElement(r.link ? 'a' : 'div');
    if (r.link) (row as HTMLAnchorElement).href = r.link; else row.className = 'na';
    const left = document.createElement('span');
    left.textContent = r.portal;
    const note = document.createElement('small');
    note.textContent = (r.link ? '' : 'no saved link · ') + r.age;
    left.append(note);
    const rate = document.createElement('b');
    rate.textContent = r.rate;
    row.append(left, rate);
    box.append(row);
  }
  root.append(style, box);
  document.documentElement.append(host);
}
