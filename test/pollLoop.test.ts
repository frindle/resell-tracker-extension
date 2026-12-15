import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPollLoop } from '../src/lib/pollLoop.ts';

test('polls again right after a poll that ran something, stops when one runs nothing', async () => {
  const answers = [2, 1, 0];
  let calls = 0;
  await createPollLoop(async () => answers[calls++])();
  assert.equal(calls, 3);
});

test('a poll that ran nothing is not repeated', async () => {
  let calls = 0;
  await createPollLoop(async () => { calls++; return 0; })();
  assert.equal(calls, 1);
});

test('a poll already in flight blocks another', async () => {
  let calls = 0;
  let release!: () => void;
  const gate = new Promise<void>(r => { release = r; });
  const run = createPollLoop(async () => { calls++; await gate; return 0; });
  const first = run();
  await run();
  assert.equal(calls, 1);
  release();
  await first;
  await run();
  assert.equal(calls, 2);
});

test('gives up after maxRounds', async () => {
  let calls = 0;
  await createPollLoop(async () => { calls++; return 1; }, 5)();
  assert.equal(calls, 5);
});
