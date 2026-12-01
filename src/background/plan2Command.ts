// RUN_PLAN, and existing command types the signed plan file maps to a format-2 plan (`commands`).
// Picks the plan from the verified plan file (remote when current, else bundled), checks the typed inputs,
// runs it one at a time and reports counts and a failure record only: never values.
import { pickPlan, selectPlans } from '../lib/planRemote';
import { claimPlanRun, planRunHeld, releasePlanRun } from '../lib/planGate';
import { checkInputs, INTERPRETER_VERSION, type Plan2 } from '../lib/plan2';
import { runPlan2, type Report2 } from '../lib/plan2Run';
import { chromeDriver2 } from './plan2Driver';

export function plan2RunActive(): boolean { return planRunHeld(); }
/** Takes the one run slot now (synchronously). The caller releases it with releasePlan2Run, or hands it to runPlanCommand with claimed=true. */
export const claimPlan2Run = claimPlanRun;
export const releasePlan2Run = releasePlanRun;

export type PlanLookup = { kind: 'plan'; name: string; plan: Plan2; version: number } | { kind: 'unavailable'; name: string; reason: string } | { kind: 'unknown'; name: string };

/** The named plan from the selected plan file only. A plan the verified remote file dropped is revoked: the bundled copy is not used. */
export async function lookupPlan(name: string): Promise<PlanLookup> {
  const got = pickPlan(await selectPlans(), name);
  if (got.kind === 'plan') return { kind: 'plan', name, plan: got.plan, version: got.version };
  if (got.kind === 'unavailable') return { kind: 'unavailable', name, reason: got.reason };
  return { kind: 'unknown', name };
}

/** The plan a command type maps to, if the plan file maps it, the plan runs here and the payload fits its inputs. Else null: the built-in runner handles it. */
export async function mappedPlanFor(type: string, payload?: string | null): Promise<string | null> {
  const sel = await selectPlans();
  const name = sel.file?.commands?.[type];
  if (!name) return null;
  const found = await lookupPlan(name);
  if (found.kind !== 'plan') return null;
  let p: unknown = null;
  try { p = payload ? JSON.parse(payload) : null; } catch { return null; }
  return checkInputs(found.plan, p).ok ? name : null;
}

export type PlanCommandOutcome = { status: 'done' | 'failed'; result: Record<string, unknown> };

export async function runPlanCommand(
  base: string, headers: Record<string, string>, name: string, inputs: unknown, commandId: number, doFetch: typeof fetch = fetch, claimed = false,
): Promise<PlanCommandOutcome> {
  const failed = (error: string): PlanCommandOutcome => ({ status: 'failed', result: { error, plan: name, interpreter: INTERPRETER_VERSION } });
  if (!claimed && !claimPlanRun()) return failed('run-busy');
  try {
    if (!/^[A-Za-z][A-Za-z0-9_-]{0,47}$/.test(name)) return failed('bad plan name');
    const found = await lookupPlan(name);
    if (found.kind === 'unknown') return failed('unknown plan');
    if (found.kind === 'unavailable') return failed(/^needs /.test(found.reason) ? `extension too old for plan ${name}` : `plan ${name} is unavailable: ${found.reason}`.slice(0, 200));
    let trackerHost = '';
    try { trackerHost = new URL(base).hostname.toLowerCase(); } catch { /* none */ }
    const chk = checkInputs(found.plan, inputs, trackerHost);
    if (!chk.ok) return failed(chk.detail);
    const rep: Report2 = await runPlan2(name, found.plan, found.version, chromeDriver2(base, headers, doFetch, found.plan.hosts, trackerHost), chk.values, { commandId, trackerHost });
    const f = rep.result.failure;
    return { status: rep.status, result: rep.status === 'done' ? { ...rep.result } : { error: f ? `${f.code} at ${f.stepId}` : 'failed', ...rep.result } };
  } catch {
    return failed('error');
  } finally {
    if (!claimed) releasePlanRun();
  }
}
