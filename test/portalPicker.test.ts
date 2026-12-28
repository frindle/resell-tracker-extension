import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { GROUP_TAB_TTL_MS, liveGroupTabs, parsePickerData, pickerDue, rateAge, splitRate } from '../src/lib/portalPicker.ts';
import { showPortalPicker } from '../src/lib/portalPickerPage.ts';
import { getScrape } from '../src/lib/scrapeConfig.ts';

const NOW = Date.parse('2026-12-10T12:00:00Z');
const S = getScrape('cashbackmonitor');

test('the picker shows only on a marked tab that loaded a merchant page', () => {
  assert.equal(pickerDue(undefined, 'https://www.bestbuy.com/x', NOW), false); // ordinary browsing: never marked
  assert.equal(pickerDue(NOW - 1000, 'https://www.bestbuy.com/x', NOW), true);
  assert.equal(pickerDue(NOW - GROUP_TAB_TTL_MS - 1, 'https://www.bestbuy.com/x', NOW), false);
  assert.equal(pickerDue(NOW, 'https://track.aftership.com/x', NOW), false);
  assert.equal(pickerDue(NOW, 'https://www.ups.com/track', NOW), false);
  assert.equal(pickerDue(NOW, 'https://www.bfmr.com/deals', NOW), false);
  assert.equal(pickerDue(NOW, 'https://t.example.com/go', NOW, 't.example.com'), false);
  assert.equal(pickerDue(NOW, 'http://www.bestbuy.com/x', NOW), false);
  assert.equal(pickerDue(NOW, undefined, NOW), false);
});

test('liveGroupTabs drops expired marks', () => {
  assert.deepEqual(liveGroupTabs({ '1': NOW - 5, '2': NOW - GROUP_TAB_TTL_MS - 1 }, NOW), { '1': NOW - 5 });
  assert.deepEqual(liveGroupTabs(undefined, NOW), {});
});

test('parsePickerData keeps the tracker order, links every portal, drops zero rates, notes only older ages', () => {
  const d = parsePickerData({
    merchant: 'Best Buy',
    rates: [
      { portal: 'Rebates', rate: '4%', clickUrl: null, ratesAt: '2026-12-10T01:00:00Z' },
      { portal: 'TopCashback', rate: '2%', clickUrl: 'https://portal.example/bb', ratesAt: '2026-12-07T00:00:00Z' },
      { portal: 'Air Miles (US)', rate: '1% (10%*)', clickUrl: 'javascript:alert(1)', ratesAt: 'nope' },
      { portal: 'Nothing', rate: '0 pt.', ratesAt: '2026-12-10T01:00:00Z' },
      { portal: '', rate: '9%' },
    ],
  }, NOW, S);
  assert.equal(d?.merchant, 'Best Buy');
  assert.equal(d?.updated, 'today');
  assert.equal(d?.storeLink, 'https://www.cashbackmonitor.com/cashback-store/best-buy/?vendor=Best%20Buy');
  assert.deepEqual(d?.rows.map(r => [r.portal, r.rate, r.note, r.link]), [
    ['Rebates', '4%', '', 'https://www.cashbackmonitor.com/go-to/Rebates/best-buy/'],
    ['TopCashback', '2%', '3 days old', 'https://portal.example/bb'],
    ['Air Miles (US)', '1%', '10% for new or subscribed members, age unknown', 'https://www.cashbackmonitor.com/go-to/Air-Miles-(US)/best-buy/'],
  ]);
});

test('splitRate turns the bracketed part into a plain note', () => {
  assert.deepEqual(splitRate('Up to 7% ($50**)'), { rate: 'Up to 7%', note: '$50 max per order' });
  assert.deepEqual(splitRate('2.8% (4 pt./$)'), { rate: '2.8%', note: '4 pt./$' });
  assert.deepEqual(splitRate('10 (2) mi./$'), { rate: '10 (2) mi./$', note: '' });
  assert.deepEqual(splitRate('15%'), { rate: '15%', note: '' });
});

test('parsePickerData: no list or an empty one is no picker', () => {
  assert.equal(parsePickerData({ merchant: 'X', best: { portal: 'A', rate: '1%' } }, NOW, S), null);
  assert.equal(parsePickerData({ rates: [] }, NOW, S), null);
  assert.equal(parsePickerData(null, NOW, S), null);
  assert.equal(rateAge('2026-12-09T00:00:00Z', NOW), '1 day old');
});

test('the picker shows the best five as links in a new tab, the rest after a click', () => {
  const { document, window } = parseHTML('<!doctype html><html><body></body></html>');
  let root: ParentNode | undefined;
  const create = document.createElement.bind(document);
  // The picker's shadow root is closed: catch it as it is made.
  document.createElement = ((tag: string) => {
    const el = create(tag);
    el.attachShadow = () => { root = create('div'); return root as unknown as ShadowRoot; };
    return el;
  }) as typeof document.createElement;
  const g = globalThis as { document?: unknown };
  const before = g.document;
  g.document = document;
  try {
    showPortalPicker(parsePickerData({ merchant: 'Best Buy', rates: [9, 8, 7, 6, 5, 4, 3].map(n => ({ portal: `P${n}`, rate: `${n}%`, ratesAt: '2026-12-10T01:00:00Z' })) }, NOW, S)!);
    const links = () => [...root!.querySelectorAll('a.row')];
    assert.equal(links().length, 5);
    assert.equal(links()[0].getAttribute('href'), 'https://www.cashbackmonitor.com/go-to/P9/best-buy/');
    assert.equal(links()[0].getAttribute('target'), '_blank');
    const more = root!.querySelector('button.more')!;
    assert.equal(more.textContent, 'Show 2 more');
    more.dispatchEvent(new window.Event('click'));
    assert.equal(links().length, 7);
    assert.equal(root!.querySelector('button.more'), null);
  } finally { g.document = before; }
});
