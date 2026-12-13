// Runs in MAIN world at document_start — wraps fetch AND XHR to capture the
// token Costco's own app uses for ecom-api calls, then stores it for our sync.
import { getScrape } from '../lib/scrapeConfig';
import { CAPTURE_CONFIG_MESSAGE, CAPTURE_CONFIG_REQUEST, captureConfig, readCaptureConfig, type CaptureConfig } from '../lib/costcoPage';
import { captureGraphqlResponse, isGraphqlUrl, pickAuth } from '../lib/costcoCapture';

console.log('[CST-INT] interceptor script executing');

// MAIN world: no chrome.* here. Start from the bundled defaults
// (src/lib/scrapeConfig.default.json); the isolated-world bridge
// (content/costco-config.ts) posts the scrape config in effect, which
// replaces them once it arrives.
let cfg: CaptureConfig = captureConfig(getScrape('costco'));
window.addEventListener('message', (e: MessageEvent) => {
  if (e.source !== window || e.origin !== location.origin) return;
  const raw = e.data && typeof e.data === 'object' ? (e.data as Record<string, unknown>)[CAPTURE_CONFIG_MESSAGE] : undefined;
  if (raw === undefined) return;
  const next = readCaptureConfig(raw);
  if (next) cfg = next;
});
// The bridge posts once when it has the config; ask again in case that was before this listener existed.
window.postMessage({ [CAPTURE_CONFIG_REQUEST]: true }, location.origin);

(function () {
  // Save pristine fetch before any page scripts wrap it
  (window as unknown as Record<string, unknown>).__origFetch = window.fetch.bind(window);
  console.log('[CST-INT] __origFetch saved, interceptor installed');

  function headersToPlain(h: HeadersInit | undefined): Record<string, string> {
    if (!h) return {};
    if (h instanceof Headers) {
      const out: Record<string, string> = {};
      h.forEach((v, k) => { out[k.toLowerCase()] = v; });
      return out;
    }
    if (Array.isArray(h)) {
      const out: Record<string, string> = {};
      for (const [k, v] of h) out[k.toLowerCase()] = v;
      return out;
    }
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(h as Record<string, string>)) out[k.toLowerCase()] = v;
    return out;
  }

  function tryCapture(url: string, headers: Record<string, string>) {
    if (!url.includes(cfg.apiHost)) return;
    console.log('[CST-INT] ecom-api →', url);
    console.log('[CST-INT] all headers:', JSON.stringify(headers));
    const auth = pickAuth(url, headers, cfg);
    if (auth) {
      console.log('[CST-INT] captured ecom-api auth token');
      (window as unknown as Record<string, unknown>).__costcoAuth = auth;
    }
  }

  const w = window as unknown as Record<string, unknown>;
  const log = (...a: unknown[]) => console.log(...a);

  // Wrap fetch
  const origFetch = (window as unknown as Record<string, unknown>).__origFetch as typeof fetch;
  window.fetch = async function (input, init) {
    const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
    tryCapture(url, headersToPlain(init?.headers));
    const res = await origFetch(input, init);
    if (url.includes(cfg.apiHost)) {
      console.log('[CST-INT] response ←', url, res.status, res.ok ? 'OK' : 'FAIL');
      if (res.ok && isGraphqlUrl(url, cfg)) {
        res.clone().json().then((data: unknown) => {
          captureGraphqlResponse(w, data, cfg, log, 'fetch: ');
        }).catch(() => {});
      }
    }
    return res;
  };

  // Wrap XHR — capture headers and responses
  const origOpen = XMLHttpRequest.prototype.open;
  const origSetHeader = XMLHttpRequest.prototype.setRequestHeader;
  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method: string, url: string, ...rest: unknown[]) {
    (this as unknown as Record<string, unknown>).__xhrUrl = url;
    (this as unknown as Record<string, unknown>).__xhrHeaders = {};
    return (origOpen as Function).call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.setRequestHeader = function (name: string, value: string) {
    const self = this as unknown as Record<string, unknown>;
    const h = self.__xhrHeaders as Record<string, string>;
    h[name.toLowerCase()] = value;
    tryCapture((self.__xhrUrl as string) ?? '', h);
    return (origSetHeader as Function).call(this, name, value);
  };
  XMLHttpRequest.prototype.send = function (body?: Document | XMLHttpRequestBodyInit | null) {
    const self = this as unknown as Record<string, unknown>;
    const url = (self.__xhrUrl as string) ?? '';
    if (url.includes(cfg.apiHost)) {
      this.addEventListener('load', function () {
        console.log('[CST-INT] XHR response ←', url, this.status, this.status < 400 ? 'OK' : 'FAIL');
        if (this.status < 400 && isGraphqlUrl(url, cfg)) {
          try {
            captureGraphqlResponse(w, JSON.parse(this.responseText), cfg, log);
          } catch { /* skip */ }
        }
      });
    }
    return (origSend as Function).call(this, body);
  };
})();
