// A run's wait on one Amazon page, and the hold at a page only a person can get past. Values are made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPageWait } from '../src/lib/pageHold.ts';
import { isPersonUrl } from '../src/lib/amazonCapture.ts';

const WAIT = 30_000, HOLD = 600_000;
const r = (state: string, pageId = 'p1', path = '/x') => ({ state, pageId, path });
const make = (stale: string | null = null) => createPageWait(WAIT, 0, stale, HOLD);

test('Amazon check and sign-in addresses need a person; order pages do not', () => {
  for (const p of ['/checkpoint/continue', '/ap/signin?x=1', '/ap/mfa', '/errors/validateCaptcha']) assert.equal(isPersonUrl(`https://www.amazon.com${p}`), true, p);
  for (const p of ['/gp/your-account/order-details?orderID=1', '/your-orders/orders', '/', '/apparel/x']) assert.equal(isPersonUrl(`https://www.amazon.com${p}`), false, p);
  assert.equal(isPersonUrl('not a url'), false);
});

test('a page with no check keeps the normal wait', () => {
  const w = make();
  assert.equal(w.reply(r('busy'), 2000), null);
  assert.equal(w.reply(r('sent'), 4000), null);
  assert.equal(w.deadline, WAIT);
  assert.equal(w.held, false);
  assert.equal(w.timedOut().kind, 'timeout');
});

test('a check page comes to the front once and holds for a person', () => {
  const w = make();
  assert.deepEqual(w.reply(r('blocked'), 3000), { do: 'front' });
  assert.equal(w.reply(r('blocked'), 5000), null);
  assert.equal(w.blocked(5100), null);
  assert.equal(w.deadline, 3000 + HOLD);
  // Nobody came: the run ends as blocked, which leaves the tab open.
  assert.deepEqual(w.timedOut('the tab was still loading'), { kind: 'blocked' });
});

test('a tab closed at a check ends as blocked; on a normal page it is an error', () => {
  const w = make();
  assert.deepEqual(w.closed(), { kind: 'error', message: 'tab closed' });
  w.reply(r('blocked', 'check'), 3000);
  assert.deepEqual(w.closed(), { kind: 'blocked' });
  w.reply(r('busy', 'order'), 60_000);
  w.reply(r('sent', 'order'), 62_000);
  assert.deepEqual(w.closed(), { kind: 'error', message: 'tab closed' });
});

test('once the person is through, the order page gets a normal wait and a full load time', () => {
  const w = make();
  w.reply(r('blocked', 'check'), 3000);
  w.reply(r('blocked', 'check'), 200_000);
  assert.equal(w.reply(r('busy', 'order'), 202_000), null);
  assert.equal(w.age(202_000), 2000);
  assert.equal(w.reply(r('sent', 'order'), 204_000), null);
  assert.equal(w.deadline, 204_000 + WAIT);
  assert.equal(w.timedOut().kind, 'timeout');
  assert.equal(w.pageId(), 'order');
});

test('landing somewhere else after the check asks for the order page once, then leaves the tab open', () => {
  const w = make();
  w.reply(r('blocked', 'check'), 3000);
  assert.equal(w.reply(r('unrecognised', 'home', '/'), 50_000), null);
  assert.deepEqual(w.reply(r('unrecognised', 'home', '/'), 52_000), { do: 'reopen' });
  // The old page still answers until the new one lands: that is not a second failure.
  assert.equal(w.reply(r('unrecognised', 'home', '/'), 54_000), null);
  assert.equal(w.reply(r('unrecognised', 'home', '/'), 56_000), null);
  assert.equal(w.reply(r('unrecognised', 'home2', '/'), 58_000), null);
  assert.deepEqual(w.reply(r('unrecognised', 'home2', '/'), 60_000), { do: 'end', outcome: { kind: 'blocked' } });
});

test('a second check after the first does not end the wait early', () => {
  const w = make();
  w.reply(r('blocked', 'signin'), 3000);
  w.reply(r('unrecognised', 'between'), 50_000);
  assert.equal(w.reply(r('blocked', 'mfa'), 52_000), null);
  assert.equal(w.deadline, 3000 + HOLD);
});

test('without a check, a page that is not an order page still ends the wait', () => {
  const w = make();
  w.reply(r('unrecognised', 'p1', '/gp/help'), 3000);
  assert.deepEqual(w.reply(r('unrecognised', 'p1', '/gp/help'), 5000), { do: 'end', outcome: { kind: 'error', message: 'not an order page: /gp/help' } });
});

test('a check answer from the page before this one is ignored', () => {
  const w = make('old');
  assert.equal(w.reply(r('blocked', 'old'), 3000), null);
  assert.equal(w.held, false);
});
