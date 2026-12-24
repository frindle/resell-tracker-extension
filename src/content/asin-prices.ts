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
  box.style.cssText = 'position:fixed;top:12px;right:12px;z-index:2147483647;background:#111827;color:#fff;border:3px solid #22c55e;border-radius:10px;padding:14px 18px;font:20px/1.5 sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.45)';
  const head = document.createElement('div');
  head.style.cssText = 'display:flex;justify-content:space-between;gap:24px;font-size:15px;color:#d1d5db';
  head.textContent = 'Group payouts';
  const close = document.createElement('button');
  close.textContent = '×';
  close.setAttribute('aria-label', 'Dismiss');
  close.style.cssText = 'border:0;background:none;color:inherit;cursor:pointer;font-size:24px;line-height:1;padding:0 4px';
  close.onclick = () => box.remove();
  head.append(close);
  box.append(head);
  for (const [i, { group, payout }] of rows.entries()) {
    const row = document.createElement('div');
    if (i === 0) row.style.cssText = 'font-size:26px;font-weight:700;color:#4ade80'; // best payout
    row.textContent = `${group}: $${payout.toFixed(2)} each`;
    box.append(row);
  }
  document.body.append(box);
}

show().catch(() => {});
// Amazon changes the URL without a page load when a variant is picked.
setInterval(() => { show().catch(() => {}); }, 2000);
