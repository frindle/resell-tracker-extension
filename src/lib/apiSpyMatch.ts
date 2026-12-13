// Which group site an API-spy entry came from, and which Buying Group calls
// change a commitment. The URL patterns are scrape-config data (the apiSpy
// entry); the group names and the order they are tried in are code.
import { getScrape } from './scrapeConfig.ts';

const SPY_GROUPS: readonly [pattern: string, group: string][] = [
  ['cardcenterUrl', 'CC'],
  ['buyinggroupUrl', 'BG'],
  ['bfmrUrl', 'BFMR'],
  ['bigskyUrl', 'BigSky'],
];

/** The group an API call belongs to (CC, BG, BFMR, BigSky), or null. */
export function classifyGroup(url: string): string | null {
  const S = getScrape('apiSpy');
  for (const [pattern, group] of SPY_GROUPS) if (S.regex(pattern, 'i').test(url)) return group;
  return null;
}

/** A Buying Group call that edits, creates, deletes, updates or cancels a commitment. */
export function isBgCommitmentWrite(url: string): boolean {
  return getScrape('apiSpy').regex('bgCommitmentWrite', 'i').test(url);
}
