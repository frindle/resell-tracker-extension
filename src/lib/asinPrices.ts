// The ASIN of an Amazon product page, and the rows of the price box. Pure, so they can be tested.

export type AsinPrice = { group: string; title: string; payout: number; retail: number | null };

/** /dp/<ASIN> or /gp/product/<ASIN> on an Amazon path, upper-case; null for any other page. */
export function asinFromPath(pathname: string): string | null {
  const m = /\/(?:dp|gp\/product)\/([A-Za-z0-9]{10})(?:[/?#]|$)/.exec(pathname);
  return m ? m[1].toUpperCase() : null;
}

/** One line per group: the best payout among its deals, highest first. */
export function bestPerGroup(prices: AsinPrice[]): { group: string; payout: number }[] {
  const best = new Map<string, number>();
  for (const p of prices) if (p.payout > (best.get(p.group) ?? 0)) best.set(p.group, p.payout);
  return [...best].map(([group, payout]) => ({ group, payout })).sort((a, b) => b.payout - a.payout);
}
