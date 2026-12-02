import { getScrape, initScrapeConfig } from '../lib/scrapeConfig';
import { merchantFromPath, parseCbmRates } from '../lib/cbmParse';

async function scrapeAndSend() {
  await initScrapeConfig();
  const S = getScrape('cashbackmonitor');
  // Vendor name passed as query param by extension when it opens this page
  const params = new URLSearchParams(location.search);
  const merchant = params.get('vendor') || merchantFromPath(location.pathname, S);
  if (!merchant) return;

  const rates = parseCbmRates(document.body, S);
  // Send rates (or empty) to the background — background handles the POST to the tracker
  // so we avoid cashbackmonitor.com's CSP blocking cross-origin fetch from content scripts
  chrome.runtime.sendMessage({
    type: 'CBM_SCRAPE_DONE',
    merchant,
    rates,
    rateCount: rates.length,
    ok: true,
  }).catch(() => {});
}

// Run after page is idle so JS-rendered rates are in the DOM
if (document.readyState === 'complete') {
  scrapeAndSend().catch(() => {});
} else {
  window.addEventListener('load', () => { scrapeAndSend().catch(() => {}); });
}
