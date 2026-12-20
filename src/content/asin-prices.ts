// On an Amazon product page, shows a small box of what each buying group pays for the item. It reads only
// the ASIN from the URL, asks the worker (which asks the tracker), and adds one dismissible box. It touches
// nothing else on the page and does nothing off product pages or when no deal matches.
import { asinFromPath, bestPerGroup, type AsinPrice } from '../lib/asinPrices';

const BOX_ID = 'resell-tracker-asin-prices';
let shownFor = '';

async function show() {
  const asin = asinFromPath(location.pathname);
  if (!asin || asin === shownFor) return;
  shownFor = asin;
  document.getElementById(BOX_ID)?.remove();
  let prices: AsinPrice[] = [];
  try {
    const r = await chrome.runtime.sendMessage({ type: 'ASIN_PRICES', asin });
    prices = Array.isArray(r?.prices) ? r.prices : [];
  } catch { return; }
  const rows = bestPerGroup(prices);
  if (!rows.length || asinFromPath(location.pathname) !== asin) return;

  const box = document.createElement('div');
  box.id = BOX_ID;
  box.style.cssText = 'position:fixed;top:12px;right:12px;z-index:2147483647;background:#fff;color:#111;border:1px solid #888;border-radius:6px;padding:8px 10px;font:13px/1.4 sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.25)';
  const head = document.createElement('div');
  head.style.cssText = 'display:flex;justify-content:space-between;gap:12px;font-weight:600';
  head.textContent = 'Group payouts';
  const close = document.createElement('button');
  close.textContent = '×';
  close.setAttribute('aria-label', 'Dismiss');
  close.style.cssText = 'border:0;background:none;cursor:pointer;font-size:16px;line-height:1;padding:0';
  close.onclick = () => box.remove();
  head.append(close);
  box.append(head);
  for (const { group, payout } of rows) {
    const row = document.createElement('div');
    row.textContent = `${group}: $${payout.toFixed(2)} each`;
    box.append(row);
  }
  document.body.append(box);
}

show().catch(() => {});
// Amazon changes the URL without a page load when a variant is picked.
setInterval(() => { show().catch(() => {}); }, 2000);
