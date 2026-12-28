"use strict";
(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __esm = (fn, res) => function __init() {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  };
  var __commonJS = (cb, mod) => function __require() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };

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
              personPath: "^/(?:checkpoint|ap|errors)/",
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
              store: "https://www.cashbackmonitor.com/cashback-store/{slug}/?vendor={vendor}",
              goTo: "https://www.cashbackmonitor.com/go-to/{portal}/{slug}/"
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
        for (const [name, value] of Object.entries(group)) {
          const where = `${siteKey}.${cat}.${name}`;
          if (!NAME_RE.test(name)) return fail(`bad entry name "${where}"`);
          if (cat === "timeoutsMs") {
            if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > MAX_MS) return fail(`${where} must be an integer 0..${MAX_MS}`);
            site.timeoutsMs[name] = value;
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
          site[cat][name] = value;
        }
      }
      sites[siteKey] = site;
    }
    return { ok: true, config: { version, sites } };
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
      regex(name, flags) {
        return compile(out.patterns[name], flags) ?? compile(def?.patterns[name], flags) ?? new RegExp("(?!)", flags && flags.replace(/[uv]/g, ""));
      },
      url(name, domain, vars) {
        for (const tpl of [out.urls[name], def?.urls[name]]) {
          if (!tpl || !isSiteUrl(tpl, domain)) continue;
          const filled = vars ? fillTemplate(tpl, vars) : tpl;
          if (isSiteUrl(filled, domain)) return filled;
        }
        return "";
      },
      list(name) {
        return (out.labels[name] ?? "").split("|").filter(Boolean);
      }
    };
    resolved.set(siteKey, out);
    return out;
  }
  var SCRAPE_CATEGORIES, NAME_RE, SITE_RE, MAX_STRING, MAX_MS, bundledCheck, BUNDLED_SCRAPE_CONFIG, active, resolved;
  var init_scrapeConfig = __esm({
    "src/lib/scrapeConfig.ts"() {
      "use strict";
      init_scrapeConfig_default();
      SCRAPE_CATEGORIES = ["selectors", "labels", "patterns", "urls", "timeoutsMs"];
      NAME_RE = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
      SITE_RE = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
      MAX_STRING = 2e4;
      MAX_MS = 864e5;
      bundledCheck = validateScrapeConfig(scrapeConfig_default_default);
      BUNDLED_SCRAPE_CONFIG = bundledCheck.ok ? bundledCheck.config : scrapeConfig_default_default;
      active = BUNDLED_SCRAPE_CONFIG;
      resolved = /* @__PURE__ */ new Map();
    }
  });

  // src/lib/costcoPage.ts
  function captureConfig(S) {
    return {
      apiHost: S.urls.apiHost ?? "",
      graphqlPath: S.urls.graphqlPath ?? "",
      authHeader: (S.labels.authHeader ?? "").toLowerCase(),
      clientIdHeader: (S.labels.clientIdHeader ?? "").toLowerCase(),
      orderListKey: S.labels.orderListKey ?? "",
      orderDetailsKey: S.labels.orderDetailsKey ?? "",
      receiptsKey: S.labels.receiptsKey ?? "",
      orderNumberField: S.labels.detailOrderNumberField ?? "",
      receiptIdField: S.labels.receiptIdField ?? ""
    };
  }
  function readCaptureConfig(raw) {
    if (!raw || typeof raw !== "object") return null;
    const r = raw;
    const out = {};
    for (const k of CAPTURE_KEYS) {
      const v = r[k];
      if (typeof v !== "string" || !v || v.length > 200) return null;
      out[k] = k === "authHeader" || k === "clientIdHeader" ? v.toLowerCase() : v;
    }
    return out;
  }
  var CAPTURE_KEYS, CAPTURE_CONFIG_REQUEST, CAPTURE_CONFIG_MESSAGE;
  var init_costcoPage = __esm({
    "src/lib/costcoPage.ts"() {
      "use strict";
      init_scrapeConfig();
      CAPTURE_KEYS = ["apiHost", "graphqlPath", "authHeader", "clientIdHeader", "orderListKey", "orderDetailsKey", "receiptsKey", "orderNumberField", "receiptIdField"];
      CAPTURE_CONFIG_REQUEST = "__rtCostcoCaptureConfigRequest";
      CAPTURE_CONFIG_MESSAGE = "__rtCostcoCaptureConfig";
    }
  });

  // src/lib/costcoCapture.ts
  function pickAuth(url, headers, cfg) {
    if (!url.includes(cfg.apiHost)) return null;
    const auth = headers[cfg.authHeader] ?? headers["authorization"] ?? "";
    const clientId = headers[cfg.clientIdHeader] ?? "";
    if (auth.startsWith("Bearer ") && clientId) return { token: auth.slice(7), clientId, allHeaders: { ...headers } };
    return null;
  }
  function isGraphqlUrl(url, cfg) {
    return url.includes(cfg.apiHost) && url.includes(cfg.graphqlPath);
  }
  function captureOrderDetails(w, data, cfg) {
    try {
      const od = data?.data?.[cfg.orderDetailsKey];
      if (!od) return;
      const byNumber = w.__costcoOrderDetails ?? {};
      for (const o of Array.isArray(od) ? od : [od]) {
        const key = String(o?.[cfg.orderNumberField] ?? "").replace(/\D/g, "");
        if (key) byNumber[key] = o;
      }
      w.__costcoOrderDetails = byNumber;
    } catch {
    }
  }
  function captureOrderList(w, data, cfg, log) {
    try {
      const pages = data?.data?.[cfg.orderListKey];
      if (pages == null) return;
      w.__costcoListSeen = true;
      if (Array.isArray(pages)) {
        const existing = w.__costcoAllOrders ?? [];
        for (const page of pages) existing.push(page);
        w.__costcoAllOrders = existing;
        log("[CST-INT] accumulated orders, total pages:", existing.length);
      }
    } catch {
    }
  }
  function captureReceipts(w, data, cfg, log, tag) {
    const rc = data?.data?.[cfg.receiptsKey];
    if (!rc) return;
    const id = cfg.receiptIdField;
    const receipts = rc.receipts ?? [];
    const list = w.__costcoReceiptList ?? [];
    const details = w.__costcoReceiptDetails ?? {};
    if (receipts.length > 1) {
      for (const r of receipts) {
        if (r[id] && !list.find((x) => x[id] === r[id])) list.push(r);
      }
      log(`[CST-INT] ${tag}accumulated receipts, total:`, list.length);
    } else if (receipts.length === 1 && receipts[0]?.[id]) {
      const r = receipts[0];
      const bc = r[id];
      const idx = list.findIndex((x) => x[id] === bc);
      if (idx >= 0) list[idx] = r;
      else list.push(r);
      details[bc] = r;
      log(`[CST-INT] ${tag}stored receipt detail for`, bc);
    }
    w.__costcoReceiptList = list;
    w.__costcoReceiptDetails = details;
  }
  function captureGraphqlResponse(w, data, cfg, log = () => {
  }, tag = "") {
    captureOrderDetails(w, data, cfg);
    captureOrderList(w, data, cfg, log);
    captureReceipts(w, data, cfg, log, tag);
  }
  var init_costcoCapture = __esm({
    "src/lib/costcoCapture.ts"() {
      "use strict";
    }
  });

  // src/content/costco-interceptor.ts
  var require_costco_interceptor = __commonJS({
    "src/content/costco-interceptor.ts"() {
      init_scrapeConfig();
      init_costcoPage();
      init_costcoCapture();
      console.log("[CST-INT] interceptor script executing");
      var cfg = captureConfig(getScrape("costco"));
      window.addEventListener("message", (e) => {
        if (e.source !== window || e.origin !== location.origin) return;
        const raw = e.data && typeof e.data === "object" ? e.data[CAPTURE_CONFIG_MESSAGE] : void 0;
        if (raw === void 0) return;
        const next = readCaptureConfig(raw);
        if (next) cfg = next;
      });
      window.postMessage({ [CAPTURE_CONFIG_REQUEST]: true }, location.origin);
      (function() {
        window.__origFetch = window.fetch.bind(window);
        console.log("[CST-INT] __origFetch saved, interceptor installed");
        function headersToPlain(h) {
          if (!h) return {};
          if (h instanceof Headers) {
            const out2 = {};
            h.forEach((v, k) => {
              out2[k.toLowerCase()] = v;
            });
            return out2;
          }
          if (Array.isArray(h)) {
            const out2 = {};
            for (const [k, v] of h) out2[k.toLowerCase()] = v;
            return out2;
          }
          const out = {};
          for (const [k, v] of Object.entries(h)) out[k.toLowerCase()] = v;
          return out;
        }
        function tryCapture(url, headers) {
          if (!url.includes(cfg.apiHost)) return;
          console.log("[CST-INT] ecom-api \u2192", url);
          console.log("[CST-INT] all headers:", JSON.stringify(headers));
          const auth = pickAuth(url, headers, cfg);
          if (auth) {
            console.log("[CST-INT] captured ecom-api auth token");
            window.__costcoAuth = auth;
          }
        }
        const w = window;
        const log = (...a) => console.log(...a);
        const origFetch = window.__origFetch;
        window.fetch = async function(input, init) {
          const url = typeof input === "string" ? input : input instanceof Request ? input.url : String(input);
          tryCapture(url, headersToPlain(init?.headers));
          const res = await origFetch(input, init);
          if (url.includes(cfg.apiHost)) {
            console.log("[CST-INT] response \u2190", url, res.status, res.ok ? "OK" : "FAIL");
            if (res.ok && isGraphqlUrl(url, cfg)) {
              res.clone().json().then((data) => {
                captureGraphqlResponse(w, data, cfg, log, "fetch: ");
              }).catch(() => {
              });
            }
          }
          return res;
        };
        const origOpen = XMLHttpRequest.prototype.open;
        const origSetHeader = XMLHttpRequest.prototype.setRequestHeader;
        const origSend = XMLHttpRequest.prototype.send;
        XMLHttpRequest.prototype.open = function(method, url, ...rest) {
          this.__xhrUrl = url;
          this.__xhrHeaders = {};
          return origOpen.call(this, method, url, ...rest);
        };
        XMLHttpRequest.prototype.setRequestHeader = function(name, value) {
          const self = this;
          const h = self.__xhrHeaders;
          h[name.toLowerCase()] = value;
          tryCapture(self.__xhrUrl ?? "", h);
          return origSetHeader.call(this, name, value);
        };
        XMLHttpRequest.prototype.send = function(body) {
          const self = this;
          const url = self.__xhrUrl ?? "";
          if (url.includes(cfg.apiHost)) {
            this.addEventListener("load", function() {
              console.log("[CST-INT] XHR response \u2190", url, this.status, this.status < 400 ? "OK" : "FAIL");
              if (this.status < 400 && isGraphqlUrl(url, cfg)) {
                try {
                  captureGraphqlResponse(w, JSON.parse(this.responseText), cfg, log);
                } catch {
                }
              }
            });
          }
          return origSend.call(this, body);
        };
      })();
    }
  });
  require_costco_interceptor();
})();
