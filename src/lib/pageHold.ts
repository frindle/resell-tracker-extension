// How long a run waits on one Amazon page, and what it does at a page only a person can get past (sign-in,
// CAPTCHA, Amazon's /checkpoint/ page): bring it to the front once, hold there, then carry on reading.
// The run never clicks or answers a check itself. No chrome.* in here, so it runs under plain node.
import { BOT_HOLD_MS, botHold } from './egiftCommand.ts';
import { createPokeJudge, parsePokeReply } from './capturePoke.ts';
import type { PageOutcome } from './syncRun.ts';

/** front: show the tab to a person. reopen: load the wanted page again. end: the wait is over. */
export type WaitStep = { do: 'front' } | { do: 'reopen' } | { do: 'end'; outcome: PageOutcome } | null;

export function createPageWait(waitMs: number, now: number, stalePageId: string | null = null, holdMs = BOT_HOLD_MS) {
  const hold = botHold(waitMs, now, holdMs);
  let judge = createPokeJudge(stalePageId);
  let atCheck = false;
  let reopened = false;
  let from = now;

  const blocked = (t: number): WaitStep => {
    atCheck = true;
    from = t;
    return hold.seen(true, t) ? { do: 'front' } : null;
  };

  return {
    get deadline(): number { return hold.deadline; },
    get held(): boolean { return hold.held; },
    /** How long the page now showing has had to load. Time spent at a check does not count, or the page after it would be read half-built. */
    age: (t: number): number => t - from,
    pageId: () => judge.pageId(),
    blocked,
    /** One answer from the page. */
    reply(raw: unknown, t: number): WaitStep {
      const r = parsePokeReply(raw);
      const outcome = judge.reply(raw);
      if (!r || judge.pageId() !== r.pageId) return null; // no answer, or the page before this one
      if (r.state === 'blocked') return blocked(t);
      if (r.state === 'busy') return null;
      atCheck = false;
      hold.seen(false, t);
      if (!outcome) return null;
      if (!hold.held) return { do: 'end', outcome };
      // Past the check, but Amazon landed somewhere else (its home page): ask for the order page once more.
      if (!reopened) {
        reopened = true;
        from = t;
        judge = createPokeJudge(r.pageId);
        return { do: 'reopen' };
      }
      // Still not there. A person was just using this tab, so it ends as blocked, which leaves it open.
      return { do: 'end', outcome: { kind: 'blocked' } };
    },
    /** The outcome when the tab is closed: at a check nobody got past it, so the tracker must hear blocked. */
    closed: (): PageOutcome => (atCheck ? { kind: 'blocked' } : { kind: 'error', message: 'tab closed' }),
    /** The outcome when the deadline passes. */
    timedOut: (note?: string): PageOutcome => (atCheck ? { kind: 'blocked' } : { kind: 'timeout', note: note ?? judge.note() }),
  };
}
