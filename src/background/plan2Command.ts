// RUN_PLAN, and existing command types the signed plan file maps to a format-2 plan (`commands`).
// Picks the plan from the verified plan file (remote when current, else bundled), checks the typed inputs,
// runs it one at a time and reports counts and a failure record only: never values.
import { BUNDLED_PLANS } from '../lib/stepPlan';
import { selectPlans } from '../lib/planRemote';
import { checkInputs, INTERPRETER_VERSION, type Plan2 } from '../lib/plan2';
import { runPlan2, type Report2 } from '../lib/plan2Run';
import { chromeDriver2 } from './plan2Driver';

let running = false;
export function plan2RunActive(): boolean { return running; }

export type PlanLookup = { kind: 'plan'; name: string; plan: Plan2; version: number } | { kind: 'unavailable'; name: string; reason: string } | { kind: 'unknown'; name: string };

/** The named plan from the remote file when it has it (or marks it unavailable), else the bundled file. */
export async function lookupPlan(name: string): Promise<PlanLookup> {
  const sel = await selectPlans();
  for (const f of [sel.file, BUNDLED_PLANS]) {
    const p = f?.plans2?.[name];
    if (f && p) return { kind: 'plan', name, plan: p, version: f.version };
    const why = f?.unavailable?.[name];
    if (why && f === sel.file) return { kind: 'unavailable', name, reason: why };
  }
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
  base: string, headers: Record<string, string>, name: string, inputs: unknown, commandId: number, doFetch: typeof fetch = fetch,
): Promise<PlanCommandOutcome> {
  const failed = (error: string): PlanCommandOutcome => ({ status: 'failed', result: { error, plan: name, interpreter: INTERPRETER_VERSION } });
  if (!/^[A-Za-z][A-Za-z0-9_-]{0,47}$/.test(name)) return failed('bad plan name');
  const found = await lookupPlan(name);
  if (found.kind === 'unknown') return failed('unknown plan');
  if (found.kind === 'unavailable') return failed(/^needs /.test(found.reason) ? `extension too old for plan ${name}` : `plan ${name} is unavailable: ${found.reason}`.slice(0, 200));
  let trackerHost = '';
  try { trackerHost = new URL(base).hostname.toLowerCase(); } catch { /* none */ }
  const chk = checkInputs(found.plan, inputs, trackerHost);
  if (!chk.ok) return failed(chk.detail);
  if (running) return failed('run-busy');
  running = true;
  try {
    const rep: Report2 = await runPlan2(name, found.plan, found.version, chromeDriver2(base, headers, doFetch), chk.values, { commandId, trackerHost });
    const f = rep.result.failure;
    return { status: rep.status, result: rep.status === 'done' ? { ...rep.result } : { error: f ? `${f.code} at ${f.stepId}` : 'failed', ...rep.result } };
  } catch {
    return failed('error');
  } finally {
    running = false;
  }
}
