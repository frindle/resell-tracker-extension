import { test } from 'node:test';
import assert from 'node:assert/strict';
import { claimPlanRun, planRunHeld, releasePlanRun } from '../src/lib/planGate.ts';
import { pickPlan } from '../src/lib/planRemote.ts';
import { BUNDLED_PLANS } from '../src/lib/stepPlan.ts';

test('the run slot is taken synchronously: a second claim fails until release', () => {
  assert.equal(claimPlanRun(), true);
  assert.equal(claimPlanRun(), false);
  assert.equal(planRunHeld(), true);
  releasePlanRun();
  assert.equal(claimPlanRun(), true);
  releasePlanRun();
});

test('pickPlan: a plan missing from the selected (verified remote) file is not taken from the bundled one', () => {
  const bundled = BUNDLED_PLANS!;
  assert.equal(pickPlan({ file: bundled, source: 'bundled' } as never, 'amazonReturnLabel').kind, 'plan');
  const remote = { ...bundled, plans2: {}, unavailable: {} };
  assert.equal(pickPlan({ file: remote, source: 'remote' } as never, 'amazonReturnLabel').kind, 'unknown');
  const un = { ...bundled, plans2: {}, unavailable: { amazonReturnLabel: 'needs x' } };
  assert.equal(pickPlan({ file: un, source: 'remote' } as never, 'amazonReturnLabel').kind, 'unavailable');
});
