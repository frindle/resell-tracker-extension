// A tracking number -> that carrier's own tracking page, for links on the buying-group sites that go through a
// tracking aggregator (AfterShip). Number formats follow the tracker's lib/carrier.ts and lib/trackingUrl.ts.
// A number no carrier format matches gives null: the caller then leaves the link alone.

const UPS_1Z = /^1Z[0-9A-Z]{6}[0-9A-Z]{2}[0-9]{8,9}$/i;
const AMAZON_TBA = /^TBA\d{9,15}$/i;
const FEDEX_96 = /^96\d{18,20}$/;
const USPS_PREFIXED = /^(92|93|94|82|70|23|03)\d{18,20}$/;
const USPS_INTL = /^[A-Z]{2}\d{9}US$/i;
const FEDEX_12_WEIGHTS = [3, 1, 7, 3, 1, 7, 3, 1, 7, 3, 1];

function fedex12Ok(n: string): boolean {
  if (!/^\d{12}$/.test(n)) return false;
  let sum = 0;
  for (let i = 0; i < 11; i++) sum += Number(n[i]) * FEDEX_12_WEIGHTS[i];
  return (sum % 11) % 10 === Number(n[11]);
}

export function trackingPageFor(raw: string): string | null {
  const n = raw.trim().replace(/\s+/g, '');
  if (AMAZON_TBA.test(n)) return `https://track.amazon.com/tracking/${encodeURIComponent(n.toUpperCase())}`;
  if (UPS_1Z.test(n)) return `https://www.ups.com/track?tracknum=${n.toUpperCase()}`;
  if (FEDEX_96.test(n) || /^\d{20}$/.test(n) || /^\d{15}$/.test(n) || fedex12Ok(n)) return `https://www.fedex.com/fedextrack/?trknbr=${n}`;
  if (USPS_PREFIXED.test(n) || USPS_INTL.test(n)) return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${n.toUpperCase()}`;
  return null;
}

/**
 * An AfterShip link's carrier tracking page. The number is read from the address only (a path segment such as
 * /ups/1Z... or /1Z..., or a query value such as tracking-numbers=...); no page is fetched.
 */
export function aftershipTarget(href: string): string | null {
  let u: URL;
  try { u = new URL(href); } catch { return null; }
  const candidates = [...u.pathname.split('/'), ...[...u.searchParams.values()].flatMap(v => v.split(','))];
  for (const c of candidates) {
    let seg = c;
    try { seg = decodeURIComponent(c); } catch { /* keep raw */ }
    const url = seg ? trackingPageFor(seg) : null;
    if (url) return url;
  }
  return null;
}
