import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asinFromPath, bestPerGroup } from '../src/lib/asinPrices.ts';

test('asinFromPath reads product pages only', () => {
  assert.equal(asinFromPath('/Some-Name/dp/b000test01/ref=sr_1_1'), 'B000TEST01');
  assert.equal(asinFromPath('/gp/product/B000TEST02'), 'B000TEST02');
  assert.equal(asinFromPath('/dp/B000TEST03'), 'B000TEST03');
  assert.equal(asinFromPath('/gp/your-account/order-details'), null);
  assert.equal(asinFromPath('/dp/B000TEST0'), null);
  assert.equal(asinFromPath('/s'), null);
});

test('bestPerGroup keeps the highest payout of each group, best group first', () => {
  const rows = bestPerGroup([
    { group: 'BG', title: 'c', payout: 41.5, retail: 30 },
    { group: 'BFMR', title: 'a', payout: 40, retail: 30 },
    { group: 'BFMR', title: 'b', payout: 45, retail: null },
  ]);
  assert.deepEqual(rows, [{ group: 'BFMR', payout: 45 }, { group: 'BG', payout: 41.5 }]);
});
