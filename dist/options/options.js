"use strict";
(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __esm = (fn, res) => function __init() {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  };
  var __commonJS = (cb, mod) => function __require() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // node_modules/webextension-polyfill/dist/browser-polyfill.min.js
  var require_browser_polyfill_min = __commonJS({
    "node_modules/webextension-polyfill/dist/browser-polyfill.min.js"(exports, module) {
      (function(a, b) {
        if ("function" == typeof define && define.amd) define("webextension-polyfill", ["module"], b);
        else if ("undefined" != typeof exports) b(module);
        else {
          var c = { exports: {} };
          b(c), a.browser = c.exports;
        }
      })("undefined" == typeof globalThis ? "undefined" == typeof self ? exports : self : globalThis, function(a) {
        "use strict";
        if (!(globalThis.chrome && globalThis.chrome.runtime && globalThis.chrome.runtime.id)) throw new Error("This script should only be loaded in a browser extension.");
        if (!(globalThis.browser && globalThis.browser.runtime && globalThis.browser.runtime.id)) {
          a.exports = ((a2) => {
            const b = { alarms: { clear: { minArgs: 0, maxArgs: 1 }, clearAll: { minArgs: 0, maxArgs: 0 }, get: { minArgs: 0, maxArgs: 1 }, getAll: { minArgs: 0, maxArgs: 0 } }, bookmarks: { create: { minArgs: 1, maxArgs: 1 }, get: { minArgs: 1, maxArgs: 1 }, getChildren: { minArgs: 1, maxArgs: 1 }, getRecent: { minArgs: 1, maxArgs: 1 }, getSubTree: { minArgs: 1, maxArgs: 1 }, getTree: { minArgs: 0, maxArgs: 0 }, move: { minArgs: 2, maxArgs: 2 }, remove: { minArgs: 1, maxArgs: 1 }, removeTree: { minArgs: 1, maxArgs: 1 }, search: { minArgs: 1, maxArgs: 1 }, update: { minArgs: 2, maxArgs: 2 } }, browserAction: { disable: { minArgs: 0, maxArgs: 1, fallbackToNoCallback: true }, enable: { minArgs: 0, maxArgs: 1, fallbackToNoCallback: true }, getBadgeBackgroundColor: { minArgs: 1, maxArgs: 1 }, getBadgeText: { minArgs: 1, maxArgs: 1 }, getPopup: { minArgs: 1, maxArgs: 1 }, getTitle: { minArgs: 1, maxArgs: 1 }, openPopup: { minArgs: 0, maxArgs: 0 }, setBadgeBackgroundColor: { minArgs: 1, maxArgs: 1, fallbackToNoCallback: true }, setBadgeText: { minArgs: 1, maxArgs: 1, fallbackToNoCallback: true }, setIcon: { minArgs: 1, maxArgs: 1 }, setPopup: { minArgs: 1, maxArgs: 1, fallbackToNoCallback: true }, setTitle: { minArgs: 1, maxArgs: 1, fallbackToNoCallback: true } }, browsingData: { remove: { minArgs: 2, maxArgs: 2 }, removeCache: { minArgs: 1, maxArgs: 1 }, removeCookies: { minArgs: 1, maxArgs: 1 }, removeDownloads: { minArgs: 1, maxArgs: 1 }, removeFormData: { minArgs: 1, maxArgs: 1 }, removeHistory: { minArgs: 1, maxArgs: 1 }, removeLocalStorage: { minArgs: 1, maxArgs: 1 }, removePasswords: { minArgs: 1, maxArgs: 1 }, removePluginData: { minArgs: 1, maxArgs: 1 }, settings: { minArgs: 0, maxArgs: 0 } }, commands: { getAll: { minArgs: 0, maxArgs: 0 } }, contextMenus: { remove: { minArgs: 1, maxArgs: 1 }, removeAll: { minArgs: 0, maxArgs: 0 }, update: { minArgs: 2, maxArgs: 2 } }, cookies: { get: { minArgs: 1, maxArgs: 1 }, getAll: { minArgs: 1, maxArgs: 1 }, getAllCookieStores: { minArgs: 0, maxArgs: 0 }, remove: { minArgs: 1, maxArgs: 1 }, set: { minArgs: 1, maxArgs: 1 } }, devtools: { inspectedWindow: { eval: { minArgs: 1, maxArgs: 2, singleCallbackArg: false } }, panels: { create: { minArgs: 3, maxArgs: 3, singleCallbackArg: true }, elements: { createSidebarPane: { minArgs: 1, maxArgs: 1 } } } }, downloads: { cancel: { minArgs: 1, maxArgs: 1 }, download: { minArgs: 1, maxArgs: 1 }, erase: { minArgs: 1, maxArgs: 1 }, getFileIcon: { minArgs: 1, maxArgs: 2 }, open: { minArgs: 1, maxArgs: 1, fallbackToNoCallback: true }, pause: { minArgs: 1, maxArgs: 1 }, removeFile: { minArgs: 1, maxArgs: 1 }, resume: { minArgs: 1, maxArgs: 1 }, search: { minArgs: 1, maxArgs: 1 }, show: { minArgs: 1, maxArgs: 1, fallbackToNoCallback: true } }, extension: { isAllowedFileSchemeAccess: { minArgs: 0, maxArgs: 0 }, isAllowedIncognitoAccess: { minArgs: 0, maxArgs: 0 } }, history: { addUrl: { minArgs: 1, maxArgs: 1 }, deleteAll: { minArgs: 0, maxArgs: 0 }, deleteRange: { minArgs: 1, maxArgs: 1 }, deleteUrl: { minArgs: 1, maxArgs: 1 }, getVisits: { minArgs: 1, maxArgs: 1 }, search: { minArgs: 1, maxArgs: 1 } }, i18n: { detectLanguage: { minArgs: 1, maxArgs: 1 }, getAcceptLanguages: { minArgs: 0, maxArgs: 0 } }, identity: { launchWebAuthFlow: { minArgs: 1, maxArgs: 1 } }, idle: { queryState: { minArgs: 1, maxArgs: 1 } }, management: { get: { minArgs: 1, maxArgs: 1 }, getAll: { minArgs: 0, maxArgs: 0 }, getSelf: { minArgs: 0, maxArgs: 0 }, setEnabled: { minArgs: 2, maxArgs: 2 }, uninstallSelf: { minArgs: 0, maxArgs: 1 } }, notifications: { clear: { minArgs: 1, maxArgs: 1 }, create: { minArgs: 1, maxArgs: 2 }, getAll: { minArgs: 0, maxArgs: 0 }, getPermissionLevel: { minArgs: 0, maxArgs: 0 }, update: { minArgs: 2, maxArgs: 2 } }, pageAction: { getPopup: { minArgs: 1, maxArgs: 1 }, getTitle: { minArgs: 1, maxArgs: 1 }, hide: { minArgs: 1, maxArgs: 1, fallbackToNoCallback: true }, setIcon: { minArgs: 1, maxArgs: 1 }, setPopup: { minArgs: 1, maxArgs: 1, fallbackToNoCallback: true }, setTitle: { minArgs: 1, maxArgs: 1, fallbackToNoCallback: true }, show: { minArgs: 1, maxArgs: 1, fallbackToNoCallback: true } }, permissions: { contains: { minArgs: 1, maxArgs: 1 }, getAll: { minArgs: 0, maxArgs: 0 }, remove: { minArgs: 1, maxArgs: 1 }, request: { minArgs: 1, maxArgs: 1 } }, runtime: { getBackgroundPage: { minArgs: 0, maxArgs: 0 }, getPlatformInfo: { minArgs: 0, maxArgs: 0 }, openOptionsPage: { minArgs: 0, maxArgs: 0 }, requestUpdateCheck: { minArgs: 0, maxArgs: 0 }, sendMessage: { minArgs: 1, maxArgs: 3 }, sendNativeMessage: { minArgs: 2, maxArgs: 2 }, setUninstallURL: { minArgs: 1, maxArgs: 1 } }, sessions: { getDevices: { minArgs: 0, maxArgs: 1 }, getRecentlyClosed: { minArgs: 0, maxArgs: 1 }, restore: { minArgs: 0, maxArgs: 1 } }, storage: { local: { clear: { minArgs: 0, maxArgs: 0 }, get: { minArgs: 0, maxArgs: 1 }, getBytesInUse: { minArgs: 0, maxArgs: 1 }, remove: { minArgs: 1, maxArgs: 1 }, set: { minArgs: 1, maxArgs: 1 } }, managed: { get: { minArgs: 0, maxArgs: 1 }, getBytesInUse: { minArgs: 0, maxArgs: 1 } }, sync: { clear: { minArgs: 0, maxArgs: 0 }, get: { minArgs: 0, maxArgs: 1 }, getBytesInUse: { minArgs: 0, maxArgs: 1 }, remove: { minArgs: 1, maxArgs: 1 }, set: { minArgs: 1, maxArgs: 1 } } }, tabs: { captureVisibleTab: { minArgs: 0, maxArgs: 2 }, create: { minArgs: 1, maxArgs: 1 }, detectLanguage: { minArgs: 0, maxArgs: 1 }, discard: { minArgs: 0, maxArgs: 1 }, duplicate: { minArgs: 1, maxArgs: 1 }, executeScript: { minArgs: 1, maxArgs: 2 }, get: { minArgs: 1, maxArgs: 1 }, getCurrent: { minArgs: 0, maxArgs: 0 }, getZoom: { minArgs: 0, maxArgs: 1 }, getZoomSettings: { minArgs: 0, maxArgs: 1 }, goBack: { minArgs: 0, maxArgs: 1 }, goForward: { minArgs: 0, maxArgs: 1 }, highlight: { minArgs: 1, maxArgs: 1 }, insertCSS: { minArgs: 1, maxArgs: 2 }, move: { minArgs: 2, maxArgs: 2 }, query: { minArgs: 1, maxArgs: 1 }, reload: { minArgs: 0, maxArgs: 2 }, remove: { minArgs: 1, maxArgs: 1 }, removeCSS: { minArgs: 1, maxArgs: 2 }, sendMessage: { minArgs: 2, maxArgs: 3 }, setZoom: { minArgs: 1, maxArgs: 2 }, setZoomSettings: { minArgs: 1, maxArgs: 2 }, update: { minArgs: 1, maxArgs: 2 } }, topSites: { get: { minArgs: 0, maxArgs: 0 } }, webNavigation: { getAllFrames: { minArgs: 1, maxArgs: 1 }, getFrame: { minArgs: 1, maxArgs: 1 } }, webRequest: { handlerBehaviorChanged: { minArgs: 0, maxArgs: 0 } }, windows: { create: { minArgs: 0, maxArgs: 1 }, get: { minArgs: 1, maxArgs: 2 }, getAll: { minArgs: 0, maxArgs: 1 }, getCurrent: { minArgs: 0, maxArgs: 1 }, getLastFocused: { minArgs: 0, maxArgs: 1 }, remove: { minArgs: 1, maxArgs: 1 }, update: { minArgs: 2, maxArgs: 2 } } };
            if (0 === Object.keys(b).length) throw new Error("api-metadata.json has not been included in browser-polyfill");
            class c extends WeakMap {
              constructor(a3, b2 = void 0) {
                super(b2), this.createItem = a3;
              }
              get(a3) {
                return this.has(a3) || this.set(a3, this.createItem(a3)), super.get(a3);
              }
            }
            const d = (a3) => a3 && "object" == typeof a3 && "function" == typeof a3.then, e = (b2, c2) => (...d2) => {
              a2.runtime.lastError ? b2.reject(new Error(a2.runtime.lastError.message)) : c2.singleCallbackArg || 1 >= d2.length && false !== c2.singleCallbackArg ? b2.resolve(d2[0]) : b2.resolve(d2);
            }, f = (a3) => 1 == a3 ? "argument" : "arguments", g = (a3, b2) => function(c2, ...d2) {
              if (d2.length < b2.minArgs) throw new Error(`Expected at least ${b2.minArgs} ${f(b2.minArgs)} for ${a3}(), got ${d2.length}`);
              if (d2.length > b2.maxArgs) throw new Error(`Expected at most ${b2.maxArgs} ${f(b2.maxArgs)} for ${a3}(), got ${d2.length}`);
              return new Promise((f2, g2) => {
                if (b2.fallbackToNoCallback) try {
                  c2[a3](...d2, e({ resolve: f2, reject: g2 }, b2));
                } catch (e2) {
                  console.warn(`${a3} API method doesn't seem to support the callback parameter, falling back to call it without a callback: `, e2), c2[a3](...d2), b2.fallbackToNoCallback = false, b2.noCallback = true, f2();
                }
                else b2.noCallback ? (c2[a3](...d2), f2()) : c2[a3](...d2, e({ resolve: f2, reject: g2 }, b2));
              });
            }, h = (a3, b2, c2) => new Proxy(b2, { apply(b3, d2, e2) {
              return c2.call(d2, a3, ...e2);
            } });
            let i = Function.call.bind(Object.prototype.hasOwnProperty);
            const j = (a3, b2 = {}, c2 = {}) => {
              let d2 = /* @__PURE__ */ Object.create(null), e2 = Object.create(a3);
              return new Proxy(e2, { has(b3, c3) {
                return c3 in a3 || c3 in d2;
              }, get(e3, f2) {
                if (f2 in d2) return d2[f2];
                if (!(f2 in a3)) return;
                let k2 = a3[f2];
                if ("function" == typeof k2) {
                  if ("function" == typeof b2[f2]) k2 = h(a3, a3[f2], b2[f2]);
                  else if (i(c2, f2)) {
                    let b3 = g(f2, c2[f2]);
                    k2 = h(a3, a3[f2], b3);
                  } else k2 = k2.bind(a3);
                } else if ("object" == typeof k2 && null !== k2 && (i(b2, f2) || i(c2, f2))) k2 = j(k2, b2[f2], c2[f2]);
                else if (i(c2, "*")) k2 = j(k2, b2[f2], c2["*"]);
                else return Object.defineProperty(d2, f2, { configurable: true, enumerable: true, get() {
                  return a3[f2];
                }, set(b3) {
                  a3[f2] = b3;
                } }), k2;
                return d2[f2] = k2, k2;
              }, set(b3, c3, e3) {
                return c3 in d2 ? d2[c3] = e3 : a3[c3] = e3, true;
              }, defineProperty(a4, b3, c3) {
                return Reflect.defineProperty(d2, b3, c3);
              }, deleteProperty(a4, b3) {
                return Reflect.deleteProperty(d2, b3);
              } });
            }, k = (a3) => ({ addListener(b2, c2, ...d2) {
              b2.addListener(a3.get(c2), ...d2);
            }, hasListener(b2, c2) {
              return b2.hasListener(a3.get(c2));
            }, removeListener(b2, c2) {
              b2.removeListener(a3.get(c2));
            } }), l = new c((a3) => "function" == typeof a3 ? function(b2) {
              const c2 = j(b2, {}, { getContent: { minArgs: 0, maxArgs: 0 } });
              a3(c2);
            } : a3), m = new c((a3) => "function" == typeof a3 ? function(b2, c2, e2) {
              let f2, g2, h2 = false, i2 = new Promise((a4) => {
                f2 = function(b3) {
                  h2 = true, a4(b3);
                };
              });
              try {
                g2 = a3(b2, c2, f2);
              } catch (a4) {
                g2 = Promise.reject(a4);
              }
              const j2 = true !== g2 && d(g2);
              if (true !== g2 && !j2 && !h2) return false;
              const k2 = (a4) => {
                a4.then((a5) => {
                  e2(a5);
                }, (a5) => {
                  let b3;
                  b3 = a5 && (a5 instanceof Error || "string" == typeof a5.message) ? a5.message : "An unexpected error occurred", e2({ __mozWebExtensionPolyfillReject__: true, message: b3 });
                }).catch((a5) => {
                  console.error("Failed to send onMessage rejected reply", a5);
                });
              };
              return j2 ? k2(g2) : k2(i2), true;
            } : a3), n = ({ reject: b2, resolve: c2 }, d2) => {
              a2.runtime.lastError ? a2.runtime.lastError.message === "The message port closed before a response was received." ? c2() : b2(new Error(a2.runtime.lastError.message)) : d2 && d2.__mozWebExtensionPolyfillReject__ ? b2(new Error(d2.message)) : c2(d2);
            }, o = (a3, b2, c2, ...d2) => {
              if (d2.length < b2.minArgs) throw new Error(`Expected at least ${b2.minArgs} ${f(b2.minArgs)} for ${a3}(), got ${d2.length}`);
              if (d2.length > b2.maxArgs) throw new Error(`Expected at most ${b2.maxArgs} ${f(b2.maxArgs)} for ${a3}(), got ${d2.length}`);
              return new Promise((a4, b3) => {
                const e2 = n.bind(null, { resolve: a4, reject: b3 });
                d2.push(e2), c2.sendMessage(...d2);
              });
            }, p = { devtools: { network: { onRequestFinished: k(l) } }, runtime: { onMessage: k(m), onMessageExternal: k(m), sendMessage: o.bind(null, "sendMessage", { minArgs: 1, maxArgs: 3 }) }, tabs: { sendMessage: o.bind(null, "sendMessage", { minArgs: 2, maxArgs: 3 }) } }, q = { clear: { minArgs: 1, maxArgs: 1 }, get: { minArgs: 1, maxArgs: 1 }, set: { minArgs: 1, maxArgs: 1 } };
            return b.privacy = { network: { "*": q }, services: { "*": q }, websites: { "*": q } }, j(a2, p, b);
          })(chrome);
        } else a.exports = globalThis.browser;
      });
    }
  });

  // src/lib/storage.ts
  async function getSettings() {
    const result = await chrome.storage.sync.get(Object.keys(DEFAULTS));
    return { ...DEFAULTS, ...result };
  }
  async function saveSettings(settings) {
    await chrome.storage.sync.set(settings);
  }
  async function savePaired(p) {
    await saveSettings({ extensionSecret: p.secret, userId: p.userId, userName: p.userName });
  }
  var import_browser_polyfill_min, DEFAULTS;
  var init_storage = __esm({
    "src/lib/storage.ts"() {
      "use strict";
      import_browser_polyfill_min = __toESM(require_browser_polyfill_min(), 1);
      DEFAULTS = {
        trackerUrl: "",
        apiKey: "",
        extensionSecret: "",
        userId: "",
        userName: "",
        amazonLastSync: "",
        walmartLastSync: "",
        costcoLastSync: "",
        bigskyLastSync: ""
      };
    }
  });

  // src/lib/api.ts
  async function fetchUsers(trackerUrl) {
    await chrome.runtime.sendMessage({ type: "PING" }).catch(() => {
    });
    const res = await chrome.runtime.sendMessage({ type: "FETCH_USERS", trackerUrl });
    if (res?.error) throw new Error(res.error);
    if (!Array.isArray(res)) throw new Error("Unexpected response from background");
    return res.map((u) => ({ id: u.id, name: u.name }));
  }
  var import_browser_polyfill_min2;
  var init_api = __esm({
    "src/lib/api.ts"() {
      "use strict";
      import_browser_polyfill_min2 = __toESM(require_browser_polyfill_min(), 1);
    }
  });

  // src/lib/access.ts
  function originsFor(trackerUrl) {
    const out = [...AMAZON_ORIGINS];
    if (trackerUrl) {
      try {
        const u = new URL(trackerUrl.startsWith("http") ? trackerUrl : `http://${trackerUrl}`);
        out.push(`http://${u.hostname}/*`, `https://${u.hostname}/*`);
      } catch {
      }
    }
    return out;
  }
  var import_browser_polyfill_min3, AMAZON_ORIGINS;
  var init_access = __esm({
    "src/lib/access.ts"() {
      "use strict";
      import_browser_polyfill_min3 = __toESM(require_browser_polyfill_min(), 1);
      AMAZON_ORIGINS = ["https://www.amazon.com/*"];
    }
  });

  // src/lib/tracker-script.ts
  function hostPatternFor(trackerUrl) {
    try {
      const u = new URL(trackerUrl.startsWith("http") ? trackerUrl : `http://${trackerUrl}`);
      return `*://${u.hostname}/*`;
    } catch {
      return null;
    }
  }
  async function registerTrackerScript(pattern) {
    try {
      await chrome.scripting.unregisterContentScripts({ ids: [TRACKER_SCRIPT_ID] });
    } catch {
    }
    await chrome.scripting.registerContentScripts([{
      id: TRACKER_SCRIPT_ID,
      matches: [pattern],
      js: ["content/tracker-status.js"],
      runAt: "document_idle"
    }]);
  }
  async function grantTrackerAccess(trackerUrl) {
    const pattern = hostPatternFor(trackerUrl);
    if (!pattern) return false;
    const origins = originsFor(trackerUrl).filter((o) => !o.includes("amazon.com"));
    await chrome.permissions.request({ origins }).catch(() => false);
    if (!await chrome.permissions.contains({ origins }).catch(() => false)) return false;
    await registerTrackerScript(pattern);
    return true;
  }
  async function ensureTrackerScriptRegistered(trackerUrl) {
    const pattern = hostPatternFor(trackerUrl);
    if (!pattern) return;
    const has = await chrome.permissions.contains({ origins: [pattern] }).catch(() => false);
    if (!has) return;
    await registerTrackerScript(pattern);
  }
  var import_browser_polyfill_min4, TRACKER_SCRIPT_ID;
  var init_tracker_script = __esm({
    "src/lib/tracker-script.ts"() {
      "use strict";
      import_browser_polyfill_min4 = __toESM(require_browser_polyfill_min(), 1);
      init_access();
      TRACKER_SCRIPT_ID = "tracker-status";
    }
  });

  // src/lib/scrapeConfig.default.json
  var scrapeConfig_default_default;
  var init_scrapeConfig_default = __esm({
    "src/lib/scrapeConfig.default.json"() {
      scrapeConfig_default_default = {
        version: 5,
        sites: {
          amazon: {
            selectors: {
              blockedSignIn: 'form[name="signIn"]:not(#ap_navbar_form), #ap_email, #ap_password, input[name="password"][type="password"]',
              blockedCaptcha: 'form[action*="validateCaptcha"], #captchacharacters, img[src*="captcha"]',
              stripElements: 'script, noscript, style, link, meta, iframe, svg, template, input[type="hidden"], [id^="shipToData-"]'
            },
            labels: {},
            patterns: {
              agentBlock: "unauthorized AI agent|violates Amazon'?s Conditions of Use|automated access",
              refSuffix: "\\/ref=[^/]*\\/?$",
              ordersPath: "^(?:/your-orders/orders|/gp/css/order-history|/gp/your-account/order-history)$",
              detailPath: "^(?:/gp/your-account/order-details|/your-orders/order-details|/gp/css/order-details|/gp/css/summary/edit\\.html)$",
              trackingPath: "^(?:/progress-tracker/package(?:/.*)?|/gp/your-account/ship-track|/gp/css/shiptrack/view\\.html)$"
            },
            urls: {
              host: "www.amazon.com",
              ordersStart: "https://www.amazon.com/your-orders/orders?timeFilter=last30",
              orderDetail: "https://www.amazon.com/gp/your-account/order-details?orderID={orderNumber}"
            },
            timeoutsMs: {
              quietMs: 1500,
              maxWaitMs: 15e3,
              urlPollMs: 2e3,
              runWaitMs: 3e4
            }
          },
          costco: {
            selectors: {
              dateFilter: "#Showing"
            },
            labels: {
              refreshTokenKey: "refreshtoken",
              accessTokenKey: "accesstoken",
              msalKeyMarker: "a3a5186b",
              msalClientId: "a3a5186b-7c89-4b4c-93a8-dd604e930757",
              msalScope: "openid profile offline_access",
              appId: "4900eb1f-0c10-4bd9-99c3-c59e6c1ecebf",
              authHeader: "costco-x-authorization",
              clientIdHeader: "costco-x-wcs-clientid",
              graphqlHeaders: '[["content-type","application/json-patch+json"],["costco-x-authorization","Bearer {token}"],["costco-x-wcs-clientid","{clientId}"],["costco.env","ecom"],["costco.service","restOrders"],["client-identifier","{uuid}"]]',
              ordersQuery: "query getOnlineOrders($startDate:String!, $endDate:String!, $pageNumber:Int, $pageSize:Int, $warehouseNumber:String!) {\n  getOnlineOrders(startDate:$startDate, endDate:$endDate, pageNumber:$pageNumber, pageSize:$pageSize, warehouseNumber:$warehouseNumber) {\n    pageNumber\n    pageSize\n    totalNumberOfRecords\n    bcOrders {\n      orderHeaderId\n      orderPlacedDate: orderedDate\n      orderNumber: sourceOrderNumber\n      orderTotal\n      warehouseNumber\n      status\n      orderLineItems {\n        itemDescription\n        status\n        carrierItemCategory\n        shipment {\n          trackingNumber\n          carrierName\n        }\n      }\n    }\n  }\n}",
              orderListKey: "getOnlineOrders",
              orderDetailsKey: "getOrderDetails",
              receiptsKey: "receiptsWithCounts",
              detailOrderNumberField: "orderNumber",
              receiptIdField: "transactionBarcode"
            },
            patterns: {
              warehouseKey: "store|warehouse|wh",
              warehouseValue: "^\\d{3,4}$",
              appIdHash: "^#\\/app\\/([^/]+)\\/",
              skipStatus: "^(?:cancelled|canceled)$",
              digitalCarrier: "^(?:electronic delivery service|email delivery|email)$",
              notACard: "coupon|shop\\s*card|gift|cash|stored\\s*value|membership",
              signInUrl: "signin\\.costco\\.com|\\/logon|LogonForm|\\/login",
              dateFilterOption: "^(\\d{4})\\s+(\\w+)\\s*-\\s*(\\w+)$"
            },
            urls: {
              tokenRefresh: "https://signin.costco.com/e0714dd4-784d-46d6-a278-3e29553483eb/B2C_1A_SSO_WCS_signup_signin_209/oauth2/v2.0/token",
              orderDetail: "https://www.costco.com/myaccount/#/app/4900eb1f-0c10-4bd9-99c3-c59e6c1ecebf/orderdetails/{orderNumber}",
              orders: "https://www.costco.com/myaccount/",
              orderDetailHash: "#/app/{appId}/orderdetails/{orderNumber}",
              apiHost: "ecom-api.costco.com",
              graphqlPath: "order/v1/orders/graphql",
              graphql: "https://ecom-api.costco.com/ebusiness/order/v1/orders/graphql"
            },
            timeoutsMs: {
              authWaitMs: 2e4,
              authPollMs: 1e3,
              pageDelayMs: 600,
              readyWaitMs: 45e3,
              syncTimeoutMs: 24e4,
              detailWaitMs: 2e4,
              ordersTimeoutMs: 3e5,
              detailDelayMs: 500,
              pollMs: 500,
              dateFilterWaitMs: 8e3,
              dateFilterPollMs: 200,
              dateFilterPauseMs: 400
            }
          },
          walmart: {
            selectors: {
              orderBlocks: '[data-testid*="orderGroup"], [data-testid*="order-card"], [data-testid*="orderCard"]',
              orderCaption: '[id^="caption-"]',
              itemFallback: 'a[href*="/ip/"], [data-testid*="product"], [data-testid*="item"]',
              productName: '[data-testid="productName"]',
              nextPageLink: '[aria-label="Next page"]:not([disabled]) a, [data-automation-id*="next-page"]:not([disabled]) a, [aria-label="Next page"]:not([disabled])',
              nextPageButton: '[aria-label="Next page"]:not([disabled]), [data-automation-id*="next-page"]:not([disabled])',
              nextClick: '[aria-label="Next page"]:not([disabled]), [data-automation-id*="next-page"]:not([disabled]), button[aria-label*="next" i]:not([disabled])',
              nextData: "#__NEXT_DATA__",
              detailAddress: '[data-automation-id*="shipping-address"], [class*="shipping-address"], [class*="shippingAddress"]',
              detailTotal: '[data-automation-id*="order-total"], [class*="orderTotal"], [class*="order-total"]',
              detailItem: '[data-automation-id*="product-title"], [class*="product-title"], h2[class*="item"]',
              deliveryPhoto: 'img[alt="Proof of delivery location"], img[src*="/delivery-photo/"]'
            },
            labels: {
              groupsKeyPrefix: "groups_",
              nextDataOrderPath: "props.pageProps.initialData.data.order",
              groupAddressPath: "deliveryAddress.address.addressString",
              groupItemNamePath: "items.0.productInfo.name",
              grandTotalPath: "priceDetails.grandTotal.value",
              scriptMarkers: "orderDate|placedDate|totalAmount|financeTotal"
            },
            patterns: {
              cancelledOrReturned: "(?:\\b(?:cancell?ed|cancellation|returned|refunded)\\b|we had to cancel|we['\u2019]ve canceled|cancel these items|won['\u2019]t be charged|released the temporary hold)",
              captionOrderNumber: "caption-(\\d+)",
              orderNumberLabeled: "Order\\s*#?\\s*(\\d{10,})",
              orderNumberBare: "\\b(\\d{13,20})\\b",
              dateLabeledFull: "(?:Placed|Ordered|Delivered|on)\\s+((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?\\s+\\d{1,2},?\\s+\\d{4})",
              dateFull: "\\b((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?\\s+\\d{1,2},?\\s+\\d{4})",
              dateLabeledNoYear: "(?:Placed|Ordered|Delivered|on)\\s+((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?\\s+\\d{1,2})(?!\\d)",
              storePickup: "\\b(?:Free\\s+store\\s+pickup|Curbside\\s+pickup|Pickup\\s+at|Ready\\s+for\\s+pickup|Store\\s+Pickup|Pickup\\s+order)\\b",
              orderTotal: "Total\\s+\\$?([\\d,]+\\.?\\d*)",
              genericTitle: "^(Walmart\\.com|Walmart|Loading|\u2014|\u2014\\s*\u2014)$",
              genericTitleJson: "^(Walmart\\.com|Walmart|Loading)$",
              cardLast4: "(?:ending\\s+(?:in)?|\\*{2,}|\\.{2,})\\s*(\\d{4})\\b",
              trackingField: `trackingNumber["\\s:]+["']?([A-Z0-9]{10,25})`,
              trackingUps: "\\b(1Z[A-Z0-9]{16})\\b",
              trackingDigits: "\\b([0-9]{20,22})\\b",
              internalTracking: "^555\\d{15,}$",
              scriptBlock: "<script[^>]*>([\\s\\S]*?)<\\/script>",
              jsonOrderDate: '"orderDate":"([^"]+)"',
              jsonPlacedDate: '"placedDate":"([^"]+)"',
              jsonOrderPlacedDate: '"orderPlacedDate":"([^"]+)"',
              jsonCreatedDate: '"createdDate":"([^"]+)"',
              jsonCost: '"(?:totalAmount|financeTotal|orderTotal|grandTotal|chargeTotal|estimatedTotal|totalCharges|orderTotalAmount|total)"\\s*:\\s*([\\d.]+)',
              jsonProductName: '"(?:productName|itemDescription)"\\s*:\\s*"([^"]{5,120})"',
              htmlTotal: "(?:order\\s+)?total[^$\\d]{0,30}\\$\\s*([\\d,]+\\.?\\d*)",
              htmlPlaced: "[Pp]laced[^<]{0,80}?(\\d{4}-\\d{2}-\\d{2})",
              jsonLastFour: '"lastFour"\\s*:\\s*"?(\\d{4})"?',
              jsonLastFourDigits: '"lastFourDigits"\\s*:\\s*"?(\\d{4})"?',
              jsonCardLast4: '"cardLast4"\\s*:\\s*"?(\\d{4})"?',
              jsonLast4: '"last4"\\s*:\\s*"?(\\d{4})"?',
              jsonCardNumberLast4: '"cardNumberLast4"\\s*:\\s*"?(\\d{4})"?',
              jsonAccountNumberLast4: '"accountNumberLast4"\\s*:\\s*"?(\\d{4})"?',
              textEndingIn: "\\bending\\s+in\\s+(\\d{4})\\b",
              textEnding: "\\bending\\s+(\\d{4})\\b",
              textAsterisks: "\\*{2,}\\s*(\\d{4})\\b",
              textXs: "\\bx{4,}\\s*(\\d{4})\\b",
              textBullets: "[\u2022\xB7\u2024\u22C5\u25CF]{2,}\\s*(\\d{4})\\b",
              textHtmlBullet: "(?:&bull;|&middot;|&#x2022;|&#8226;){2,}\\s*(\\d{4})\\b",
              httpUrl: "^https?:\\/\\/"
            },
            urls: {
              orders: "https://www.walmart.com/orders",
              orderDetail: "https://www.walmart.com/orders/{orderNumber}",
              ordersPath: "/orders",
              purchasesPath: "/account/mypurchases"
            },
            timeoutsMs: {
              detailFetchMs: 5e3,
              firstLoadMs: 15e3,
              pageLoadMs: 12e3,
              loadPollMs: 400,
              resumeDelayMs: 2e3
            }
          },
          costcoEgift: {
            selectors: {
              clickables: 'button, a, [role="button"], input[type="button"], input[type="submit"]',
              emailInput: '#p2, input[type="email"], input[placeholder*="mail" i], input[name*="email" i], input[id*="email" i]',
              alert: 'div.ui-message[role="alert"], [role="alert"], .ui-messages-error, .ui-message-error, .ui-growl-message-error',
              submitButton: '#submitBtn, button[type="submit"], input[type="submit"]',
              buttons: "button",
              nextButton: 'input[id$="wdt-nav-next"], button[id$="wdt-nav-next"]',
              counter: "#wdt-page-counter",
              labelCells: "td, th, div, p, li, span, label",
              botCheck: 'iframe[src*="_Incapsula_Resource"], iframe[src*="captcha" i], iframe[title*="challenge" i]',
              itemTitle: "section.order-item .order-item-title",
              cardImage: "#print-content-section, #body-canvas"
            },
            labels: {
              openLabel: "Access eGift",
              nextLabel: "next",
              codeLabel: "Code:",
              pinLabel: "PIN:"
            },
            patterns: {
              nextButton: "^next\\b",
              alertText: "\\b(invalid|not match|incorrect|error|not found|unable|could ?n[o']t|not recogni[sz]ed|try again|not valid|no (?:order|record)s?)\\b",
              submitText: "submit|continue|next|view|access",
              code: "\\bCode:\\s*([A-Za-z0-9-]{4,64})",
              codeValue: "^[A-Za-z0-9][A-Za-z0-9 -]{2,62}[A-Za-z0-9]$",
              pin: "\\bPIN:\\s*([A-Za-z0-9]{2,32})",
              pinValue: "^[A-Za-z0-9]{2,32}$",
              sequence: "\\b(\\d{1,3})\\s+of\\s+(\\d{1,3})\\b",
              amount: "\\$\\s?(\\d{1,3}(?:,\\d{3})*(?:\\.\\d{2})?|\\d+(?:\\.\\d{2})?)",
              botCheckText: "incapsula|incident id|additional security check|verify (?:that )?you are (?:a )?human|are you a robot|press (?:&|and) hold"
            },
            urls: {
              host: "www.memberedelivery.com"
            },
            timeoutsMs: {
              pollMs: 1500,
              waitMs: 4e4,
              stepDelayMs: 3e3,
              newTabWaitMs: 1e4
            }
          },
          bestbuyEgift: {
            selectors: {},
            labels: {},
            patterns: {},
            urls: {},
            timeoutsMs: {}
          },
          bigsky: {
            selectors: {},
            labels: {
              scanProcedure: "scan.getScanByUser",
              notCheckedInProcedure: "tracking.getNotCheckedInTracking",
              batchInput: '{"0":{"json":null,"meta":{"values":["undefined"]}}}',
              resultPath: "0.result.data.json",
              scanTrackingField: "trackingNumber",
              scanItemField: "itemName",
              scanTotalField: "lineTotal",
              scanDateField: "scanDate",
              scanPaidField: "paymentDate",
              notCheckedInTrackingField: "tracking"
            },
            patterns: {},
            urls: {
              main: "https://www.bigskybuyers.com/main",
              trpc: "https://www.bigskybuyers.com/api/trpc/{procedure}?batch=1&input={input}"
            },
            timeoutsMs: {}
          },
          cashbackmonitor: {
            selectors: {
              sectionHeading: "h2, h3, h4, .cbm-section-title, .cbm_tab_title",
              rateTable: "table.cbm2",
              rateRow: "tr",
              rateCell: "td.l",
              portalLink: 'a[href*="/go-to/"]',
              rate: 'span[id^="ra"]'
            },
            labels: {
              cashbackHeading: "cashback",
              portalCellIndex: "1",
              rateCellIndex: "2"
            },
            patterns: {
              storePath: "/cashback-store/([^/]+)",
              noRate: "^(?:n/a|N/A)$",
              slugDrop: "[^a-z0-9-]"
            },
            urls: {
              store: "https://www.cashbackmonitor.com/cashback-store/{slug}/?vendor={vendor}"
            },
            timeoutsMs: {
              scrapeMs: 15e3
            }
          },
          apiSpy: {
            selectors: {},
            labels: {},
            patterns: {
              cardcenterUrl: "cardcenter\\.cc",
              buyinggroupUrl: "buyinggroup\\.com|prod\\.buyinggroup\\.com",
              bfmrUrl: "bfmr\\.com",
              bigskyUrl: "bigskybuyers\\.com",
              bgCommitmentWrite: "buyinggroup\\.com.*\\/v1\\/commitment\\/(edit|create|delete|update|cancel)"
            },
            urls: {},
            timeoutsMs: {}
          }
        }
      };
    }
  });

  // src/lib/scrapeConfig.ts
  function isPlainObject(v) {
    if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
    const proto = Object.getPrototypeOf(v);
    return proto === Object.prototype || proto === null;
  }
  function validateScrapeConfig(raw) {
    const fail = (error) => ({ ok: false, error });
    if (!isPlainObject(raw)) return fail("config must be an object");
    for (const k of Object.keys(raw)) {
      if (k !== "version" && k !== "sites") return fail(`unknown top-level key "${k}"`);
    }
    const version = raw.version;
    if (typeof version !== "number" || !Number.isInteger(version) || version < 1) return fail("version must be a positive integer");
    if (!isPlainObject(raw.sites)) return fail("sites must be an object");
    const sites = {};
    for (const [siteKey, siteRaw] of Object.entries(raw.sites)) {
      if (!SITE_RE.test(siteKey)) return fail(`bad site key "${siteKey}"`);
      if (!isPlainObject(siteRaw)) return fail(`site "${siteKey}" must be an object`);
      for (const k of Object.keys(siteRaw)) {
        if (!SCRAPE_CATEGORIES.includes(k)) return fail(`site "${siteKey}": unknown key "${k}"`);
      }
      const site = { selectors: {}, labels: {}, patterns: {}, urls: {}, timeoutsMs: {} };
      for (const cat of SCRAPE_CATEGORIES) {
        const group = siteRaw[cat];
        if (!isPlainObject(group)) return fail(`site "${siteKey}": ${cat} must be an object`);
        for (const [name2, value] of Object.entries(group)) {
          const where = `${siteKey}.${cat}.${name2}`;
          if (!NAME_RE.test(name2)) return fail(`bad entry name "${where}"`);
          if (cat === "timeoutsMs") {
            if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > MAX_MS) return fail(`${where} must be an integer 0..${MAX_MS}`);
            site.timeoutsMs[name2] = value;
            continue;
          }
          if (typeof value !== "string") return fail(`${where} must be a string`);
          if (value.length > MAX_STRING) return fail(`${where} is too long`);
          if (cat === "patterns") {
            try {
              new RegExp(value);
            } catch {
              return fail(`${where} is not a valid regex`);
            }
          }
          site[cat][name2] = value;
        }
      }
      sites[siteKey] = site;
    }
    return { ok: true, config: { version, sites } };
  }
  function adopt(config, source, etag) {
    active = config;
    activeSource = source;
    activeEtag = etag;
    resolved = /* @__PURE__ */ new Map();
  }
  function describeScrapeStatus(s) {
    const x = s ?? { version: BUNDLED_SCRAPE_CONFIG.version, source: "bundled" };
    return `Scrape config v${x.version} (${x.source})`;
  }
  function chromeStore() {
    return {
      async get() {
        return (await chrome.storage.local.get(SCRAPE_STORAGE_KEY))[SCRAPE_STORAGE_KEY];
      },
      async put(v) {
        await chrome.storage.local.set({ [SCRAPE_STORAGE_KEY]: v });
      },
      async putStatus(s) {
        await chrome.storage.local.set({ [SCRAPE_STATUS_KEY]: s });
      }
    };
  }
  function readStored(raw) {
    if (!isPlainObject(raw)) return null;
    const v = validateScrapeConfig(raw.config);
    if (!v.ok) return null;
    return { config: v.config, etag: typeof raw.etag === "string" ? raw.etag : null, fetchedAt: typeof raw.fetchedAt === "number" ? raw.fetchedAt : 0 };
  }
  function adoptStored(stored) {
    if (stored && stored.config.version >= BUNDLED_SCRAPE_CONFIG.version) {
      adopt(stored.config, "cache", stored.etag);
      return true;
    }
    return false;
  }
  function initScrapeConfig(store) {
    if (!initPromise) {
      const s = store ?? chromeStore();
      initPromise = (async () => {
        try {
          adoptStored(readStored(await s.get()));
        } catch {
        }
        if (!store && typeof chrome !== "undefined" && chrome.storage?.onChanged) {
          chrome.storage.onChanged.addListener((changes, area) => {
            const ch = changes[SCRAPE_STORAGE_KEY];
            if (area !== "local" || !ch) return;
            const next = readStored(ch.newValue);
            if (next && next.config.version >= active.version) adopt(next.config, "cache", next.etag);
          });
        }
      })();
    }
    return initPromise;
  }
  function isSiteUrl(value, domain) {
    if (!value) return false;
    let u;
    try {
      u = new URL(value);
    } catch {
      return false;
    }
    const host = u.hostname.toLowerCase();
    const d = domain.toLowerCase();
    return u.protocol === "https:" && (host === d || host.endsWith("." + d));
  }
  function fillTemplate(template, vars) {
    return template.replace(/\{([A-Za-z][A-Za-z0-9_]*)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vars, k) ? vars[k] : m);
  }
  function readPath(value, path) {
    let cur = value;
    for (const key of path.split(".")) {
      if (cur == null) return void 0;
      cur = cur[key];
    }
    return cur;
  }
  function compile(src, flags) {
    if (src === void 0) return null;
    try {
      return new RegExp(src, flags);
    } catch {
      return null;
    }
  }
  function getScrape(siteKey) {
    const hit = resolved.get(siteKey);
    if (hit) return hit;
    const def = Object.prototype.hasOwnProperty.call(BUNDLED_SCRAPE_CONFIG.sites, siteKey) ? BUNDLED_SCRAPE_CONFIG.sites[siteKey] : void 0;
    const cur = Object.prototype.hasOwnProperty.call(active.sites, siteKey) ? active.sites[siteKey] : void 0;
    const out = {
      selectors: { ...def?.selectors, ...cur?.selectors },
      labels: { ...def?.labels, ...cur?.labels },
      patterns: { ...def?.patterns, ...cur?.patterns },
      urls: { ...def?.urls, ...cur?.urls },
      timeoutsMs: { ...def?.timeoutsMs, ...cur?.timeoutsMs },
      regex(name2, flags) {
        return compile(out.patterns[name2], flags) ?? compile(def?.patterns[name2], flags) ?? new RegExp("(?!)", flags && flags.replace(/[uv]/g, ""));
      },
      url(name2, domain, vars) {
        for (const tpl2 of [out.urls[name2], def?.urls[name2]]) {
          if (!tpl2 || !isSiteUrl(tpl2, domain)) continue;
          const filled = vars ? fillTemplate(tpl2, vars) : tpl2;
          if (isSiteUrl(filled, domain)) return filled;
        }
        return "";
      },
      list(name2) {
        return (out.labels[name2] ?? "").split("|").filter(Boolean);
      }
    };
    resolved.set(siteKey, out);
    return out;
  }
  var import_browser_polyfill_min5, SCRAPE_CATEGORIES, NAME_RE, SITE_RE, MAX_STRING, MAX_MS, bundledCheck, BUNDLED_SCRAPE_CONFIG, active, activeSource, activeEtag, resolved, initPromise, SCRAPE_STORAGE_KEY, SCRAPE_STATUS_KEY;
  var init_scrapeConfig = __esm({
    "src/lib/scrapeConfig.ts"() {
      "use strict";
      import_browser_polyfill_min5 = __toESM(require_browser_polyfill_min(), 1);
      init_scrapeConfig_default();
      SCRAPE_CATEGORIES = ["selectors", "labels", "patterns", "urls", "timeoutsMs"];
      NAME_RE = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
      SITE_RE = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
      MAX_STRING = 2e4;
      MAX_MS = 864e5;
      bundledCheck = validateScrapeConfig(scrapeConfig_default_default);
      BUNDLED_SCRAPE_CONFIG = bundledCheck.ok ? bundledCheck.config : scrapeConfig_default_default;
      active = BUNDLED_SCRAPE_CONFIG;
      activeSource = "bundled";
      activeEtag = null;
      resolved = /* @__PURE__ */ new Map();
      initPromise = null;
      SCRAPE_STORAGE_KEY = "scrapeConfig";
      SCRAPE_STATUS_KEY = "scrapeConfigStatus";
    }
  });

  // src/lib/walmartData.ts
  function nextDataOrder(nd, S) {
    return readPath(nd, S.labels.nextDataOrderPath ?? "") ?? null;
  }
  function firstGroup(order, S) {
    const groupsKey = Object.keys(order).find((k) => k.startsWith(S.labels.groupsKeyPrefix));
    return groupsKey ? order[groupsKey]?.[0] : null;
  }
  function groupItemName(group, S) {
    return readPath(group, S.labels.groupItemNamePath ?? "");
  }
  var import_browser_polyfill_min6;
  var init_walmartData = __esm({
    "src/lib/walmartData.ts"() {
      "use strict";
      import_browser_polyfill_min6 = __toESM(require_browser_polyfill_min(), 1);
      init_scrapeConfig();
    }
  });

  // src/lib/plans.default.json
  var plans_default_default;
  var init_plans_default = __esm({
    "src/lib/plans.default.json"() {
      plans_default_default = {
        version: 2,
        plans: {
          costcoEgift: {
            hosts: [
              "www.memberedelivery.com"
            ],
            inputs: [
              "link",
              "email",
              "orderId"
            ],
            limits: {
              steps: 600,
              repeat: 50,
              runMs: 9e5,
              tabs: 3
            },
            timing: {
              pollMs: 1500,
              waitMs: 4e4,
              newTabWaitMs: 1e4
            },
            page: {
              clickables: 'button, a, [role="button"], input[type="button"], input[type="submit"]',
              labelCells: "td, th, div, p, li, span, label",
              alert: 'div.ui-message[role="alert"], [role="alert"], .ui-messages-error, .ui-message-error, .ui-growl-message-error',
              alertText: "\\b(invalid|not match|incorrect|error|not found|unable|could ?n[o']t|not recogni[sz]ed|try again|not valid|no (?:order|record)s?)\\b",
              botCheck: 'iframe[src*="_Incapsula_Resource"], iframe[src*="captcha" i], iframe[title*="challenge" i]',
              botCheckText: "incapsula|incident id|additional security check|verify (?:that )?you are (?:a )?human|are you a robot|press (?:&|and) hold"
            },
            patterns: {
              code: "\\bCode:\\s*([A-Za-z0-9-]{4,64})",
              codeValue: "^[A-Za-z0-9][A-Za-z0-9 -]{2,62}[A-Za-z0-9]$",
              pin: "\\bPIN:\\s*([A-Za-z0-9]{2,32})",
              pinValue: "^[A-Za-z0-9]{2,32}$",
              sequence: "\\b(\\d{1,3})\\s+of\\s+(\\d{1,3})\\b",
              amount: "\\$\\s?(\\d{1,3}(?:,\\d{3})*(?:\\.\\d{2})?|\\d+(?:\\.\\d{2})?)"
            },
            steps: [
              {
                id: "open",
                do: "open",
                url: "$link"
              },
              {
                id: "first",
                do: "wait",
                any: [
                  {
                    when: {
                      clickable: "Access eGift"
                    },
                    go: "list"
                  },
                  {
                    when: {
                      label: "Code:"
                    },
                    go: "list"
                  },
                  {
                    when: {
                      exists: '#p2, input[type="email"], input[placeholder*="mail" i], input[name*="email" i], input[id*="email" i]'
                    },
                    go: "email"
                  }
                ],
                timeout: "page-timeout",
                alert: "email-rejected"
              },
              {
                id: "email",
                do: "fill",
                selector: '#p2, input[type="email"], input[placeholder*="mail" i], input[name*="email" i], input[id*="email" i]',
                value: "$email",
                submit: true,
                submitButton: '#submitBtn, button[type="submit"], input[type="submit"]',
                buttons: "button",
                submitText: "submit|continue|next|view|access",
                delayMs: 3e3
              },
              {
                id: "list",
                do: "wait",
                any: [
                  {
                    when: {
                      clickable: "Access eGift"
                    },
                    go: "titles"
                  },
                  {
                    when: {
                      label: "Code:"
                    },
                    go: "cards",
                    opened: "same-tab"
                  }
                ],
                timeout: "page-timeout",
                timeoutAlt: {
                  when: {
                    exists: '#p2, input[type="email"], input[placeholder*="mail" i], input[name*="email" i], input[id*="email" i]'
                  },
                  code: "email-no-response"
                },
                alert: "email-rejected"
              },
              {
                id: "titles",
                do: "read",
                into: "titles",
                all: "section.order-item .order-item-title"
              },
              {
                id: "access",
                do: "click",
                clickable: "Access eGift",
                follow: "new-tab-or-same",
                landed: {
                  label: "Code:"
                },
                retryKeepInTab: true,
                delayMs: 3e3,
                else: "no-open-button"
              },
              {
                id: "cards",
                do: "repeat",
                max: 50,
                onMax: "ended-early",
                steps: [
                  {
                    id: "cardWait",
                    do: "wait",
                    until: {
                      label: "Code:",
                      changed: true
                    },
                    timeout: "ended-early",
                    timeoutFirst: "page-timeout"
                  },
                  {
                    id: "cardRead",
                    do: "read",
                    into: "card",
                    fields: {
                      code: {
                        label: "Code:"
                      },
                      pin: {
                        label: "PIN:"
                      },
                      counter: {
                        selector: "#wdt-page-counter"
                      },
                      text: {
                        selector: "body"
                      }
                    },
                    secret: [
                      "code",
                      "pin",
                      "text"
                    ],
                    parse: "card"
                  },
                  {
                    id: "cardShot",
                    do: "shoot",
                    selector: "#print-content-section, #body-canvas",
                    into: "image"
                  },
                  {
                    id: "cardPost",
                    do: "post",
                    to: "egift",
                    body: {
                      card: "$card",
                      title: "$title",
                      image: "$image"
                    },
                    else: "save-failed"
                  },
                  {
                    id: "cardEnd",
                    do: "stopIf",
                    when: {
                      counterAtEnd: true
                    }
                  },
                  {
                    id: "cardNext",
                    do: "click",
                    selector: 'input[id$="wdt-nav-next"], button[id$="wdt-nav-next"]',
                    orText: "^next\\b",
                    delayMs: 3e3,
                    else: "ended-early"
                  }
                ]
              }
            ]
          },
          amazonReturnLabel: {
            format: 2,
            minInterpreter: 2,
            hosts: [
              "www.amazon.com",
              "trans-rmabarcode-images-na.s3.amazonaws.com",
              "transportation-hazmat-images.s3.amazonaws.com",
              "trans-qrcode-images-na.s3.amazonaws.com"
            ],
            inputs: {
              orderId: {
                type: "number",
                min: 1,
                max: 2147483647
              },
              rmaId: {
                type: "id",
                pattern: "^[A-Za-z0-9]{6,40}$"
              },
              labelUrl: {
                type: "url",
                path: "^/spr/returns/label/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
              }
            },
            steps: [
              {
                id: "open",
                do: "open",
                url: "{labelUrl}"
              },
              {
                id: "ready",
                do: "wait",
                until: {
                  any: [
                    {
                      exists: 'img[alt="Return Mailing Label" i]'
                    },
                    {
                      exists: 'img[alt="QR Code Label" i]'
                    },
                    {
                      url: "/ap/signin|/ax/claim"
                    }
                  ]
                },
                timeoutMs: 3e4,
                else: "label-image-not-found"
              },
              {
                id: "signedOut",
                do: "if",
                when: {
                  url: "/ap/signin|/ax/claim"
                },
                then: [
                  {
                    id: "signedOutFail",
                    do: "fail",
                    code: "signed-out"
                  }
                ]
              },
              {
                id: "label",
                do: "image",
                altRx: "^\\s*return\\s+mailing\\s+label\\s*$",
                srcRx: "^https://www\\.amazon\\.com/documents/download/[A-Za-z0-9._-]+/ShipperLabel(?:\\?.*)?$",
                hosts: [
                  "www.amazon.com"
                ],
                formats: [
                  "png",
                  "jpg",
                  "gif"
                ],
                maxBytes: 5242880,
                optional: true,
                into: "labelImg"
              },
              {
                id: "format",
                do: "if",
                when: {
                  var: "labelImg"
                },
                then: [
                  {
                    id: "slip",
                    do: "image",
                    altRx: "^\\s*return\\s+authorization\\s+slip\\s*$",
                    hosts: [
                      "trans-rmabarcode-images-na.s3.amazonaws.com"
                    ],
                    formats: [
                      "png",
                      "jpg",
                      "gif"
                    ],
                    maxBytes: 5242880,
                    optional: true,
                    into: "slipImg"
                  },
                  {
                    id: "hazmat",
                    do: "image",
                    altRx: "^\\s*hazmat\\s+label\\s*$",
                    hosts: [
                      "transportation-hazmat-images.s3.amazonaws.com"
                    ],
                    formats: [
                      "png",
                      "jpg",
                      "gif"
                    ],
                    maxBytes: 5242880,
                    optional: true,
                    into: "hazmatImg"
                  },
                  {
                    id: "readTrackingLabel",
                    do: "read",
                    fields: {
                      tracking: {
                        regex: "\\b(1Z[0-9A-Z]{16})\\b",
                        group: 1
                      }
                    },
                    into: "found"
                  },
                  {
                    id: "postLabel",
                    do: "post",
                    to: "result",
                    data: {
                      orderId: "{orderId}",
                      rmaId: "{rmaId}",
                      returnTracking: "{found.tracking}"
                    },
                    files: [
                      {
                        role: "label",
                        from: "labelImg"
                      },
                      {
                        role: "slip",
                        from: "slipImg"
                      },
                      {
                        role: "hazmat",
                        from: "hazmatImg"
                      }
                    ]
                  }
                ],
                else: [
                  {
                    id: "qr",
                    do: "image",
                    altRx: "^\\s*qr\\s+code\\s+label\\s*$",
                    hosts: [
                      "trans-qrcode-images-na.s3.amazonaws.com"
                    ],
                    formats: [
                      "png",
                      "jpg",
                      "gif"
                    ],
                    maxBytes: 5242880,
                    into: "qrImg",
                    else: "label-image-not-found"
                  },
                  {
                    id: "page",
                    do: "pdf",
                    optional: true,
                    into: "pagePdf"
                  },
                  {
                    id: "readTrackingQr",
                    do: "read",
                    fields: {
                      tracking: {
                        regex: "\\b(1Z[0-9A-Z]{16})\\b",
                        group: 1
                      }
                    },
                    into: "foundQr"
                  },
                  {
                    id: "postQr",
                    do: "post",
                    to: "result",
                    data: {
                      orderId: "{orderId}",
                      rmaId: "{rmaId}",
                      returnTracking: "{foundQr.tracking}"
                    },
                    files: [
                      {
                        role: "qr",
                        from: "qrImg"
                      },
                      {
                        role: "page",
                        from: "pagePdf"
                      }
                    ]
                  }
                ]
              }
            ]
          }
        },
        commands: {
          FETCH_RETURN_LABEL: "amazonReturnLabel"
        }
      };
    }
  });

  // src/lib/plan2.ts
  function endpointPath(name2) {
    if (typeof name2 !== "string" || name2.length > 40 || !ENDPOINT_NAME_RE.test(name2) || ENDPOINT_DENY.includes(name2)) return null;
    return `${ENDPOINT_PREFIX}${Object.prototype.hasOwnProperty.call(ENDPOINT_ALIASES, name2) ? ENDPOINT_ALIASES[name2] : name2}`;
  }
  function publicHost(h) {
    return HOST_RE.test(h) && !/^\d+$/.test(h.split(".").pop() ?? "") && !LOCAL_SUFFIX.test(h) && h !== "localhost";
  }
  function hostDenied(h) {
    const host = h.toLowerCase();
    if (HOST_DENY_SUFFIXES.some((s) => host === s || host.endsWith(`.${s}`))) return true;
    return host.split(".").some((l) => HOST_DENY_LABELS.includes(l) || HOST_DENY_WORDS.test(l));
  }
  function sameSite(a, b) {
    const site = (h) => {
      const p = h.toLowerCase().split(".");
      const n = p.length >= 3 && p[p.length - 1].length === 2 && p[p.length - 2].length <= 3 ? 3 : 2;
      return p.slice(-n).join(".");
    };
    return site(a) === site(b);
  }
  function onTrackerSite(h, trackerHost) {
    return !!trackerHost && (h.toLowerCase() === trackerHost.toLowerCase() || sameSite(h, trackerHost));
  }
  function urlOnHosts(url, hosts, trackerHost) {
    if (typeof url !== "string" || url.length > 4e3) return false;
    try {
      const u = new URL(url);
      const h = u.hostname.toLowerCase();
      return u.protocol === "https:" && !u.username && !u.password && !u.port && hosts.includes(h) && !hostDenied(h) && !onTrackerSite(h, trackerHost);
    } catch {
      return false;
    }
  }
  function refsOf(s) {
    return [...s.matchAll(REF_RE)].map((m) => m[1]);
  }
  function isObj(v) {
    if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
    const p = Object.getPrototypeOf(v);
    return p === Object.prototype || p === null;
  }
  function onlyKeys(o, allowed, where) {
    for (const k of Object.keys(o)) if (!allowed.includes(k)) bad(`${where}: unknown key "${k}"`);
  }
  function str(v, where, max = MAX_STR) {
    if (typeof v !== "string" || !v || v.length > max) return bad(`${where} must be a non-empty string up to ${max} characters`);
    return v;
  }
  function rx(v, where) {
    const s = str(v, where, MAX_RX);
    try {
      new RegExp(s, "i");
    } catch {
      bad(`${where} is not a valid regex`);
    }
    return s;
  }
  function int(v, where, min, max) {
    if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) return bad(`${where} must be an integer ${min}..${max}`);
    return v;
  }
  function bool(v, where) {
    if (typeof v !== "boolean") return bad(`${where} must be true or false`);
    return v;
  }
  function code(v, where) {
    if (typeof v !== "string" || !CODE_RE.test(v)) bad(`${where} must be a failure code like image-not-found`);
  }
  function name(v, where) {
    const s = str(v, where, 48);
    if (!NAME_RE2.test(s)) bad(`${where} is not a valid name`);
    return s;
  }
  function tpl(v, where, ctx, onlyInputs = false, max = MAX_STR) {
    const s = str(v, where, max);
    for (const ref of refsOf(s)) {
      const root = ref.split(".")[0];
      if (onlyInputs ? !ctx.inputs.has(root) : !(ctx.inputs.has(root) || ctx.vars.has(root))) bad(`${where} uses {${root}}, which is ${onlyInputs ? "not a declared input" : "not set before this step"}`);
    }
    return s;
  }
  function cond(v, where, ctx, depth = 0) {
    if (!isObj(v)) return bad(`${where} must be an object`);
    if (depth > 4) bad(`${where} is nested too deep`);
    onlyKeys(v, ["exists", "count", "text", "url", "title", "clickable", "var", "any", "all", "not"], where);
    if (Object.keys(v).length !== 1) bad(`${where} needs exactly one condition`);
    if ("exists" in v) str(v.exists, `${where}.exists`);
    if ("clickable" in v) str(v.clickable, `${where}.clickable`);
    if ("text" in v) rx(v.text, `${where}.text`);
    if ("url" in v) rx(v.url, `${where}.url`);
    if ("title" in v) rx(v.title, `${where}.title`);
    if ("count" in v) {
      const c = v.count;
      if (!isObj(c)) return bad(`${where}.count must be an object`);
      onlyKeys(c, ["selector", "min", "max"], `${where}.count`);
      str(c.selector, `${where}.count.selector`);
      if (!("min" in c) && !("max" in c)) bad(`${where}.count needs min or max`);
      if ("min" in c) int(c.min, `${where}.count.min`, 0, 1e5);
      if ("max" in c) int(c.max, `${where}.count.max`, 0, 1e5);
    }
    if ("var" in v) {
      const root = str(v.var, `${where}.var`, 100).split(".")[0];
      if (!ctx.inputs.has(root) && !ctx.vars.has(root)) bad(`${where}.var names "${root}", which is not set before this step`);
    }
    for (const k of ["any", "all"]) {
      if (k in v) {
        const list = v[k];
        if (!Array.isArray(list) || !list.length || list.length > 8) return bad(`${where}.${k} must be 1..8 conditions`);
        for (const [i, c] of list.entries()) cond(c, `${where}.${k}[${i}]`, ctx, depth + 1);
      }
    }
    if ("not" in v) cond(v.not, `${where}.not`, ctx, depth + 1);
  }
  function field(f, where, relative) {
    if (!isObj(f)) return bad(`${where} must be an object`);
    onlyKeys(f, ["selector", "attr", "regex", "group"], where);
    if (!("selector" in f) && !("regex" in f) && !relative) bad(`${where} needs a selector or a regex`);
    if ("selector" in f) str(f.selector, `${where}.selector`);
    if ("attr" in f) {
      const a = str(f.attr, `${where}.attr`, 40);
      if (!ATTRS.includes(a) && !/^data-[a-z0-9-]{1,30}$/.test(a)) bad(`${where}.attr must be one of ${ATTRS.join(", ")} or data-*`);
    }
    if ("regex" in f) rx(f.regex, `${where}.regex`);
    if ("group" in f) int(f.group, `${where}.group`, 0, 9);
  }
  function fieldMap(v, where, relative) {
    if (!isObj(v) || !Object.keys(v).length || Object.keys(v).length > 16) return bad(`${where} must hold 1..16 fields`);
    for (const [k, f] of Object.entries(v)) {
      name(k, `${where} field name`);
      field(f, `${where}.${k}`, relative);
    }
  }
  function step(raw, ctx, depth) {
    if (!isObj(raw)) return bad("a step must be an object");
    if (++ctx.count > PLAN2_CAPS.steps) bad(`more than ${PLAN2_CAPS.steps} steps`);
    const id = str(raw.id, "step id", 48);
    if (!ID_RE.test(id)) bad(`bad step id "${id}"`);
    if (ctx.ids.has(id)) bad(`duplicate step id "${id}"`);
    ctx.ids.add(id);
    const w = `step "${id}"`;
    const d = raw.do;
    if (typeof d !== "string" || !STEP_NAMES.includes(d)) return bad(`${w}: unknown step "${String(d).slice(0, 40)}"`);
    ctx.used.add(d);
    const into = (k = "into") => {
      const n = name(raw[k], `${w}.${k}`);
      if (ctx.inputs.has(n)) bad(`${w}.${k} "${n}" is also an input name`);
      ctx.vars.add(n);
    };
    const elseCode = () => {
      if ("else" in raw) code(raw.else, `${w}.else`);
    };
    const optional = () => {
      if ("optional" in raw) bool(raw.optional, `${w}.optional`);
    };
    switch (d) {
      case "open":
        onlyKeys(raw, ["id", "do", "url"], w);
        urlTpl(raw.url, `${w}.url`, ctx);
        return;
      case "navigate":
        onlyKeys(raw, ["id", "do", "url"], w);
        urlTpl(raw.url, `${w}.url`, ctx);
        return;
      case "wait":
        onlyKeys(raw, ["id", "do", "until", "timeoutMs", "pollMs", "optional", "else"], w);
        cond(raw.until, `${w}.until`, ctx);
        optional();
        if ("timeoutMs" in raw) int(raw.timeoutMs, `${w}.timeoutMs`, 100, 3e5);
        if ("pollMs" in raw) int(raw.pollMs, `${w}.pollMs`, 100, 3e4);
        elseCode();
        return;
      case "click":
        onlyKeys(raw, ["id", "do", "selector", "clickable", "orText", "allFrames", "delayMs", "optional", "else"], w);
        if (!("selector" in raw || "clickable" in raw || "orText" in raw)) bad(`${w} needs selector, clickable or orText`);
        if ("selector" in raw) str(raw.selector, `${w}.selector`);
        if ("clickable" in raw) str(raw.clickable, `${w}.clickable`);
        if ("orText" in raw) rx(raw.orText, `${w}.orText`);
        if ("allFrames" in raw) bool(raw.allFrames, `${w}.allFrames`);
        if ("delayMs" in raw) int(raw.delayMs, `${w}.delayMs`, 0, 6e4);
        optional();
        elseCode();
        return;
      case "fill":
        onlyKeys(raw, ["id", "do", "selector", "value", "submit", "delayMs", "else"], w);
        str(raw.selector, `${w}.selector`);
        tpl(raw.value, `${w}.value`, ctx, true);
        if ("submit" in raw) bool(raw.submit, `${w}.submit`);
        if ("delayMs" in raw) int(raw.delayMs, `${w}.delayMs`, 0, 6e4);
        elseCode();
        return;
      case "select":
        onlyKeys(raw, ["id", "do", "selector", "value", "else"], w);
        str(raw.selector, `${w}.selector`);
        tpl(raw.value, `${w}.value`, ctx, true);
        elseCode();
        return;
      case "key":
        onlyKeys(raw, ["id", "do", "key", "selector", "else"], w);
        if (!KEYS.includes(raw.key)) bad(`${w}.key must be one of ${KEYS.join(", ")}`);
        if ("selector" in raw) str(raw.selector, `${w}.selector`);
        elseCode();
        return;
      case "scroll":
        onlyKeys(raw, ["id", "do", "to"], w);
        if (raw.to !== "top" && raw.to !== "bottom") str(raw.to, `${w}.to`);
        return;
      case "read": {
        onlyKeys(raw, ["id", "do", "into", "fields", "list", "url", "allFrames", "required", "else"], w);
        const kinds = ["fields", "list", "url"].filter((k) => k in raw);
        if (kinds.length !== 1) bad(`${w} needs exactly one of fields, list, url`);
        if ("fields" in raw) fieldMap(raw.fields, `${w}.fields`, false);
        if ("list" in raw) {
          const l = raw.list;
          if (!isObj(l)) return bad(`${w}.list must be an object`);
          onlyKeys(l, ["selector", "max", "fields"], `${w}.list`);
          str(l.selector, `${w}.list.selector`);
          int(l.max, `${w}.list.max`, 1, PLAN2_CAPS.each);
          fieldMap(l.fields, `${w}.list.fields`, true);
        }
        if ("url" in raw && raw.url !== true) bad(`${w}.url must be true`);
        if ("allFrames" in raw) bool(raw.allFrames, `${w}.allFrames`);
        if ("required" in raw) bool(raw.required, `${w}.required`);
        elseCode();
        into();
        return;
      }
      case "image": {
        onlyKeys(raw, ["id", "do", "selector", "alt", "altRx", "srcRx", "hosts", "formats", "maxBytes", "optional", "into", "else"], w);
        if (!("selector" in raw || "alt" in raw || "altRx" in raw)) bad(`${w} needs selector, alt or altRx`);
        if ("selector" in raw) str(raw.selector, `${w}.selector`);
        if ("alt" in raw) str(raw.alt, `${w}.alt`, 200);
        if ("altRx" in raw) rx(raw.altRx, `${w}.altRx`);
        if ("srcRx" in raw) rx(raw.srcRx, `${w}.srcRx`);
        if ("hosts" in raw) hostSubset(raw.hosts, `${w}.hosts`, ctx);
        formats(raw, w);
        if ("maxBytes" in raw) int(raw.maxBytes, `${w}.maxBytes`, 1, PLAN2_CAPS.fileBytes);
        optional();
        elseCode();
        into();
        return;
      }
      case "pdf":
        onlyKeys(raw, ["id", "do", "into", "optional", "maxBytes"], w);
        if ("maxBytes" in raw) int(raw.maxBytes, `${w}.maxBytes`, 1, PLAN2_CAPS.fileBytes);
        optional();
        into();
        return;
      case "fetch": {
        onlyKeys(raw, ["id", "do", "url", "method", "body", "headers", "as", "pick", "into", "else"], w);
        urlTpl(raw.url, `${w}.url`, ctx);
        if ("method" in raw && raw.method !== "GET" && raw.method !== "POST") bad(`${w}.method must be GET or POST`);
        if ("body" in raw) {
          if (raw.method !== "POST") bad(`${w}.body needs method POST`);
          jsonTpl(raw.body, `${w}.body`, ctx, 0);
        }
        if ("headers" in raw) {
          if (!isObj(raw.headers) || Object.keys(raw.headers).length > 4) bad(`${w}.headers must be an object of up to 4`);
          for (const [k, v] of Object.entries(raw.headers)) {
            if (!["accept", "content-type", "x-requested-with"].includes(k.toLowerCase())) bad(`${w}.headers: "${k}" is not allowed (cookies and auth come from the session)`);
            str(v, `${w}.headers.${k}`, 200);
          }
        }
        if ("as" in raw && raw.as !== "json" && raw.as !== "text") bad(`${w}.as must be json or text`);
        if ("pick" in raw) {
          if (!isObj(raw.pick) || !Object.keys(raw.pick).length || Object.keys(raw.pick).length > 16) bad(`${w}.pick must hold 1..16 paths`);
          if (raw.as === "text") bad(`${w}.pick needs as json`);
          for (const [k, p] of Object.entries(raw.pick)) {
            name(k, `${w}.pick name`);
            str(p, `${w}.pick.${k}`, 200);
          }
        }
        elseCode();
        into();
        return;
      }
      case "download":
        onlyKeys(raw, ["id", "do", "selector", "clickable", "orText", "hosts", "formats", "maxBytes", "timeoutMs", "optional", "into", "else"], w);
        if (!("selector" in raw || "clickable" in raw || "orText" in raw)) bad(`${w} needs selector, clickable or orText`);
        if ("selector" in raw) str(raw.selector, `${w}.selector`);
        if ("clickable" in raw) str(raw.clickable, `${w}.clickable`);
        if ("orText" in raw) rx(raw.orText, `${w}.orText`);
        if ("hosts" in raw) hostSubset(raw.hosts, `${w}.hosts`, ctx);
        formats(raw, w);
        if ("maxBytes" in raw) int(raw.maxBytes, `${w}.maxBytes`, 1, PLAN2_CAPS.fileBytes);
        if ("timeoutMs" in raw) int(raw.timeoutMs, `${w}.timeoutMs`, 1e3, 12e4);
        optional();
        elseCode();
        into();
        return;
      case "set": {
        onlyKeys(raw, ["id", "do", "into", "value"], w);
        const v = raw.value;
        if (typeof v === "string") tpl(v, `${w}.value`, ctx);
        else if (typeof v !== "number" && typeof v !== "boolean") bad(`${w}.value must be text, a number or true/false`);
        into();
        return;
      }
      case "if": {
        onlyKeys(raw, ["id", "do", "when", "then", "else"], w);
        if (depth.loop >= 4) bad(`${w}: if is nested too deep`);
        cond(raw.when, `${w}.when`, ctx);
        block(raw.then, `${w}.then`, ctx, { each: depth.each, loop: depth.loop + 1 });
        if ("else" in raw) block(raw.else, `${w}.else`, ctx, { each: depth.each, loop: depth.loop + 1 });
        return;
      }
      case "each": {
        onlyKeys(raw, ["id", "do", "in", "as", "max", "steps"], w);
        if (depth.each >= 2) bad(`${w}: each nests at most twice`);
        const src = str(raw.in, `${w}.in`, 100);
        if (!ctx.vars.has(src.split(".")[0]) && !ctx.inputs.has(src.split(".")[0])) bad(`${w}.in names "${src}", which is not set before this step`);
        int(raw.max, `${w}.max`, 1, PLAN2_CAPS.each);
        const as = name(raw.as, `${w}.as`);
        if (ctx.inputs.has(as)) bad(`${w}.as "${as}" is also an input name`);
        ctx.vars.add(as);
        block(raw.steps, `${w}.steps`, ctx, { each: depth.each + 1, loop: depth.loop + 1 });
        return;
      }
      case "break":
        onlyKeys(raw, ["id", "do"], w);
        if (depth.each < 1) bad(`${w}: break only inside each`);
        return;
      case "stop":
        onlyKeys(raw, ["id", "do"], w);
        return;
      case "post": {
        onlyKeys(raw, ["id", "do", "to", "data", "files", "else"], w);
        const to = str(raw.to, `${w}.to`, 48);
        if (!endpointPath(to)) bad(`${w}.to "${to}" is not an endpoint name`);
        ctx.posts.add(to);
        if ("data" in raw) jsonTpl(raw.data, `${w}.data`, ctx, 0);
        if ("files" in raw) {
          if (to !== "result") bad(`${w}.files only go to result`);
          if (!Array.isArray(raw.files) || !raw.files.length || raw.files.length > PLAN2_CAPS.files) bad(`${w}.files must be 1..${PLAN2_CAPS.files}`);
          const roles = /* @__PURE__ */ new Set();
          for (const [i, f] of raw.files.entries()) {
            if (!isObj(f)) return bad(`${w}.files[${i}] must be an object`);
            onlyKeys(f, ["role", "from"], `${w}.files[${i}]`);
            const role = name(f.role, `${w}.files[${i}].role`);
            if (roles.has(role)) bad(`${w}.files: duplicate role "${role}"`);
            roles.add(role);
            const from = str(f.from, `${w}.files[${i}].from`, 48);
            if (!ctx.vars.has(from)) bad(`${w}.files[${i}].from names "${from}", which is not set before this step`);
          }
        }
        elseCode();
        return;
      }
      case "fail":
        onlyKeys(raw, ["id", "do", "code"], w);
        code(raw.code, `${w}.code`);
        return;
      case "pause": {
        onlyKeys(raw, ["id", "do", "minMs", "maxMs"], w);
        int(raw.minMs, `${w}.minMs`, 0, 6e4);
        int(raw.maxMs, `${w}.maxMs`, 0, 6e4);
        if (raw.maxMs < raw.minMs) bad(`${w}.maxMs is below minMs`);
        return;
      }
    }
  }
  function formats(raw, w) {
    if (!("formats" in raw)) return;
    if (!Array.isArray(raw.formats) || !raw.formats.length || raw.formats.some((f) => !FORMATS.includes(f))) bad(`${w}.formats must list ${FORMATS.join(", ")}`);
  }
  function hostSubset(v, where, ctx) {
    if (!Array.isArray(v) || !v.length || v.some((h) => typeof h !== "string" || !ctx.hosts.includes(h.toLowerCase()))) bad(`${where} must be hosts the plan lists (a step can only narrow them)`);
  }
  function urlTpl(v, where, ctx) {
    const s = tpl(v, where, ctx, false, 4e3);
    if (!s.startsWith("https://") && !s.startsWith("{")) bad(`${where} must be https or start with an input`);
    if (!s.includes("{")) {
      if (!urlOnHosts(s, ctx.hosts)) bad(`${where} must be an https URL on a plan host`);
    } else if (s.startsWith("https://")) {
      let host = "";
      try {
        host = new URL(s.replace(REF_RE, "x")).hostname.toLowerCase();
      } catch {
        bad(`${where} is not a valid URL`);
      }
      if (!ctx.hosts.includes(host)) bad(`${where} must be on a plan host, and the host cannot come from a variable`);
    }
  }
  function jsonTpl(v, where, ctx, depth) {
    if (depth > 3) bad(`${where} is nested too deep`);
    if (typeof v === "string") {
      tpl(v, where, ctx, false, 4e3);
      return;
    }
    if (typeof v === "number" || typeof v === "boolean" || v === null) return;
    if (Array.isArray(v)) {
      if (v.length > 50) bad(`${where} has too many entries`);
      v.forEach((x, i) => jsonTpl(x, `${where}[${i}]`, ctx, depth + 1));
      return;
    }
    if (!isObj(v) || Object.keys(v).length > 40) return bad(`${where} must be a small object`);
    for (const [k, x] of Object.entries(v)) {
      if (k.length > 60) bad(`${where}: key too long`);
      jsonTpl(x, `${where}.${k}`, ctx, depth + 1);
    }
  }
  function block(v, where, ctx, depth) {
    if (!Array.isArray(v) || !v.length) return bad(`${where} must be a non-empty list of steps`);
    for (const s of v) step(s, ctx, depth);
  }
  function input(v, where) {
    if (!isObj(v)) return bad(`${where} must be an object`);
    switch (v.type) {
      case "url":
        onlyKeys(v, ["type", "path", "optional"], where);
        if ("path" in v) rx(v.path, `${where}.path`);
        break;
      case "id":
        onlyKeys(v, ["type", "pattern", "optional"], where);
        rx(v.pattern, `${where}.pattern`);
        break;
      case "text":
        onlyKeys(v, ["type", "max", "optional"], where);
        int(v.max, `${where}.max`, 1, 5e3);
        break;
      case "number":
        onlyKeys(v, ["type", "min", "max", "optional"], where);
        for (const k of ["min", "max"]) if (k in v && (typeof v[k] !== "number" || !Number.isFinite(v[k]))) bad(`${where}.${k} must be a number`);
        break;
      default:
        return bad(`${where}.type must be url, id, text or number`);
    }
    if ("optional" in v) bool(v.optional, `${where}.optional`);
    return v;
  }
  function unavailableReason(raw) {
    if (!isObj(raw)) return null;
    if (typeof raw.minInterpreter === "number" && raw.minInterpreter > INTERPRETER_VERSION) return `needs interpreter ${raw.minInterpreter}`;
    if (Array.isArray(raw.needs)) {
      const known = [...STEP_NAMES, ...CAPABILITIES];
      const missing = raw.needs.filter((n) => typeof n === "string" && !known.includes(n)).slice(0, 3);
      if (missing.length) return `needs ${missing.join(", ")}`;
    }
    return null;
  }
  function checkPlan2(raw) {
    if (!isObj(raw)) return bad("plan must be an object");
    onlyKeys(raw, ["format", "hosts", "inputs", "needs", "minInterpreter", "deny", "limits", "steps"], "plan");
    if (raw.format !== 2) bad("format must be 2");
    if (!Array.isArray(raw.hosts) || !raw.hosts.length || raw.hosts.length > 8) bad("hosts must be 1..8 hostnames");
    const hosts = raw.hosts.map((h) => str(h, "host", 253).toLowerCase());
    for (const h of hosts) {
      if (!publicHost(h)) bad(`host "${h}" is not a public hostname`);
      if (hostDenied(h)) bad(`host "${h}" is on the bundled denylist`);
    }
    if (!isObj(raw.inputs) || Object.keys(raw.inputs).length > 12) bad("inputs must be an object of up to 12");
    const inputs = /* @__PURE__ */ new Set();
    for (const [k, spec] of Object.entries(raw.inputs)) {
      name(k, "input name");
      input(spec, `inputs.${k}`);
      inputs.add(k);
    }
    if ("minInterpreter" in raw) int(raw.minInterpreter, "minInterpreter", 1, 1e3);
    if ("needs" in raw) {
      if (!Array.isArray(raw.needs) || raw.needs.length > 20) bad("needs must be a list of up to 20");
      for (const n of raw.needs) str(n, "needs entry", 40);
    }
    if ("deny" in raw) {
      if (!Array.isArray(raw.deny) || raw.deny.length > 40) bad("deny must be a list of up to 40 words");
      for (const x of raw.deny) str(x, "deny word", 40);
    }
    if ("limits" in raw) {
      const l = raw.limits;
      if (!isObj(l)) return bad("limits must be an object");
      onlyKeys(l, ["steps", "runMs", "tabs"], "limits");
      for (const k of ["steps", "runMs", "tabs"]) if (k in l) int(l[k], `limits.${k}`, 1, PLAN2_CAPS[k]);
    }
    if (!Array.isArray(raw.steps) || !raw.steps.length) return bad("steps must be a non-empty list");
    const ctx = { ids: /* @__PURE__ */ new Set(), inputs, vars: /* @__PURE__ */ new Set(), hosts, used: /* @__PURE__ */ new Set(), count: 0, posts: /* @__PURE__ */ new Set() };
    for (const s of raw.steps) step(s, ctx, { each: 0, loop: 0 });
    const named = [...ctx.posts].find((e) => !LEGACY_ENDPOINTS.includes(e));
    if (named && !(typeof raw.minInterpreter === "number" && raw.minInterpreter >= NAMED_ENDPOINTS_INTERPRETER)) bad(`a post to "${named}" needs minInterpreter ${NAMED_ENDPOINTS_INTERPRETER} or higher`);
  }
  function validatePlan2(raw) {
    try {
      checkPlan2(raw);
      return { ok: true };
    } catch (e) {
      if (e instanceof Bad) return { ok: false, reason: e.message };
      return { ok: false, reason: "plan could not be checked" };
    }
  }
  var import_browser_polyfill_min7, INTERPRETER_VERSION, STEP_NAMES, CAPABILITIES, PLAN2_CAPS, DEFAULT_IMAGE_BYTES, ENDPOINT_PREFIX, ENDPOINT_ALIASES, ENDPOINT_DENY, ENDPOINT_NAME_RE, LEGACY_ENDPOINTS, NAMED_ENDPOINTS_INTERPRETER, HOST_RE, LOCAL_SUFFIX, HOST_DENY_SUFFIXES, HOST_DENY_LABELS, HOST_DENY_WORDS, REF_RE, Bad, bad, MAX_STR, MAX_RX, ID_RE, NAME_RE2, CODE_RE, ATTRS, KEYS, FORMATS;
  var init_plan2 = __esm({
    "src/lib/plan2.ts"() {
      "use strict";
      import_browser_polyfill_min7 = __toESM(require_browser_polyfill_min(), 1);
      INTERPRETER_VERSION = 4;
      STEP_NAMES = [
        "open",
        "navigate",
        "wait",
        "click",
        "fill",
        "select",
        "key",
        "scroll",
        "read",
        "image",
        "pdf",
        "fetch",
        "download",
        "set",
        "if",
        "each",
        "break",
        "stop",
        "post",
        "fail",
        "pause"
      ];
      CAPABILITIES = ["debugger", "downloads", "allFrames", "pageWindow"];
      PLAN2_CAPS = {
        steps: 800,
        each: 200,
        runMs: 12e5,
        tabs: 4,
        files: 8,
        /** One image or download. */
        fileBytes: 15 * 1024 * 1024,
        /** A fetch step's response text. */
        fetchBytes: 4 * 1024 * 1024,
        /** All files in one result post. */
        postBytes: 24 * 1024 * 1024,
        /** The text of a post step's data (files are counted apart). */
        postData: 256 * 1024,
        /** The JSON body of a fetch step. */
        fetchBody: 64 * 1024
      };
      DEFAULT_IMAGE_BYTES = 5 * 1024 * 1024;
      ENDPOINT_PREFIX = "/api/extension/";
      ENDPOINT_ALIASES = { result: "plan-result" };
      ENDPOINT_DENY = ["pair", "commands", "plans", "scrape-config", "plan-result"];
      ENDPOINT_NAME_RE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
      LEGACY_ENDPOINTS = ["result", "egift"];
      NAMED_ENDPOINTS_INTERPRETER = 4;
      HOST_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
      LOCAL_SUFFIX = /\.(local|localhost|internal|lan|home|home\.arpa|corp|intranet)$/;
      HOST_DENY_SUFFIXES = [
        // where the signed plans, the tracker's code and browser extensions come from
        "github.com",
        "githubusercontent.com",
        "github.io",
        "githubassets.com",
        "gitlab.com",
        "bitbucket.org",
        "chromewebstore.google.com",
        "chrome.google.com",
        "addons.mozilla.org",
        "microsoftedge.microsoft.com",
        // accounts and sign-in
        "accounts.google.com",
        "myaccount.google.com",
        "passwords.google.com",
        "takeout.google.com",
        "admin.google.com",
        "appleid.apple.com",
        "account.apple.com",
        "idmsa.apple.com",
        "icloud.com",
        "microsoftonline.com",
        "live.com",
        "account.microsoft.com",
        "okta.com",
        "auth0.com",
        "duosecurity.com",
        "onelogin.com",
        "authy.com",
        "id.me",
        "login.gov",
        // email
        "gmail.com",
        "mail.google.com",
        "outlook.com",
        "hotmail.com",
        "office.com",
        "office365.com",
        "yahoo.com",
        "aol.com",
        "proton.me",
        "protonmail.com",
        "fastmail.com",
        "tutanota.com",
        "tuta.com",
        "zoho.com",
        "gmx.com",
        "mail.com",
        "hey.com",
        // password managers
        "bitwarden.com",
        "bitwarden.eu",
        "1password.com",
        "1password.ca",
        "1password.eu",
        "lastpass.com",
        "dashlane.com",
        "keepersecurity.com",
        "nordpass.com",
        "roboform.com",
        "enpass.io",
        // payments, card issuers, brokers, crypto, tax
        "paypal.com",
        "venmo.com",
        "cash.app",
        "zellepay.com",
        "wise.com",
        "stripe.com",
        "squareup.com",
        "plaid.com",
        "affirm.com",
        "klarna.com",
        "afterpay.com",
        "chase.com",
        "wellsfargo.com",
        "citi.com",
        "capitalone.com",
        "americanexpress.com",
        "discover.com",
        "synchrony.com",
        "barclaysus.com",
        "usaa.com",
        "navyfederal.org",
        "ally.com",
        "sofi.com",
        "chime.com",
        "schwab.com",
        "fidelity.com",
        "vanguard.com",
        "etrade.com",
        "robinhood.com",
        "coinbase.com",
        "binance.com",
        "kraken.com",
        "gemini.com",
        "intuit.com"
      ];
      HOST_DENY_LABELS = [
        "login",
        "signin",
        "signon",
        "sso",
        "auth",
        "oauth",
        "idp",
        "accounts",
        "mail",
        "webmail",
        "passwords",
        "vault",
        "wallet",
        "pay",
        "payments",
        "checkout",
        "banking",
        "gov",
        "mil"
      ];
      HOST_DENY_WORDS = /bank|creditunion|paypal/;
      REF_RE = /\{([A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)*)\}/g;
      Bad = class extends Error {
      };
      bad = (m) => {
        throw new Bad(m);
      };
      MAX_STR = 2e3;
      MAX_RX = 500;
      ID_RE = /^[A-Za-z][A-Za-z0-9_-]{0,47}$/;
      NAME_RE2 = /^[A-Za-z][A-Za-z0-9_]{0,47}$/;
      CODE_RE = /^[a-z][a-z0-9-]{1,40}$/;
      ATTRS = ["text", "href", "src", "value", "alt", "title", "aria-label"];
      KEYS = ["Enter", "Tab", "Escape", "ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "PageDown", "PageUp", "Home", "End", "Space"];
      FORMATS = ["png", "jpg", "gif", "webp", "pdf"];
    }
  });

  // src/lib/stepPlan.ts
  function effectiveLimits(plan) {
    const l = plan.limits ?? {};
    return {
      steps: Math.min(l.steps ?? PLAN_CAPS.steps, PLAN_CAPS.steps),
      repeat: Math.min(l.repeat ?? PLAN_CAPS.repeat, PLAN_CAPS.repeat),
      runMs: Math.min(l.runMs ?? PLAN_CAPS.runMs, PLAN_CAPS.runMs),
      tabs: Math.min(l.tabs ?? PLAN_CAPS.tabs, PLAN_CAPS.tabs)
    };
  }
  function isObj2(v) {
    if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
    const p = Object.getPrototypeOf(v);
    return p === Object.prototype || p === null;
  }
  function onlyKeys2(o, allowed, where) {
    for (const k of Object.keys(o)) if (!allowed.includes(k)) bad2(`${where}: unknown key "${k}"`);
  }
  function str2(v, where, max = MAX_STR2) {
    if (typeof v !== "string" || !v || v.length > max) return bad2(`${where} must be a non-empty string up to ${max} characters`);
    return v;
  }
  function rx2(v, where) {
    const s = str2(v, where, MAX_RX2);
    try {
      new RegExp(s, "i");
    } catch {
      bad2(`${where} is not a valid regex`);
    }
    return s;
  }
  function int2(v, where, min, max) {
    if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) return bad2(`${where} must be an integer ${min}..${max}`);
    return v;
  }
  function code2(v, where) {
    if (typeof v !== "string" || !PLAN_FAILURE_CODES.includes(v)) bad2(`${where} is not a known failure code`);
  }
  function cond2(v, where, opts = {}) {
    if (!isObj2(v)) return bad2(`${where} must be an object`);
    onlyKeys2(v, ["exists", "clickable", "label", "text", "alert", "changed", "counterAtEnd"], where);
    const kinds = ["exists", "clickable", "label", "text", "alert", "counterAtEnd"].filter((k) => k in v);
    if (kinds.length !== 1) bad2(`${where} needs exactly one of exists, clickable, label, text, alert, counterAtEnd`);
    if ("exists" in v) str2(v.exists, `${where}.exists`);
    if ("clickable" in v) str2(v.clickable, `${where}.clickable`);
    if ("label" in v) str2(v.label, `${where}.label`);
    if ("text" in v) rx2(v.text, `${where}.text`);
    if ("alert" in v && v.alert !== true) bad2(`${where}.alert must be true`);
    if ("counterAtEnd" in v) {
      if (v.counterAtEnd !== true) bad2(`${where}.counterAtEnd must be true`);
      if (!opts.counter) bad2(`${where}: counterAtEnd is only for stopIf`);
    }
    if ("changed" in v && (v.changed !== true || !("label" in v))) bad2(`${where}.changed needs a label condition`);
  }
  function inputValue(v, where, inputs) {
    const s = str2(v, where);
    if (s.includes("$")) {
      const name2 = /^\$([A-Za-z]+)$/.exec(s)?.[1];
      if (!name2 || !VALUE_INPUTS.includes(name2)) bad2(`${where} may only be $link or $email, never a page read`);
      if (!inputs.includes(name2)) bad2(`${where} uses input "${name2}" the plan does not declare`);
    }
    return s;
  }
  function step2(raw, ctx, nested, inLoop) {
    if (!isObj2(raw)) return bad2("a step must be an object");
    if (++ctx.count > PLAN_CAPS.steps) bad2(`more than ${PLAN_CAPS.steps} steps`);
    const id = str2(raw.id, "step id", 48);
    if (!ID_RE2.test(id)) bad2(`bad step id "${id}"`);
    if (ctx.ids.has(id)) bad2(`duplicate step id "${id}"`);
    ctx.ids.add(id);
    const w = `step "${id}"`;
    const d = raw.do;
    switch (d) {
      case "open": {
        onlyKeys2(raw, ["id", "do", "url"], w);
        const url = inputValue(raw.url, `${w}.url`, ctx.inputs);
        if (!url.startsWith("$")) {
          let u = null;
          try {
            u = new URL(url);
          } catch {
          }
          if (!u || u.protocol !== "https:" || !ctx.hosts.includes(u.hostname.toLowerCase())) bad2(`${w}.url must be $link or an https URL on a plan host`);
        }
        return;
      }
      case "wait": {
        onlyKeys2(raw, ["id", "do", "any", "until", "timeout", "timeoutFirst", "timeoutAlt", "alert", "timeoutMs"], w);
        if ("any" in raw === "until" in raw) bad2(`${w} needs exactly one of any, until`);
        if ("any" in raw) {
          if (nested) bad2(`${w}: any/go only at the top level`);
          if (!Array.isArray(raw.any) || !raw.any.length || raw.any.length > 12) bad2(`${w}.any must be 1..12 entries`);
          for (const [i, a] of raw.any.entries()) {
            if (!isObj2(a)) return bad2(`${w}.any[${i}] must be an object`);
            onlyKeys2(a, ["when", "go", "opened"], `${w}.any[${i}]`);
            cond2(a.when, `${w}.any[${i}].when`);
            str2(a.go, `${w}.any[${i}].go`, 48);
            if ("opened" in a && !OPENED.includes(a.opened)) bad2(`${w}.any[${i}].opened is not known`);
          }
        } else cond2(raw.until, `${w}.until`);
        code2(raw.timeout, `${w}.timeout`);
        if ("timeoutFirst" in raw) code2(raw.timeoutFirst, `${w}.timeoutFirst`);
        if ("alert" in raw) code2(raw.alert, `${w}.alert`);
        if ("timeoutAlt" in raw) {
          const a = raw.timeoutAlt;
          if (!isObj2(a)) return bad2(`${w}.timeoutAlt must be an object`);
          onlyKeys2(a, ["when", "code"], `${w}.timeoutAlt`);
          cond2(a.when, `${w}.timeoutAlt.when`);
          code2(a.code, `${w}.timeoutAlt.code`);
        }
        if ("timeoutMs" in raw) int2(raw.timeoutMs, `${w}.timeoutMs`, 1, MAX_MS2);
        return;
      }
      case "click": {
        onlyKeys2(raw, ["id", "do", "selector", "clickable", "orText", "follow", "landed", "retryKeepInTab", "delayMs", "else"], w);
        if (!("selector" in raw || "clickable" in raw || "orText" in raw)) bad2(`${w} needs selector, clickable or orText`);
        if ("selector" in raw) str2(raw.selector, `${w}.selector`);
        if ("clickable" in raw) str2(raw.clickable, `${w}.clickable`);
        if ("orText" in raw) rx2(raw.orText, `${w}.orText`);
        if ("follow" in raw) {
          if (raw.follow !== "new-tab-or-same") bad2(`${w}.follow must be "new-tab-or-same"`);
          if (nested) bad2(`${w}: follow only at the top level`);
          if (!("landed" in raw)) bad2(`${w}.follow needs a landed condition`);
          cond2(raw.landed, `${w}.landed`);
          const l = raw.landed;
          if ("changed" in l) bad2(`${w}.landed cannot use changed`);
        } else if ("landed" in raw || "retryKeepInTab" in raw) bad2(`${w}: landed and retryKeepInTab need follow`);
        if ("retryKeepInTab" in raw && typeof raw.retryKeepInTab !== "boolean") bad2(`${w}.retryKeepInTab must be a boolean`);
        if ("delayMs" in raw) int2(raw.delayMs, `${w}.delayMs`, 0, MAX_MS2);
        if ("else" in raw) code2(raw.else, `${w}.else`);
        return;
      }
      case "fill": {
        onlyKeys2(raw, ["id", "do", "selector", "value", "submit", "submitButton", "buttons", "submitText", "delayMs", "else"], w);
        str2(raw.selector, `${w}.selector`);
        if (!str2(raw.value, `${w}.value`).startsWith("$")) bad2(`${w}.value must be $link or $email`);
        inputValue(raw.value, `${w}.value`, ctx.inputs);
        if ("submit" in raw && typeof raw.submit !== "boolean") bad2(`${w}.submit must be a boolean`);
        if ("submitButton" in raw) str2(raw.submitButton, `${w}.submitButton`);
        if ("buttons" in raw) str2(raw.buttons, `${w}.buttons`);
        if ("submitText" in raw) rx2(raw.submitText, `${w}.submitText`);
        if ("delayMs" in raw) int2(raw.delayMs, `${w}.delayMs`, 0, MAX_MS2);
        if ("else" in raw) code2(raw.else, `${w}.else`);
        return;
      }
      case "read": {
        onlyKeys2(raw, ["id", "do", "into", "all", "fields", "secret", "parse"], w);
        const into = str2(raw.into, `${w}.into`, 48);
        if (!ID_RE2.test(into)) bad2(`${w}.into is not a valid name`);
        if ("all" in raw === "fields" in raw) bad2(`${w} needs exactly one of all, fields`);
        if ("all" in raw) str2(raw.all, `${w}.all`);
        const names = [];
        if ("fields" in raw) {
          if (!isObj2(raw.fields) || !Object.keys(raw.fields).length || Object.keys(raw.fields).length > 12) bad2(`${w}.fields must hold 1..12 entries`);
          for (const [k, f] of Object.entries(raw.fields)) {
            if (!ID_RE2.test(k)) bad2(`${w}.fields: bad name "${k}"`);
            if (!isObj2(f)) return bad2(`${w}.fields.${k} must be an object`);
            onlyKeys2(f, ["label", "selector", "regex"], `${w}.fields.${k}`);
            if (Object.keys(f).length !== 1) bad2(`${w}.fields.${k} needs exactly one of label, selector, regex`);
            if ("label" in f) str2(f.label, `${w}.fields.${k}.label`);
            if ("selector" in f) str2(f.selector, `${w}.fields.${k}.selector`);
            if ("regex" in f) rx2(f.regex, `${w}.fields.${k}.regex`);
            names.push(k);
          }
        }
        if ("secret" in raw) {
          if (!Array.isArray(raw.secret) || raw.secret.some((s) => typeof s !== "string" || !names.includes(s))) bad2(`${w}.secret must list field names`);
        }
        if ("parse" in raw) {
          if (raw.parse !== "card") bad2(`${w}.parse must be "card"`);
          if (!inLoop) bad2(`${w}: parse only inside repeat`);
        }
        ctx.vars.add(into);
        return;
      }
      case "shoot": {
        onlyKeys2(raw, ["id", "do", "selector", "into"], w);
        str2(raw.selector, `${w}.selector`);
        const into = str2(raw.into, `${w}.into`, 48);
        if (!ID_RE2.test(into)) bad2(`${w}.into is not a valid name`);
        ctx.vars.add(into);
        return;
      }
      case "post": {
        onlyKeys2(raw, ["id", "do", "to", "body", "else"], w);
        const to = str2(raw.to, `${w}.to`, 48);
        if (!endpointPath(to)) bad2(`${w}.to "${to}" is not an endpoint name`);
        if (!isObj2(raw.body) || Object.keys(raw.body).length > 12) bad2(`${w}.body must be an object`);
        for (const [k, v] of Object.entries(raw.body)) {
          if (!ID_RE2.test(k)) bad2(`${w}.body: bad key "${k}"`);
          const s = str2(v, `${w}.body.${k}`, 80);
          if (!/^\$[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)?$/.test(s)) bad2(`${w}.body.${k} must be a $variable`);
        }
        if ("else" in raw) code2(raw.else, `${w}.else`);
        return;
      }
      case "repeat": {
        onlyKeys2(raw, ["id", "do", "max", "steps", "onMax"], w);
        if (nested) bad2(`${w}: repeat cannot nest`);
        int2(raw.max, `${w}.max`, 1, PLAN_CAPS.repeat);
        if (!Array.isArray(raw.steps) || !raw.steps.length) bad2(`${w}.steps must be a non-empty list`);
        if ("onMax" in raw) code2(raw.onMax, `${w}.onMax`);
        for (const s of raw.steps) step2(s, ctx, true, true);
        return;
      }
      case "stopIf": {
        onlyKeys2(raw, ["id", "do", "when"], w);
        if (!inLoop) bad2(`${w}: stopIf only inside repeat`);
        cond2(raw.when, `${w}.when`, { counter: true });
        return;
      }
      case "go": {
        onlyKeys2(raw, ["id", "do", "to"], w);
        if (nested) bad2(`${w}: go only at the top level`);
        str2(raw.to, `${w}.to`, 48);
        return;
      }
      case "fail": {
        onlyKeys2(raw, ["id", "do", "code"], w);
        code2(raw.code, `${w}.code`);
        return;
      }
      default:
        return bad2(`${w}: unknown step "${String(d).slice(0, 40)}"`);
    }
  }
  function gotoTargets(steps, top) {
    for (const s of steps) {
      if (s.do === "go" && !top.has(s.to)) bad2(`step "${String(s.id)}": go target "${String(s.to)}" is not a top-level step`);
      if (s.do === "wait" && Array.isArray(s.any)) {
        for (const a of s.any) if (!top.has(a.go)) bad2(`step "${String(s.id)}": go target "${a.go}" is not a top-level step`);
      }
    }
  }
  function checkPlan(raw) {
    if (!isObj2(raw)) return bad2("plan must be an object");
    onlyKeys2(raw, ["hosts", "inputs", "limits", "timing", "page", "patterns", "steps"], "plan");
    if (!Array.isArray(raw.hosts) || !raw.hosts.length || raw.hosts.length > 8) bad2("hosts must be 1..8 hostnames");
    const hosts = raw.hosts.map((h) => str2(h, "host", 253).toLowerCase());
    for (const h of hosts) {
      if (!publicHost(h)) bad2(`host "${h}" is not a public hostname`);
      if (hostDenied(h)) bad2(`host "${h}" is on the bundled denylist`);
    }
    if (!Array.isArray(raw.inputs) || raw.inputs.some((i) => !PLAN_INPUTS.includes(i))) bad2("inputs must be from link, email, orderId");
    const inputs = raw.inputs;
    if ("limits" in raw) {
      const l = raw.limits;
      if (!isObj2(l)) return bad2("limits must be an object");
      onlyKeys2(l, ["steps", "repeat", "runMs", "tabs"], "limits");
      for (const k of ["steps", "repeat", "runMs", "tabs"]) {
        if (k in l) int2(l[k], `limits.${k}`, 1, PLAN_CAPS[k]);
      }
    }
    if ("timing" in raw) {
      const t = raw.timing;
      if (!isObj2(t)) return bad2("timing must be an object");
      onlyKeys2(t, ["pollMs", "waitMs", "newTabWaitMs"], "timing");
      if ("pollMs" in t) int2(t.pollMs, "timing.pollMs", 100, MAX_MS2);
      for (const k of ["waitMs", "newTabWaitMs"]) if (k in t) int2(t[k], `timing.${k}`, 1, MAX_MS2);
    }
    const p = raw.page;
    if (!isObj2(p)) return bad2("page must be an object");
    onlyKeys2(p, ["clickables", "labelCells", "alert", "alertText", "botCheck", "botCheckText"], "page");
    for (const k of ["clickables", "labelCells", "alert", "botCheck"]) if (k in p) str2(p[k], `page.${k}`);
    for (const k of ["clickables", "labelCells", "alert", "alertText", "botCheck", "botCheckText"]) if (!(k in p)) bad2(`page.${k} is required`);
    rx2(p.alertText, "page.alertText");
    rx2(p.botCheckText, "page.botCheckText");
    if ("patterns" in raw) {
      if (!isObj2(raw.patterns)) return bad2("patterns must be an object");
      for (const [k, v] of Object.entries(raw.patterns)) {
        if (!ID_RE2.test(k)) bad2(`patterns: bad name "${k}"`);
        rx2(v, `patterns.${k}`);
      }
    }
    if (!Array.isArray(raw.steps) || !raw.steps.length) return bad2("steps must be a non-empty list");
    const ctx = { ids: /* @__PURE__ */ new Set(), top: /* @__PURE__ */ new Set(), plan: raw, inputs, hosts, count: 0, vars: /* @__PURE__ */ new Set() };
    for (const s of raw.steps) if (isObj2(s) && typeof s.id === "string") ctx.top.add(s.id);
    for (const s of raw.steps) step2(s, ctx, false, false);
    gotoTargets(raw.steps, ctx.top);
    const lim = effectiveLimits({ limits: raw.limits });
    if (ctx.count > lim.steps) bad2(`plan has ${ctx.count} steps, over its limit of ${lim.steps}`);
  }
  function validatePlan(raw) {
    try {
      checkPlan(raw);
      return { ok: true };
    } catch (e) {
      if (e instanceof Bad2) return { ok: false, reason: e.message };
      return { ok: false, reason: "plan could not be checked" };
    }
  }
  function validatePlanFile(raw) {
    if (!isObj2(raw)) return { ok: false, reason: "plan file must be an object" };
    for (const k of Object.keys(raw)) if (k !== "version" && k !== "plans" && k !== "commands" && k !== "schema") return { ok: false, reason: `unknown top-level key "${k}"` };
    if (typeof raw.version !== "number" || !Number.isInteger(raw.version) || raw.version < 1) return { ok: false, reason: "version must be a positive integer" };
    if (!isObj2(raw.plans)) return { ok: false, reason: "plans must be an object" };
    const plans = {};
    const plans2 = {};
    const unavailable = {};
    for (const [name2, plan] of Object.entries(raw.plans)) {
      if (!ID_RE2.test(name2)) return { ok: false, reason: `bad plan name "${name2}"` };
      if (isObj2(plan) && plan.format === 2) {
        const why = unavailableReason(plan);
        if (why) {
          unavailable[name2] = why;
          continue;
        }
        const c2 = validatePlan2(plan);
        if (c2.ok) plans2[name2] = plan;
        else unavailable[name2] = `invalid: ${c2.reason}`.slice(0, 200);
        continue;
      }
      const c = validatePlan(plan);
      if (!c.ok) return { ok: false, reason: `plan "${name2}": ${c.reason}` };
      plans[name2] = plan;
    }
    let commands;
    if ("commands" in raw) {
      if (!isObj2(raw.commands)) return { ok: false, reason: "commands must be an object" };
      commands = {};
      for (const [type, target] of Object.entries(raw.commands)) {
        if (!/^[A-Z][A-Z0-9_]{2,40}$/.test(type) || typeof target !== "string" || !ID_RE2.test(target)) return { ok: false, reason: `bad command mapping "${type}"` };
        commands[type] = target;
      }
    }
    return { ok: true, file: { version: raw.version, plans, plans2, unavailable, ...commands ? { commands } : {} } };
  }
  var import_browser_polyfill_min8, PLAN_CAPS, PLAN_INPUTS, VALUE_INPUTS, PLAN_FAILURE_CODES, ID_RE2, MAX_STR2, MAX_RX2, MAX_MS2, OPENED, Bad2, bad2, bundledCheck2, BUNDLED_PLANS, BUNDLED_PLANS_ERROR;
  var init_stepPlan = __esm({
    "src/lib/stepPlan.ts"() {
      "use strict";
      import_browser_polyfill_min8 = __toESM(require_browser_polyfill_min(), 1);
      init_plans_default();
      init_plan2();
      PLAN_CAPS = { steps: 600, repeat: 100, runMs: 12e5, tabs: 4 };
      PLAN_INPUTS = ["link", "email", "orderId"];
      VALUE_INPUTS = ["link", "email"];
      PLAN_FAILURE_CODES = [
        "page-timeout",
        "bot-check",
        "email-rejected",
        "email-no-response",
        "no-open-button",
        "out-of-sequence",
        "total-mismatch",
        "ended-early",
        "save-failed",
        "link-rejected",
        "click-denied",
        "plan-failed"
      ];
      ID_RE2 = /^[A-Za-z][A-Za-z0-9_-]{0,47}$/;
      MAX_STR2 = 2e3;
      MAX_RX2 = 500;
      MAX_MS2 = 3e5;
      OPENED = ["new-tab", "same-tab", "kept-in-tab"];
      Bad2 = class extends Error {
      };
      bad2 = (m) => {
        throw new Bad2(m);
      };
      bundledCheck2 = validatePlanFile(plans_default_default);
      BUNDLED_PLANS = bundledCheck2.ok ? bundledCheck2.file : null;
      BUNDLED_PLANS_ERROR = bundledCheck2.ok ? null : bundledCheck2.reason;
    }
  });

  // src/lib/planKey.ts
  var import_browser_polyfill_min9;
  var init_planKey = __esm({
    "src/lib/planKey.ts"() {
      "use strict";
      import_browser_polyfill_min9 = __toESM(require_browser_polyfill_min(), 1);
    }
  });

  // src/lib/planRemote.ts
  function describePlanStatus(s) {
    const x = s ?? { source: "bundled", version: BUNDLED_PLANS?.version ?? 0, code: "no-tracker" };
    return `Plans v${x.version} (${x.source}, ${x.code})`;
  }
  var import_browser_polyfill_min10, NEGOTIATION_QUERY, PLAN_STATUS_KEY;
  var init_planRemote = __esm({
    "src/lib/planRemote.ts"() {
      "use strict";
      import_browser_polyfill_min10 = __toESM(require_browser_polyfill_min(), 1);
      init_stepPlan();
      init_planKey();
      init_plan2();
      NEGOTIATION_QUERY = `interp=${INTERPRETER_VERSION}&steps=${STEP_NAMES.join(",")}&caps=${CAPABILITIES.join(",")}`;
      PLAN_STATUS_KEY = "remotePlansStatus";
    }
  });

  // src/lib/pairing.ts
  function trackerBase(trackerUrl) {
    return trackerUrl.trim().replace(/\/+$/, "");
  }
  function approvalUrl(trackerUrl, code3) {
    return `${trackerBase(trackerUrl)}/extension/pair?code=${encodeURIComponent(code3)}`;
  }
  async function beginPairing(trackerUrl, browser, fetchImpl, now) {
    const base = trackerBase(trackerUrl);
    const res = await fetchImpl(`${base}/api/extension/pair`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ browser })
    });
    if (res.status === 429) throw new Error("Too many pairings waiting on the tracker; try again in a few minutes.");
    if (!res.ok) throw new Error(`The tracker refused to start pairing (HTTP ${res.status}). Update the tracker?`);
    const body = await res.json().catch(() => null);
    if (typeof body?.code !== "string" || typeof body?.claim !== "string" || !body.code || !body.claim) {
      throw new Error("The tracker sent an unexpected pairing reply.");
    }
    return { trackerUrl: base, code: body.code, claim: body.claim, expiresAt: now + PAIRING_TTL_MS };
  }
  async function stepPairing(store, save, fetchImpl, now) {
    const p = await store.get();
    if (!p) return { state: "none" };
    if (now >= p.expiresAt) {
      await store.clear(p.code);
      return { state: "expired" };
    }
    let res;
    try {
      res = await fetchImpl(`${p.trackerUrl}/api/extension/pair/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: p.code, claim: p.claim })
      });
    } catch {
      return { state: "error", message: "Could not reach the tracker." };
    }
    if (res.status === 404) {
      await store.clear(p.code);
      return { state: "unknown" };
    }
    if (!res.ok) return { state: "error", message: `Pairing check failed (HTTP ${res.status}).` };
    const body = await res.json().catch(() => null);
    if (body?.status === "pending") return { state: "pending", expiresAt: p.expiresAt };
    if (body?.status !== "approved" || typeof body.secret !== "string" || body.userId == null) {
      return { state: "error", message: "The tracker sent an unexpected pairing reply." };
    }
    const userName = typeof body.userName === "string" ? body.userName : "";
    await save({ secret: body.secret, userId: String(body.userId), userName });
    await store.clear(p.code);
    return { state: "paired", userName };
  }
  async function checkSecret(trackerUrl, userId, secret, fetchImpl) {
    try {
      const res = await fetchImpl(`${trackerBase(trackerUrl)}/api/extension/scrape-config`, {
        // The user-id header sends the request down the tracker's extension path; any value does.
        headers: { "X-Extension-User-Id": userId || "0", "X-Extension-Secret": secret }
      });
      if (res.status === 401) return "rejected";
      return res.ok || res.status === 304 ? "ok" : "unreachable";
    } catch {
      return "unreachable";
    }
  }
  function localPairingStore() {
    return {
      async get() {
        const got = await chrome.storage.local.get(PAIRING_KEY).catch(() => ({}));
        const p = got[PAIRING_KEY];
        return p && typeof p.code === "string" && typeof p.claim === "string" ? p : null;
      },
      async set(p) {
        await chrome.storage.local.set({ [PAIRING_KEY]: p });
      },
      async clear(code3) {
        const got = await chrome.storage.local.get(PAIRING_KEY).catch(() => ({}));
        if (got[PAIRING_KEY]?.code === code3) await chrome.storage.local.remove(PAIRING_KEY);
      }
    };
  }
  var import_browser_polyfill_min11, PAIRING_KEY, PAIRING_TTL_MS, PAIRING_POLL_MS;
  var init_pairing = __esm({
    "src/lib/pairing.ts"() {
      "use strict";
      import_browser_polyfill_min11 = __toESM(require_browser_polyfill_min(), 1);
      PAIRING_KEY = "pendingPairing";
      PAIRING_TTL_MS = 9.5 * 6e4;
      PAIRING_POLL_MS = 2e3;
    }
  });

  // src/lib/scrubLink.ts
  var import_browser_polyfill_min12;
  var init_scrubLink = __esm({
    "src/lib/scrubLink.ts"() {
      "use strict";
      import_browser_polyfill_min12 = __toESM(require_browser_polyfill_min(), 1);
    }
  });

  // src/lib/groupLinks.ts
  function isGroupEnabled(s, key) {
    return s?.[key] === true;
  }
  function originsForGroup(site) {
    return [`https://*.${site.domain}/*`, `https://${site.domain}/*`];
  }
  var import_browser_polyfill_min13, GROUP_SITES, GROUP_LINKS_KEY;
  var init_groupLinks = __esm({
    "src/lib/groupLinks.ts"() {
      "use strict";
      import_browser_polyfill_min13 = __toESM(require_browser_polyfill_min(), 1);
      init_scrubLink();
      GROUP_SITES = [
        { key: "bfmr", label: "BFMR", domain: "bfmr.com" },
        { key: "bg", label: "BuyingGroup", domain: "buyinggroup.com" },
        { key: "bigsky", label: "Big Sky Buyers", domain: "bigskybuyers.com" },
        { key: "cok", label: "Cash Out Kings", domain: "thecashoutkings.com", note: "Only redirects your clicks; reads and sends nothing from the page." }
      ];
      GROUP_LINKS_KEY = "groupLinkSites";
    }
  });

  // src/lib/portalNudge.ts
  function originsForRetailers(domains = RETAILER_DOMAINS) {
    return domains.flatMap((d) => [`https://*.${d}/*`, `https://${d}/*`]);
  }
  var import_browser_polyfill_min14, PORTAL_NUDGE_KEY, CACHE_TTL_MS, ERROR_TTL_MS, NOT_DEPLOYED_TTL_MS, SNOOZE_MS, RETAILER_DOMAINS;
  var init_portalNudge = __esm({
    "src/lib/portalNudge.ts"() {
      "use strict";
      import_browser_polyfill_min14 = __toESM(require_browser_polyfill_min(), 1);
      init_groupLinks();
      PORTAL_NUDGE_KEY = "portalNudge";
      CACHE_TTL_MS = 6 * 60 * 60 * 1e3;
      ERROR_TTL_MS = 10 * 60 * 1e3;
      NOT_DEPLOYED_TTL_MS = 24 * 60 * 60 * 1e3;
      SNOOZE_MS = 24 * 60 * 60 * 1e3;
      RETAILER_DOMAINS = [
        "amazon.com",
        "walmart.com",
        "target.com",
        "bestbuy.com",
        "homedepot.com",
        "lowes.com",
        "costco.com",
        "staples.com",
        "officedepot.com",
        "macys.com",
        "kohls.com",
        "newegg.com",
        "dell.com",
        "samsclub.com",
        "bhphotovideo.com",
        "gamestop.com"
      ];
    }
  });

  // src/lib/portalNudgeScripts.ts
  async function isNudgeEnabled() {
    const got = await chrome.storage.sync.get(PORTAL_NUDGE_KEY).catch(() => ({}));
    return got[PORTAL_NUDGE_KEY] === true;
  }
  async function syncPortalNudgeScript() {
    try {
      await chrome.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] });
    } catch {
    }
    if (!await isNudgeEnabled()) return;
    const origins = originsForRetailers();
    if (!await chrome.permissions.contains({ origins }).catch(() => false)) return;
    await chrome.scripting.registerContentScripts([{
      id: SCRIPT_ID,
      matches: origins,
      js: ["content/portal-nudge.js"],
      runAt: "document_idle"
    }]).catch(() => {
    });
  }
  var import_browser_polyfill_min15, SCRIPT_ID;
  var init_portalNudgeScripts = __esm({
    "src/lib/portalNudgeScripts.ts"() {
      "use strict";
      import_browser_polyfill_min15 = __toESM(require_browser_polyfill_min(), 1);
      init_portalNudge();
      SCRIPT_ID = "portal-nudge";
    }
  });

  // src/lib/groupLinkScripts.ts
  async function syncGroupLinkScripts() {
    const got = await chrome.storage.sync.get(GROUP_LINKS_KEY).catch(() => ({}));
    const settings = got[GROUP_LINKS_KEY];
    for (const site of GROUP_SITES) {
      try {
        await chrome.scripting.unregisterContentScripts({ ids: [idFor(site)] });
      } catch {
      }
      if (!isGroupEnabled(settings, site.key)) continue;
      const origins = originsForGroup(site);
      if (!await chrome.permissions.contains({ origins }).catch(() => false)) continue;
      await chrome.scripting.registerContentScripts([{
        id: idFor(site),
        matches: origins,
        js: ["content/group-links.js"],
        runAt: "document_start"
      }]).catch(() => {
      });
    }
  }
  var import_browser_polyfill_min16, idFor;
  var init_groupLinkScripts = __esm({
    "src/lib/groupLinkScripts.ts"() {
      "use strict";
      import_browser_polyfill_min16 = __toESM(require_browser_polyfill_min(), 1);
      init_groupLinks();
      idFor = (s) => `group-links-${s.key}`;
    }
  });

  // src/lib/browserTarget.ts
  function extensionBrowser(extensionBaseUrl) {
    return extensionBaseUrl.startsWith("moz-extension://") ? "firefox" : "chrome";
  }
  var import_browser_polyfill_min17;
  var init_browserTarget = __esm({
    "src/lib/browserTarget.ts"() {
      "use strict";
      import_browser_polyfill_min17 = __toESM(require_browser_polyfill_min(), 1);
    }
  });

  // src/options/options.ts
  var require_options = __commonJS({
    "src/options/options.ts"() {
      var import_browser_polyfill_min18 = __toESM(require_browser_polyfill_min());
      init_storage();
      init_api();
      init_tracker_script();
      init_scrapeConfig();
      init_walmartData();
      init_planRemote();
      init_pairing();
      init_portalNudge();
      init_portalNudgeScripts();
      init_groupLinks();
      init_groupLinkScripts();
      init_browserTarget();
      async function showScrapeConfig() {
        const el = document.getElementById("scrapeConfigLabel");
        if (!el) return;
        const got = await chrome.storage.local.get([SCRAPE_STATUS_KEY, PLAN_STATUS_KEY]).catch(() => ({}));
        el.textContent = describeScrapeStatus(got[SCRAPE_STATUS_KEY]) + " \xB7 " + describePlanStatus(got[PLAN_STATUS_KEY]);
      }
      showScrapeConfig();
      var users = [];
      var http = (url, init2) => fetch(url, init2);
      function setPairStatus(text, kind = "") {
        const el = document.getElementById("pairStatus");
        el.textContent = text;
        el.className = `status${kind ? " " + kind : ""}`;
      }
      async function showUsers(trackerUrl) {
        await loadUsers(trackerUrl);
        const { userId } = await getSettings();
        if (userId) document.getElementById("userSelect").value = userId;
      }
      var pairTimer;
      function watchPairing(trackerUrl) {
        clearInterval(pairTimer);
        let busy = false;
        const stop = () => {
          clearInterval(pairTimer);
          pairTimer = void 0;
        };
        pairTimer = setInterval(async () => {
          if (busy) return;
          busy = true;
          try {
            const r = await stepPairing(localPairingStore(), savePaired, http, Date.now());
            if (r.state === "pending") return;
            if (r.state === "error") {
              setPairStatus(`${r.message} Still trying\u2026`, "fail");
              return;
            }
            stop();
            if (r.state === "paired") {
              setPairStatus(`Paired as ${r.userName || "your tracker user"}.`, "ok");
              await showUsers(trackerUrl);
            } else if (r.state === "expired") {
              setPairStatus("Pairing timed out. Click Connect to try again.", "fail");
            } else {
              await showPairState(trackerUrl, "Pairing ended without approval. Click Connect to try again.");
            }
          } finally {
            busy = false;
          }
        }, PAIRING_POLL_MS);
      }
      async function showPairState(trackerUrl, notPaired = "Not paired. Click Connect to pair this browser.") {
        const s = await getSettings();
        const check = await checkSecret(trackerUrl, s.userId, s.extensionSecret, http);
        if (check === "ok") {
          setPairStatus(s.userName ? `Paired as ${s.userName}.` : "Paired.", "ok");
          await showUsers(trackerUrl);
          return check;
        }
        setPairStatus(check === "rejected" ? notPaired : "Could not reach the tracker.", "fail");
        return check;
      }
      async function startPairing(trackerUrl) {
        setPairStatus("Starting pairing\u2026");
        try {
          const p = await beginPairing(trackerUrl, extensionBrowser(chrome.runtime.getURL("")), http, Date.now());
          await localPairingStore().set(p);
          await chrome.tabs.create({ url: approvalUrl(p.trackerUrl, p.code) });
          setPairStatus("Approve this browser in the tracker tab that just opened (sign in if asked). Waiting\u2026");
          watchPairing(p.trackerUrl);
        } catch (err) {
          setPairStatus(err instanceof Error ? err.message : String(err), "fail");
        }
      }
      async function loadUsers(trackerUrl) {
        const select = document.getElementById("userSelect");
        const userSection = document.getElementById("userSection");
        const userStatus = document.getElementById("userStatus");
        userStatus.textContent = "Fetching users\u2026";
        userStatus.className = "status";
        try {
          users = await fetchUsers(trackerUrl);
          select.innerHTML = '<option value="">\u2014 select user \u2014</option>' + users.map((u) => `<option value="${u.id}">${u.name}</option>`).join("");
          userSection.style.display = "block";
          userStatus.textContent = "";
        } catch (err) {
          userStatus.textContent = `Could not load users: ${err instanceof Error ? err.message : String(err)}`;
          userStatus.className = "status fail";
        }
      }
      async function initGroupLinks() {
        const box = document.getElementById("groupLinks");
        const status = document.getElementById("groupLinksStatus");
        const got = await chrome.storage.sync.get(GROUP_LINKS_KEY).catch(() => ({}));
        const current = got[GROUP_LINKS_KEY] ?? {};
        for (const site of GROUP_SITES) {
          const label = document.createElement("label");
          label.style.cssText = "display:flex;flex-direction:row;gap:8px;align-items:center;margin:4px 0";
          const cb = document.createElement("input");
          cb.type = "checkbox";
          cb.checked = current[site.key] === true;
          label.append(cb, document.createTextNode(` ${site.label}${site.note ? " \u2014 " + site.note : ""}`));
          cb.addEventListener("change", () => {
            const on = cb.checked;
            const granting = on ? chrome.permissions.request({ origins: originsForGroup(site) }).catch(() => false) : Promise.resolve(true);
            (async () => {
              if (on && !await granting) {
                cb.checked = false;
                status.textContent = `${site.label}: permission not granted.`;
                status.className = "status fail";
                return;
              }
              current[site.key] = on;
              await chrome.storage.sync.set({ [GROUP_LINKS_KEY]: current });
              await syncGroupLinkScripts();
              status.textContent = `${site.label} ${on ? "on" : "off"}. Reload open ${site.label} tabs.`;
              status.className = "status ok";
            })();
          });
          box.append(label);
        }
      }
      async function initPortalNudge() {
        const cb = document.getElementById("portalNudge");
        const status = document.getElementById("portalNudgeStatus");
        const got = await chrome.storage.sync.get(PORTAL_NUDGE_KEY).catch(() => ({}));
        cb.checked = got[PORTAL_NUDGE_KEY] === true;
        cb.addEventListener("change", () => {
          const on = cb.checked;
          const granting = on ? chrome.permissions.request({ origins: originsForRetailers() }).catch(() => false) : Promise.resolve(true);
          (async () => {
            if (on && !await granting) {
              cb.checked = false;
              status.textContent = "Portal banner: permission not granted.";
              status.className = "status fail";
              return;
            }
            await chrome.storage.sync.set({ [PORTAL_NUDGE_KEY]: on });
            await syncPortalNudgeScript();
            status.textContent = `Portal banner ${on ? "on" : "off"}. Reload open retailer tabs.`;
            status.className = "status ok";
          })();
        });
      }
      async function init() {
        initGroupLinks().catch(() => {
        });
        initPortalNudge().catch(() => {
        });
        const settings = await getSettings();
        document.getElementById("trackerUrl").value = settings.trackerUrl;
        document.getElementById("amazonLastSync").value = settings.amazonLastSync;
        document.getElementById("walmartLastSync").value = settings.walmartLastSync;
        document.getElementById("costcoLastSync").value = settings.costcoLastSync;
        const select = document.getElementById("userSelect");
        if (settings.trackerUrl) {
          const waiting = await localPairingStore().get();
          if (waiting && waiting.trackerUrl === trackerBase(settings.trackerUrl)) {
            setPairStatus("Waiting for approval in the tracker tab\u2026");
            watchPairing(waiting.trackerUrl);
            await showUsers(settings.trackerUrl);
          } else {
            await showPairState(settings.trackerUrl);
          }
          await ensureTrackerScriptRegistered(settings.trackerUrl);
        }
        document.getElementById("connect").addEventListener("click", async () => {
          const trackerUrl = trackerBase(document.getElementById("trackerUrl").value);
          if (!trackerUrl) return;
          const granting = grantTrackerAccess(trackerUrl).catch(() => false);
          await saveSettings({ trackerUrl });
          await granting;
          if (await showPairState(trackerUrl) === "rejected") await startPairing(trackerUrl);
        });
        document.getElementById("saveUser").addEventListener("click", async () => {
          const userId = select.value;
          const user = users.find((u) => String(u.id) === userId);
          await saveSettings({ userId, userName: user?.name ?? "" });
          const saved = document.getElementById("userSaved");
          saved.style.display = "inline";
          setTimeout(() => {
            saved.style.display = "none";
          }, 2e3);
        });
        document.getElementById("saveDates").addEventListener("click", async () => {
          const amazonLastSync = document.getElementById("amazonLastSync").value;
          const walmartLastSync = document.getElementById("walmartLastSync").value;
          const costcoLastSync = document.getElementById("costcoLastSync").value;
          await saveSettings({ amazonLastSync, walmartLastSync, costcoLastSync });
          const saved = document.getElementById("datesSaved");
          saved.style.display = "inline";
          setTimeout(() => {
            saved.style.display = "none";
          }, 2e3);
        });
        document.getElementById("backfillBtn").addEventListener("click", async () => {
          const btn = document.getElementById("backfillBtn");
          const status = document.getElementById("backfillStatus");
          const currentSettings = await getSettings();
          if (!currentSettings.trackerUrl || !currentSettings.userId) {
            status.textContent = "Configure tracker URL and user first.";
            status.className = "status fail";
            return;
          }
          btn.disabled = true;
          status.textContent = "Fetching orders\u2026";
          status.className = "status";
          try {
            const res = await fetch(`${currentSettings.trackerUrl}/api/orders/backfill`, {
              headers: { "X-Extension-User-Id": currentSettings.userId, ...currentSettings.apiKey ? { "X-API-Key": currentSettings.apiKey } : {}, ...currentSettings.extensionSecret ? { "X-Extension-Secret": currentSettings.extensionSecret } : {} }
            });
            if (!res.ok) throw new Error(`API error ${res.status}`);
            const orders = await res.json();
            if (orders.length === 0) {
              status.textContent = "Nothing to backfill.";
              status.className = "status ok";
              btn.disabled = false;
              return;
            }
            status.textContent = `Backfilling ${orders.length} orders\u2026`;
            await initScrapeConfig();
            const W = getScrape("walmart");
            let filled = 0;
            let skipped = 0;
            for (const order of orders) {
              status.textContent = `Backfilling ${filled + skipped + 1}/${orders.length}\u2026`;
              await new Promise((r) => setTimeout(r, 800));
              try {
                if (order.platform !== "Walmart") {
                  skipped++;
                  continue;
                }
                const url = order.sourceUrl ?? W.url("orderDetail", "walmart.com", { orderNumber: order.orderNumber });
                const resp = await chrome.runtime.sendMessage({ type: "FETCH_HTML", url });
                if (resp?.error || !resp?.html) {
                  skipped++;
                  continue;
                }
                const doc = new DOMParser().parseFromString(resp.html, "text/html");
                let title = "";
                let address = "";
                if (order.platform === "Walmart") {
                  if (!order.itemDescription || !order.shippingAddress) {
                    const nextDataEl = doc.querySelector(W.selectors.nextData);
                    if (nextDataEl?.textContent) {
                      try {
                        const ndOrder = nextDataOrder(JSON.parse(nextDataEl.textContent), W);
                        if (ndOrder) {
                          const firstGroup2 = firstGroup(ndOrder, W);
                          if (!order.itemDescription) {
                            const name2 = groupItemName(firstGroup2, W);
                            if (name2) title = name2.slice(0, 120);
                          }
                          if (!order.shippingAddress) {
                            const addrStr = readPath(firstGroup2, W.labels.groupAddressPath);
                            if (typeof addrStr === "string" && addrStr.trim()) address = addrStr.slice(0, 200);
                          }
                        }
                      } catch {
                      }
                    }
                    if (!title) {
                      const productEl = doc.querySelector(W.selectors.productName);
                      const t = (productEl?.textContent ?? "").trim();
                      if (t.length > 5) title = t.slice(0, 120);
                    }
                  }
                }
                if (!title && !address) {
                  skipped++;
                  continue;
                }
                const patch = {};
                if (title) patch.itemDescription = title;
                if (address) patch.shippingAddress = address;
                await fetch(`${currentSettings.trackerUrl}/api/orders/${order.id}`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json", "X-Extension-User-Id": currentSettings.userId, ...currentSettings.apiKey ? { "X-API-Key": currentSettings.apiKey } : {}, ...currentSettings.extensionSecret ? { "X-Extension-Secret": currentSettings.extensionSecret } : {} },
                  body: JSON.stringify(patch)
                });
                filled++;
              } catch {
                skipped++;
              }
            }
            status.textContent = `Done \u2014 ${filled} updated, ${skipped} skipped.`;
            status.className = "status ok";
          } catch (err) {
            status.textContent = `Failed: ${err instanceof Error ? err.message : String(err)}`;
            status.className = "status fail";
          }
          btn.disabled = false;
        });
      }
      init();
    }
  });
  require_options();
})();
