// One format-2 plan runs at a time. The slot is taken synchronously (before any await), so two polls that overlap
// cannot both pass the check and then fail one command with run-busy.
let held = false;
export function claimPlanRun(): boolean { if (held) return false; held = true; return true; }
export function releasePlanRun(): void { held = false; }
export function planRunHeld(): boolean { return held; }
