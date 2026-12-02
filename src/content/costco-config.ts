// Isolated world, document_start on the Costco account pages: hands the
// scrape config in effect (cached from the tracker) to the MAIN-world
// interceptor, which has no chrome.* access and starts from the bundled
// defaults. Only names and paths cross over (see costcoPage.ts CaptureConfig);
// the interceptor checks each field before using it.
import { getScrape, initScrapeConfig } from '../lib/scrapeConfig';
import { CAPTURE_CONFIG_MESSAGE, CAPTURE_CONFIG_REQUEST, captureConfig } from '../lib/costcoPage';

let ready = false;

function post() {
  window.postMessage({ [CAPTURE_CONFIG_MESSAGE]: captureConfig(getScrape('costco')) }, location.origin);
}

window.addEventListener('message', (e: MessageEvent) => {
  if (e.source !== window || e.origin !== location.origin) return;
  if (!ready || !e.data || typeof e.data !== 'object' || !(e.data as Record<string, unknown>)[CAPTURE_CONFIG_REQUEST]) return;
  post();
});

initScrapeConfig().then(() => { ready = true; post(); }).catch(() => {});
