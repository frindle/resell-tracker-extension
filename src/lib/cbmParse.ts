// Cashback Monitor store pages: the portal rate tables, and the store page
// address. Selectors, the column positions, the "no rate" pattern, the
// heading that means plain cashback, and the address template are
// scrape-config data (the cashbackmonitor entry).
import type { ResolvedScrape } from './scrapeConfig.ts';

export const CBM_DOMAIN = 'cashbackmonitor.com';

export interface CbmRate {
  portal: string;
  rate: string;
  category: string | null;
}

function safeMatches(el: Element, selector: string): boolean {
  if (!selector) return false;
  try { return el.matches(selector); } catch { return false; }
}

const index = (v: string | undefined, fallback: number) => {
  const n = Number.parseInt(v ?? '', 10);
  return Number.isInteger(n) && n >= 0 ? n : fallback;
};

/**
 * Every rate row on the page, in page order. Each rate table may sit under a
 * section heading (Cashback, Travel Miles/Points, ...); anything but the
 * cashback heading goes into the row's category.
 */
export function parseCbmRates(root: ParentNode, S: ResolvedScrape): CbmRate[] {
  const sel = S.selectors;
  const portalAt = index(S.labels.portalCellIndex, 1);
  const rateAt = index(S.labels.rateCellIndex, 2);
  const noRate = S.regex('noRate');
  const cashback = (S.labels.cashbackHeading ?? '').toLowerCase();
  const rates: CbmRate[] = [];
  let currentCategory: string | null = null;

  // Elements in document order (what a TreeWalker over the body visits).
  for (const el of Array.from(root.querySelectorAll('*'))) {
    if (safeMatches(el, sel.sectionHeading)) {
      const text = el.textContent?.trim() ?? '';
      if (text && text.length < 60) {
        currentCategory = text.toLowerCase() === cashback ? null : text;
      }
    }

    if (safeMatches(el, sel.rateTable)) {
      el.querySelectorAll(sel.rateRow).forEach(row => {
        const cells = row.querySelectorAll(sel.rateCell);
        if (cells.length < portalAt + 1) return;
        const portal = cells[portalAt]?.querySelector(sel.portalLink)?.textContent?.trim();
        const rate = cells[rateAt]?.querySelector(sel.rate)?.textContent?.trim();
        if (portal && rate && !noRate.test(rate)) {
          rates.push({ portal, rate, category: currentCategory });
        }
      });
    }
  }

  return rates;
}

/** The merchant named in a store page path ("/cashback-store/best-buy/" -> "Best Buy"), or null. */
export function merchantFromPath(pathname: string, S: ResolvedScrape): string | null {
  const m = pathname.match(S.regex('storePath'));
  return m ? m[1].replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : null;
}

const storeSlug = (merchant: string, S: ResolvedScrape) => merchant.toLowerCase().replace(/\s+/g, '-').replace(S.regex('slugDrop', 'g'), '');

/** The store page the background opens for a merchant (urls.store with {slug} and {vendor}), or '' when it is not on the site. */
export function cbmStoreUrl(merchant: string, S: ResolvedScrape): string {
  const slug = storeSlug(merchant, S);
  if (!slug.replace(/-/g, '')) return '';
  return S.url('store', CBM_DOMAIN, { slug, vendor: encodeURIComponent(merchant) });
}

/** The site's own link to a portal's page for a merchant, as its store pages write it (urls.goTo), or ''. */
export function cbmPortalUrl(portal: string, merchant: string, S: ResolvedScrape): string {
  const slug = storeSlug(merchant, S);
  if (!slug.replace(/-/g, '') || !portal.trim()) return '';
  return S.url('goTo', CBM_DOMAIN, { portal: encodeURIComponent(portal.trim().replace(/\s+/g, '-')), slug });
}
