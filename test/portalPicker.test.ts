import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GROUP_TAB_TTL_MS, liveGroupTabs, parsePickerData, pickerDue, rateAge } from '../src/lib/portalPicker.ts';

const NOW = Date.parse('2026-12-10T12:00:00Z');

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

test('parsePickerData keeps the tracker order, links only http(s), shows ages', () => {
  const d = parsePickerData({
    merchant: 'Best Buy',
    rates: [
      { portal: 'Rebates', rate: '4%', clickUrl: null, ratesAt: '2026-12-10T01:00:00Z' },
      { portal: 'TopCashback', rate: '2%', clickUrl: 'https://portal.example/bb', ratesAt: '2026-12-07T00:00:00Z' },
      { portal: 'Bad', rate: '1%', clickUrl: 'javascript:alert(1)', ratesAt: 'nope' },
      { portal: '', rate: '9%' },
    ],
  }, NOW);
  assert.equal(d?.merchant, 'Best Buy');
  assert.deepEqual(d?.rows.map(r => [r.portal, r.rate, r.link, r.age]), [
    ['Rebates', '4%', null, 'today'],
    ['TopCashback', '2%', 'https://portal.example/bb', '3 days old'],
    ['Bad', '1%', null, 'age unknown'],
  ]);
});

test('parsePickerData: no list or an empty one is no picker', () => {
  assert.equal(parsePickerData({ merchant: 'X', best: { portal: 'A', rate: '1%' } }, NOW), null);
  assert.equal(parsePickerData({ rates: [] }, NOW), null);
  assert.equal(parsePickerData(null, NOW), null);
  assert.equal(rateAge('2026-12-09T00:00:00Z', NOW), '1 day old');
});
