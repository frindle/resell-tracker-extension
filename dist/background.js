"use strict";
(() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __esm = (fn, res) => function __init() {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  };
  var __export = (target, all) => {
    for (var name2 in all)
      __defProp(target, name2, { get: all[name2], enumerable: true });
  };

  // src/lib/storage.ts
  var storage_exports = {};
  __export(storage_exports, {
    getSettings: () => getSettings,
    savePaired: () => savePaired,
    saveSettings: () => saveSettings,
    setLastSync: () => setLastSync
  });
  async function getSettings() {
    const result = await chrome.storage.sync.get(Object.keys(DEFAULTS));
    return { ...DEFAULTS, ...result };
  }
  async function saveSettings(settings2) {
    await chrome.storage.sync.set(settings2);
  }
  async function savePaired(p) {
    await saveSettings({ extensionSecret: p.secret, userId: p.userId, userName: p.userName });
  }
  async function setLastSync(platform, date) {
    const key = platform === "amazon" ? "amazonLastSync" : platform === "walmart" ? "walmartLastSync" : platform === "costco" ? "costcoLastSync" : "bigskyLastSync";
    await chrome.storage.sync.set({ [key]: date });
  }
  var DEFAULTS;
  var init_storage = __esm({
    "src/lib/storage.ts"() {
      "use strict";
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

  // src/lib/pageDiag.ts
  var MAX_ITEMS = 12;
  var MAX_IMAGES = 10;
  var MAX_TOKENS = 16;
  var MAX_READ = 2e3;
  var UI_WORDS = new Set(`
a about account add address all amazon an and are as at back bag buy by cancel cancelled captcha card cards cart carrier
change check checkout click close code complete confirm contact continue copy costco create deliver delivered delivery
details done download drop dropoff edit email enter error estimated exception expected fedex for from gift go help here
history home how if image in info is it item items label labels left link load loading log login manage my need new
next no not of off on open or order orders out package page password pay payment pending pickup please print privacy
problem qr question questions receipt redeem refund remove replace request required resend reset retry return returns
review rma save search secure see select send service shipment shipped shipping sign signin signout sorry status step
submit support terms thank thanks the this to today track tracker tracking try unable update ups usps use verify view
visit wait we welcome what when where which with yes you your
`.split(/\s+/).filter(Boolean));
  var PATH_WORDS = new Set(`
account accounts api asin bag buy cart checkout css details dp gp history label labels order orders progress receipt
returns return rma shipment track tracking your yourorders ship status help ref handler widgets images captcha ap signin
product products print pdf qr media store stores package packages delivery deliveries gift egift redeem css js
`.split(/\s+/).filter(Boolean));
  var KEEP_HOST_RE = /(?:^|\.)(?:amazon\.(?:com|ca|co\.uk|de|fr|it|es|co\.jp|in|com\.au|com\.mx)|amazonaws\.com|media-amazon\.com|ssl-images-amazon\.com|cloudfront\.net|fedex\.com|ups\.com|usps\.com)$/;
  var FILE_EXT = /* @__PURE__ */ new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "pdf", "html", "js", "css"]);
  function shapeText(text, maxTokens = MAX_TOKENS) {
    const out = [];
    for (const raw of String(text ?? "").slice(0, MAX_READ).split(/\s+/)) {
      const bare2 = raw.replace(/^[^\p{L}\p{N}$]+|[^\p{L}\p{N}]+$/gu, "");
      if (!bare2) continue;
      let k;
      if (/^[\p{N}$.,:/#-]+$/u.test(bare2) && /\d/.test(bare2)) k = bare2.replace(/\d/g, "0");
      else if (/\d/.test(bare2) || bare2.includes("@") || /^https?:/i.test(bare2)) k = "<w>";
      else k = UI_WORDS.has(bare2.toLowerCase()) ? bare2.toLowerCase() : "<w>";
      if (k === "<w>" && out[out.length - 1] === "<w>") out[out.length - 1] = "<w>+";
      else if (k === "<w>" && out[out.length - 1] === "<w>+") continue;
      else out.push(k);
      if (out.length >= maxTokens) break;
    }
    return out.join(" ");
  }
  function shapeHost(host) {
    const h = String(host ?? "").toLowerCase();
    return /^[a-z0-9.-]{3,100}$/.test(h) && KEEP_HOST_RE.test(h) ? h : "<host>";
  }
  function shapePath(pathname) {
    const p = String(pathname ?? "").split(/[?#]/)[0];
    const segs = p.split("/").filter(Boolean).slice(0, 8).map((seg) => {
      const m = /^([a-z][a-z-]{0,23})(?:\.([a-z]{2,4}))?$/.exec(seg.toLowerCase());
      if (!m) return "<id>";
      if (!m[1].split("-").every((w) => PATH_WORDS.has(w) || UI_WORDS.has(w))) return "<id>";
      return m[2] && FILE_EXT.has(m[2]) ? `${m[1]}.${m[2]}` : m[2] ? `${m[1]}.<w>` : m[1];
    });
    return "/" + segs.join("/");
  }
  function parts(url) {
    try {
      const u = new URL(String(url ?? ""));
      return { host: u.hostname, path: u.pathname };
    } catch {
      return { host: "", path: String(url ?? "").startsWith("/") ? String(url) : "" };
    }
  }
  var list = (v) => (Array.isArray(v) ? v : []).slice(0, MAX_ITEMS * 2).map((x) => shapeText(x)).filter(Boolean).slice(0, MAX_ITEMS);
  function buildDiag(raw) {
    const r = raw ?? {};
    const images = (Array.isArray(r.images) ? r.images : []).slice(0, MAX_IMAGES).map((im) => {
      const { host, path } = parts(im?.src);
      return { alt: shapeText(im?.alt, 12), host: shapeHost(host), path: shapePath(path) };
    });
    return {
      path: shapePath(parts(r.url).path),
      title: shapeText(r.title),
      headings: list(r.headings),
      buttons: list(r.buttons),
      links: list(r.links),
      labels: list(r.labels),
      images
    };
  }
  function readRawPage(doc = document) {
    const texts = (sel, max) => {
      const out = [];
      const nodes = doc.querySelectorAll(sel);
      for (let i = 0; i < nodes.length && out.length < max; i++) {
        const n = nodes[i];
        const t = (n.getAttribute("aria-label") || n.textContent || "").replace(/\s+/g, " ").trim().slice(0, 200);
        if (t) out.push(t);
      }
      return out;
    };
    const images = [];
    const imgs = doc.querySelectorAll("img");
    for (let i = 0; i < imgs.length && images.length < 10; i++) {
      const im = imgs[i];
      const src = im.getAttribute("src") || "";
      if (src && !src.startsWith("data:")) images.push({ alt: (im.getAttribute("alt") || "").slice(0, 200), src: src.slice(0, 500) });
    }
    return {
      url: String(doc.location?.href ?? ""),
      title: String(doc.title ?? "").slice(0, 200),
      headings: texts("h1,h2,h3", 12),
      buttons: texts('button,[role="button"],input[type="submit"],input[type="button"]', 12),
      links: texts("a[href]", 12),
      labels: texts("label", 12),
      images
    };
  }

  // src/background/diagCapture.ts
  var last = null;
  var CAPTURE_MS = 3e3;
  async function captureDiag(tabId) {
    if (tabId == null) return;
    try {
      let timer;
      const res = await Promise.race([
        chrome.scripting.executeScript({ target: { tabId }, func: readRawPage, injectImmediately: true }),
        new Promise((done) => {
          timer = setTimeout(() => done(null), CAPTURE_MS);
        })
      ]).finally(() => clearTimeout(timer));
      const raw = res?.[0]?.result;
      if (raw) last = buildDiag(raw);
    } catch {
    }
  }
  function clearDiag() {
    last = null;
  }
  function takeDiag() {
    const d = last;
    last = null;
    return d;
  }
  function withDiag(result) {
    const diag = takeDiag();
    if (!diag) return result;
    if (typeof result === "string") return { error: result, diag };
    if (result && typeof result === "object" && !Array.isArray(result)) return { ...result, diag };
    return result;
  }

  // src/lib/tracker-script.ts
  var TRACKER_SCRIPT_ID = "tracker-status";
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
  async function ensureTrackerScriptRegistered(trackerUrl) {
    const pattern = hostPatternFor(trackerUrl);
    if (!pattern) return;
    const has = await chrome.permissions.contains({ origins: [pattern] }).catch(() => false);
    if (!has) return;
    await registerTrackerScript(pattern);
  }

  // src/background/amazonCapture.ts
  init_storage();

  // src/lib/scrapeConfig.default.json
  var scrapeConfig_default_default = {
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

  // src/lib/scrapeConfig.ts
  var SCRAPE_CATEGORIES = ["selectors", "labels", "patterns", "urls", "timeoutsMs"];
  var NAME_RE = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
  var SITE_RE = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
  var MAX_STRING = 2e4;
  var MAX_MS = 864e5;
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
  var bundledCheck = validateScrapeConfig(scrapeConfig_default_default);
  var BUNDLED_SCRAPE_CONFIG = bundledCheck.ok ? bundledCheck.config : scrapeConfig_default_default;
  var active = BUNDLED_SCRAPE_CONFIG;
  var activeSource = "bundled";
  var activeEtag = null;
  var resolved = /* @__PURE__ */ new Map();
  var initPromise = null;
  function adopt(config, source, etag) {
    active = config;
    activeSource = source;
    activeEtag = etag;
    resolved = /* @__PURE__ */ new Map();
  }
  var SCRAPE_STORAGE_KEY = "scrapeConfig";
  var SCRAPE_STATUS_KEY = "scrapeConfigStatus";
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
  function initScrapeConfig(store4) {
    if (!initPromise) {
      const s = store4 ?? chromeStore();
      initPromise = (async () => {
        try {
          adoptStored(readStored(await s.get()));
        } catch {
        }
        if (!store4 && typeof chrome !== "undefined" && chrome.storage?.onChanged) {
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
  async function loadScrapeConfig(tracker, deps2 = {}) {
    const store4 = deps2.store ?? chromeStore();
    await initScrapeConfig(deps2.store);
    const now = deps2.now ?? Date.now;
    let updated = false;
    let note;
    let confirmed = false;
    if (tracker) {
      try {
        const headers = { ...tracker.headers };
        if (activeEtag) headers["If-None-Match"] = activeEtag;
        const res = await (deps2.fetch ?? fetch)(`${tracker.base.replace(/\/$/, "")}/api/extension/scrape-config`, { headers, cache: "no-store" });
        if (res.status === 304 && activeEtag) {
          confirmed = true;
        } else if (!res.ok) {
          note = `tracker answered ${res.status}`;
        } else {
          let body = null;
          try {
            body = JSON.parse(await res.text());
          } catch {
          }
          const v = validateScrapeConfig(body);
          if (!v.ok) note = `ignored invalid config: ${v.error}`;
          else if (v.config.version < active.version) note = `ignored older config v${v.config.version} (in effect: v${active.version})`;
          else {
            const etag = res.headers.get("ETag");
            adopt(v.config, "remote", etag);
            confirmed = true;
            updated = true;
            await store4.put({ config: v.config, etag, fetchedAt: now() });
          }
        }
      } catch (e) {
        note = `fetch failed: ${String(e).slice(0, 120)}`;
      }
    }
    if (confirmed) activeSource = "remote";
    try {
      await store4.putStatus({ version: active.version, source: activeSource, ts: now() });
    } catch {
    }
    return { source: activeSource, version: active.version, updated, ...note ? { note } : {} };
  }
  function scrapeConfigIsStale(advertised) {
    const n = Number(advertised);
    return Number.isInteger(n) && n > active.version;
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

  // src/lib/amazonCapture.ts
  var DEDUPE_WINDOW_MS = 10 * 60 * 1e3;
  var QUEUE_MAX_ENTRIES = 20;
  var QUEUE_MAX_BYTES = 6e6;
  function classifyAmazonUrl(rawUrl) {
    let u;
    try {
      u = new URL(rawUrl);
    } catch {
      return null;
    }
    const S3 = getScrape("amazon");
    if (u.protocol !== "https:" || u.hostname !== S3.urls.host) return null;
    const p = u.pathname.replace(S3.regex("refSuffix"), "").replace(/\/+$/, "");
    if (S3.regex("ordersPath").test(p)) return "orders";
    if (S3.regex("detailPath").test(p)) return "detail";
    if (S3.regex("trackingPath").test(p)) return "tracking";
    return null;
  }
  function isDuplicate(seen, hash, now, windowMs = DEDUPE_WINDOW_MS) {
    const t = seen[hash];
    return typeof t === "number" && now - t < windowMs;
  }
  function markSeen(seen, hash, now, windowMs = DEDUPE_WINDOW_MS) {
    const out = {};
    for (const [h, t] of Object.entries(seen)) if (now - t < windowMs) out[h] = t;
    out[hash] = now;
    return out;
  }
  function enqueue(queue, item, maxEntries = QUEUE_MAX_ENTRIES, maxBytes = QUEUE_MAX_BYTES) {
    const q = queue.filter((i) => i.hash !== item.hash);
    q.push(item);
    while (q.length > maxEntries) q.shift();
    let total = q.reduce((n, i) => n + i.html.length, 0);
    while (q.length > 1 && total > maxBytes) {
      total -= q[0].html.length;
      q.shift();
    }
    return q;
  }
  function unwrapPageResponse(body) {
    const b = body ?? {};
    return b.result && typeof b.result === "object" ? b.result : {};
  }
  function summarizeResult(r) {
    if (r.blocked) return "ignored (sign-in or block page)";
    if (r.parseFailed) return "could not parse page";
    const parts2 = [];
    const verb = r.mode === "compare" ? ["would create", "would update"] : ["new", "updated"];
    if (r.created) parts2.push(`${r.created} ${verb[0]}`);
    if (r.updated) parts2.push(`${r.updated} ${verb[1]}`);
    if (r.unchanged) parts2.push(`${r.unchanged} unchanged`);
    if (r.discrepancies) parts2.push(`${r.discrepancies} needs review`);
    const text = parts2.length ? parts2.join(", ") : "nothing found";
    return r.mode === "compare" ? `${text} (compare only)` : text;
  }

  // src/lib/visitCommand.ts
  var AMAZON_ORDER = /^\d{3}-\d{7}-\d{7}$/;
  var MAX_COMMAND_VISITS = 5;
  var MAX_PLAN_VISITS = 10;
  function cleanVisits(raw, max) {
    if (!Array.isArray(raw)) return [];
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    for (const r of raw) {
      const v = r ?? {};
      const orderNumber = String(v.orderNumber ?? "").trim();
      if (!AMAZON_ORDER.test(orderNumber) || seen.has(orderNumber)) continue;
      seen.add(orderNumber);
      const stages = (Array.isArray(v.stages) ? v.stages : []).filter((s) => s === "detail" || s === "track");
      const url = typeof v.url === "string" && classifyAmazonUrl(v.url) === "detail" ? v.url : null;
      out.push({ orderNumber, url, stages: [...new Set(stages)] });
      if (out.length >= max) break;
    }
    return out;
  }
  function visitCommandPlan(payloadJson, settingsUserId, runActive) {
    if (runActive) return { action: "wait" };
    let p = null;
    try {
      p = payloadJson ? JSON.parse(payloadJson) : null;
    } catch {
      p = null;
    }
    if (!p || !Array.isArray(p.visits)) return { action: "fail", error: "bad payload" };
    if (p.userId != null && String(p.userId) !== String(settingsUserId ?? "")) {
      return { action: "fail", error: `orders belong to user ${String(p.userId)}, this extension is user ${String(settingsUserId ?? "unset")}` };
    }
    const visits = cleanVisits(p.visits, MAX_COMMAND_VISITS);
    if (!visits.length) return { action: "fail", error: "no Amazon order numbers" };
    return { action: "run", visits };
  }
  function parseVisitPlan(body) {
    const b = body;
    if (!b || b.ok !== true || !Array.isArray(b.visits)) return null;
    return { visits: cleanVisits(b.visits, MAX_PLAN_VISITS), listDue: b.listDue !== false };
  }

  // src/background/amazonCapture.ts
  var K_QUEUE = "amazonCaptureQueue";
  var K_SEEN = "amazonCaptureSeen";
  var K_STATS = "amazonCaptureStats";
  function today() {
    const d = /* @__PURE__ */ new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function upgradeUrl(trackerUrl) {
    const stripped = trackerUrl.replace(/\/$/, "");
    if (/^http:\/\/(localhost|\d)/i.test(stripped)) return stripped;
    return stripped.replace(/^http:\/\//i, "https://");
  }
  async function getStats() {
    const r = await chrome.storage.local.get(K_STATS);
    const s = r[K_STATS];
    if (!s || s.day !== today()) return { day: today(), sentToday: 0, lastAt: s?.lastAt ?? 0, lastOk: s?.lastOk ?? true, lastText: s?.lastText ?? "" };
    return s;
  }
  async function setStats(s) {
    await chrome.storage.local.set({ [K_STATS]: s });
    try {
      const queued = (await chrome.storage.local.get(K_QUEUE))[K_QUEUE]?.length ?? 0;
      const text = queued > 0 ? `!${queued}` : s.sentToday > 0 ? String(s.sentToday) : "";
      await chrome.action.setBadgeText({ text });
      await chrome.action.setBadgeBackgroundColor({ color: queued > 0 ? "#d97706" : "#16a34a" });
    } catch {
    }
  }
  async function postPage(item) {
    const { trackerUrl, apiKey, extensionSecret, userId } = await getSettings();
    if (!trackerUrl) throw new Error("tracker URL not set");
    const res = await fetch(`${upgradeUrl(trackerUrl)}/api/extension/amazon-page`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...apiKey ? { "X-API-Key": apiKey } : {},
        ...extensionSecret ? { "X-Extension-Secret": extensionSecret } : {},
        ...userId ? { "X-Extension-User-Id": userId } : {}
      },
      body: JSON.stringify({ url: item.url, kind: item.kind, html: item.html, hash: item.hash, capturedAt: item.capturedAt, ...item.trackRun ? { trackRun: true } : {} })
    });
    if (!res.ok) {
      const err = new Error(`tracker responded ${res.status}`);
      err.permanent = res.status >= 400 && res.status < 500 && ![401, 403, 408, 429].includes(res.status);
      throw err;
    }
    return unwrapPageResponse(await res.json().catch(() => null));
  }
  async function fetchVisitPlan() {
    try {
      const { trackerUrl, apiKey, extensionSecret, userId } = await getSettings();
      if (!trackerUrl) return null;
      const res = await fetch(`${upgradeUrl(trackerUrl)}/api/extension/amazon-visits`, {
        method: "POST",
        headers: {
          ...apiKey ? { "X-API-Key": apiKey } : {},
          ...extensionSecret ? { "X-Extension-Secret": extensionSecret } : {},
          ...userId ? { "X-Extension-User-Id": userId } : {}
        }
      });
      if (!res.ok) return null;
      return parseVisitPlan(await res.json().catch(() => null));
    } catch {
      return null;
    }
  }
  async function recordResult(r) {
    const s = await getStats();
    s.sentToday += 1;
    s.lastAt = Date.now();
    s.lastOk = true;
    s.lastText = summarizeResult(r);
    await setStats(s);
  }
  async function recordFailure(msg) {
    const s = await getStats();
    s.lastAt = Date.now();
    s.lastOk = false;
    s.lastText = `send failed: ${msg}; queued for retry`;
    await setStats(s);
  }
  async function handleCapture(msg, force = false, trackRun = false) {
    const kind = classifyAmazonUrl(msg.url);
    if (!kind || typeof msg.html !== "string" || !msg.hash) return { ok: false, reason: "rejected" };
    const now = Date.now();
    const seen = (await chrome.storage.local.get(K_SEEN))[K_SEEN] ?? {};
    if (!force && isDuplicate(seen, msg.hash, now)) return { ok: true, duplicate: true };
    await chrome.storage.local.set({ [K_SEEN]: markSeen(seen, msg.hash, now) });
    const item = { url: msg.url, kind, html: msg.html, hash: msg.hash, capturedAt: now, attempts: 0, ...trackRun ? { trackRun: true } : {} };
    try {
      const result = await postPage(item);
      await recordResult(result);
      return { ok: true, result };
    } catch (e) {
      const permanent = e.permanent === true;
      if (!permanent) {
        const q = (await chrome.storage.local.get(K_QUEUE))[K_QUEUE] ?? [];
        await chrome.storage.local.set({ [K_QUEUE]: enqueue(q, item) });
      }
      await recordFailure(String(e.message || e));
      return { ok: false, queued: !permanent };
    }
  }
  async function flushQueue() {
    const q = (await chrome.storage.local.get(K_QUEUE))[K_QUEUE] ?? [];
    if (!q.length) return;
    const remaining = [];
    for (let i = 0; i < q.length; i++) {
      const item = q[i];
      try {
        const result = await postPage(item);
        await recordResult(result);
      } catch (e) {
        const permanent = e.permanent === true;
        item.attempts += 1;
        if (!permanent && item.attempts < 20) remaining.push(item);
        if (!permanent) {
          remaining.push(...q.slice(i + 1));
          break;
        }
      }
    }
    await chrome.storage.local.set({ [K_QUEUE]: remaining });
    await setStats(await getStats());
  }
  async function getCaptureStatus() {
    const q = (await chrome.storage.local.get(K_QUEUE))[K_QUEUE] ?? [];
    return { ...await getStats(), queued: q.length };
  }
  async function saveRun(text, status) {
    await chrome.storage.local.set({ amazonLastRun: { at: Date.now(), text, status } });
  }
  async function getLastRun() {
    return (await chrome.storage.local.get("amazonLastRun")).amazonLastRun ?? null;
  }
  async function reportRun(summary) {
    try {
      const { trackerUrl, apiKey, extensionSecret, userId } = await getSettings();
      if (!trackerUrl) return;
      await fetch(`${upgradeUrl(trackerUrl)}/api/extension/amazon-run`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...apiKey ? { "X-API-Key": apiKey } : {},
          ...extensionSecret ? { "X-Extension-Secret": extensionSecret } : {},
          ...userId ? { "X-Extension-User-Id": userId } : {}
        },
        body: JSON.stringify(summary)
      });
    } catch {
    }
  }

  // src/lib/syncRun.ts
  var AMAZON_HOST = "www.amazon.com";
  var startUrl = () => getScrape("amazon").url("ordersStart", AMAZON_HOST);
  var DEFAULT_MAX_PAGES = 40;
  var DEFAULT_PACE_MS = 4e3;
  function paceDelay(baseMs, rnd = Math.random) {
    if (rnd() < 1 / 6) return Math.round(baseMs * (3 + 2 * rnd()));
    return Math.round(baseMs * (0.75 + 1.5 * rnd()));
  }
  function shuffled(items, rnd = Math.random) {
    const a = items.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  var CLICK_MAX_ORDERS = 10;
  var MAX_TRACK_PAGES_PER_ORDER = 3;
  var digitsOf = (s) => String(s ?? "").replace(/\D/g, "") || String(s ?? "");
  var detailUrlFor = (orderNumber) => getScrape("amazon").url("orderDetail", AMAZON_HOST, { orderNumber: encodeURIComponent(orderNumber) });
  function visitUrlFor(v) {
    return v.url && classifyAmazonUrl(v.url) === "detail" ? v.url : detailUrlFor(v.orderNumber);
  }
  function formatRunSummary(s) {
    if (s.status === "blocked") return `blocked after ${s.pages} page(s); tab left open for you`;
    if (s.status === "done" && s.pages === 0) return "nothing needed a visit";
    const compare = s.mode === "compare";
    let base = `${s.pages} page(s): ${s.created} ${compare ? "would create" : "new"}, ${s.updated} ${compare ? "would update" : "updated"}, ${s.unchanged} unchanged, ${s.discrepancies} needs review`;
    if (s.ignored) base += ` (${s.ignored} page ignored as sign-in/block)`;
    if (s.unparsed) base += ` (${s.unparsed} page could not be parsed)`;
    if (s.unread) base += ` (${s.unread} page(s) not read)`;
    if (compare) base += " (compare only)";
    return s.status === "capped" ? `${base} (page cap reached)` : s.status === "error" ? `${base} (${s.message})` : base;
  }
  function createSyncRunner(deps2) {
    let running4 = false;
    async function run(opts = {}) {
      if (running4) return { started: false, reason: "a sync is already running" };
      running4 = true;
      const maxPages = opts.maxPages ?? DEFAULT_MAX_PAGES;
      const paceMs = opts.paceMs ?? DEFAULT_PACE_MS;
      const sum = { status: "done", pages: 0, created: 0, updated: 0, unchanged: 0, discrepancies: 0, message: "" };
      let tabId = null;
      let consecutiveTimeouts = 0;
      let unread = 0;
      let lastNote = "";
      const needs = /* @__PURE__ */ new Map();
      const visit = async (url) => {
        if (!classifyAmazonUrl(url)) return { kind: "error", message: "skipped non-order url" };
        if (sum.pages >= maxPages) {
          sum.status = "capped";
          return null;
        }
        if (tabId === null) {
          tabId = await deps2.openTab(url);
        } else {
          await deps2.sleep(paceDelay(paceMs));
          await deps2.navigate(tabId, url);
        }
        sum.pages += 1;
        const out = await deps2.waitForOutcome(tabId);
        if (out.kind === "blocked") {
          sum.status = "blocked";
          sum.blockedUrl = void 0;
          sum.message = "sign-in, CAPTCHA or block page";
          return null;
        }
        if (out.kind === "timeout" || out.kind === "error") {
          unread += 1;
          sum.unread = unread;
          lastNote = out.kind === "timeout" ? out.note ?? "the page did not answer in time" : out.message;
        }
        if (out.kind === "timeout") {
          consecutiveTimeouts += 1;
          if (consecutiveTimeouts >= 3) {
            sum.status = "error";
            sum.message = `pages could not be read: ${lastNote}`;
            return null;
          }
        } else {
          consecutiveTimeouts = 0;
        }
        if (out.kind === "result") {
          sum.created += out.result.created ?? 0;
          sum.updated += out.result.updated ?? 0;
          sum.unchanged += out.result.unchanged ?? 0;
          sum.discrepancies += out.result.discrepancies ?? 0;
          if (out.result.blocked) sum.ignored = (sum.ignored ?? 0) + 1;
          if (out.result.parseFailed) sum.unparsed = (sum.unparsed ?? 0) + 1;
          if (out.result.mode) sum.mode = out.result.mode;
        }
        return out;
      };
      try {
        if (opts.orders) {
          outer: for (const o of opts.orders) {
            const out = await visit(detailUrlFor(o));
            if (!out) break;
            const trackUrls = out.kind === "result" ? (out.result.detail?.trackUrls ?? []).slice(0, MAX_TRACK_PAGES_PER_ORDER) : [];
            for (const u of trackUrls) {
              if (!await visit(u)) break outer;
            }
          }
          return sum;
        }
        if (opts.visits) {
          const seen = /* @__PURE__ */ new Set();
          outer: for (const v of opts.visits) {
            const key = digitsOf(v.orderNumber);
            if (seen.has(key)) continue;
            seen.add(key);
            const out = await visit(visitUrlFor(v));
            if (!out) break;
            if (!v.stages.includes("track")) continue;
            const trackUrls = out.kind === "result" ? (out.result.detail?.trackUrls ?? []).slice(0, MAX_TRACK_PAGES_PER_ORDER) : [];
            for (const u of trackUrls) if (!await visit(u)) break outer;
          }
          return sum;
        }
        const plan = deps2.fetchVisits ? await deps2.fetchVisits().catch(() => null) : null;
        const targets = /* @__PURE__ */ new Map();
        for (const v of plan?.visits ?? []) targets.set(digitsOf(v.orderNumber), v);
        if (!plan || plan.listDue) {
          let listUrl = opts.startUrl ?? (startUrl() || null);
          const seenLists = /* @__PURE__ */ new Set();
          while (listUrl && !seenLists.has(listUrl)) {
            seenLists.add(listUrl);
            const out = await visit(listUrl);
            if (!out) break;
            const list2 = out.kind === "result" ? out.result.list : void 0;
            for (const n of list2?.needs ?? []) {
              const key = digitsOf(n.orderNumber);
              if (!needs.has(n.orderNumber)) needs.set(n.orderNumber, n);
              if (n.detailUrl && classifyAmazonUrl(n.detailUrl) !== "detail") continue;
              if (!targets.has(key)) targets.set(key, { orderNumber: n.orderNumber, url: n.detailUrl, stages: [] });
            }
            if (!list2 || list2.reachedWindow || list2.allComplete || !list2.nextUrl) break;
            if (plan && list2.anyKnown) break;
            listUrl = list2.nextUrl;
          }
        }
        if (sum.status === "done") {
          outer: for (const v of shuffled([...targets.values()]).slice(0, CLICK_MAX_ORDERS)) {
            const out = await visit(visitUrlFor(v));
            if (!out) break;
            const fromList = needs.get(v.orderNumber);
            const trackUrls = v.stages.includes("track") ? out.kind === "result" ? (out.result.detail?.trackUrls ?? []).slice(0, MAX_TRACK_PAGES_PER_ORDER) : [] : fromList?.trackUrls?.slice(0, 1) ?? [];
            for (const u of trackUrls) if (!await visit(u)) break outer;
          }
        }
      } catch (e) {
        sum.status = "error";
        sum.message = String(e.message || e);
      } finally {
        if (sum.status === "done" && sum.pages > 0 && unread >= sum.pages) {
          sum.status = "error";
          sum.message = `no page could be read: ${lastNote}`;
        }
        if (tabId !== null && sum.status !== "blocked") {
          try {
            await deps2.closeTab(tabId);
          } catch {
          }
        }
        running4 = false;
      }
      return sum;
    }
    return { run, isRunning: () => running4 };
  }

  // src/lib/capturePoke.ts
  var POKE_FIRST_MS = 3e3;
  var POKE_EVERY_MS = 2e3;
  var POKE_FORCE_MS = 12e3;
  var POKE_FORCE_ANY_MS = 22e3;
  var UNRECOGNISED_REPLIES = 2;
  var STATES = /* @__PURE__ */ new Set(["sent", "blocked", "too_large", "unrecognised", "busy"]);
  function parsePokeReply(raw) {
    const r = raw;
    if (!r || typeof r !== "object" || typeof r.state !== "string" || !STATES.has(r.state)) return null;
    if (typeof r.pageId !== "string" || !r.pageId) return null;
    return { state: r.state, pageId: r.pageId, ...typeof r.path === "string" ? { path: r.path.slice(0, 80) } : {} };
  }
  function createPokeJudge(stalePageId = null) {
    let pageId = null;
    let unrecognised = 0;
    let note = "the page never answered";
    return {
      /** One answer (anything else when the page did not answer). An outcome ends the wait. */
      reply(raw) {
        const r = parsePokeReply(raw);
        if (!r) return null;
        if (stalePageId && r.pageId === stalePageId) {
          note = "the tab stayed on the previous page";
          return null;
        }
        if (r.pageId !== pageId) {
          pageId = r.pageId;
          unrecognised = 0;
        }
        if (r.state === "unrecognised") {
          unrecognised += 1;
          note = `not an order page: ${r.path ?? "unknown"}`;
          return unrecognised >= UNRECOGNISED_REPLIES ? { kind: "error", message: note } : null;
        }
        unrecognised = 0;
        note = r.state === "busy" ? "the page was still loading" : r.state === "sent" ? "the page was sent but the tracker did not answer in time" : r.state === "blocked" ? "sign-in or block page" : "page too large";
        return null;
      },
      /** The page that answered last, to pass as the next page's stalePageId. */
      pageId: () => pageId,
      /** Why the page was not read, for the run summary. */
      note: () => note
    };
  }
  var shouldForce = (elapsedMs) => elapsedMs >= POKE_FORCE_MS;
  var shouldForceAny = (elapsedMs) => elapsedMs >= POKE_FORCE_ANY_MS;
  function isStaleOutcome(pageId, stalePageId) {
    return typeof pageId === "string" && !!pageId && pageId === stalePageId;
  }

  // src/lib/egiftCommand.ts
  var EGIFT_HOSTS = ["www.memberedelivery.com"];
  var MAX_CARDS = 50;
  var BOT_HOLD_MS = 10 * 6e4;
  function botHold(waitMs2, now, holdMs = BOT_HOLD_MS) {
    let deadline = now + waitMs2;
    let since = null;
    let passed = false;
    return {
      get deadline() {
        return deadline;
      },
      get held() {
        return since != null;
      },
      /** One page read: `bot` is whether it shows a bot check. True only the first time one shows. */
      seen(bot, t) {
        if (bot) {
          const first = since == null;
          if (first) since = t;
          deadline = Math.max(deadline, since + holdMs);
          return first;
        }
        if (since != null && !passed) {
          passed = true;
          deadline = t + waitMs2;
        }
        return false;
      }
    };
  }
  function egiftErrorCode(step3, err) {
    const m = err instanceof Error ? err.message : typeof err === "string" ? err : "";
    const kind = /chrome-error:|error page/i.test(m) ? "error-page" : /cannot access|permission/i.test(m) ? "permission" : /no tab with id|tab was closed|tabs cannot be edited/i.test(m) ? "tab-gone" : /frame with id|frame was removed|navigat/i.test(m) ? "navigated" : /failed to fetch|networkerror|load failed/i.test(m) ? "network" : null;
    return kind ? `error-${step3}-${kind}` : `error-${step3}`;
  }
  function parseEgiftPayload(raw, userId) {
    let p;
    try {
      p = JSON.parse(raw ?? "null");
    } catch {
      return { error: "bad payload" };
    }
    if (!p || typeof p !== "object") return { error: "bad payload" };
    if (userId && p.userId != null && String(p.userId) !== String(userId)) return { error: "command is for another user" };
    const orderId = Number(p.orderId);
    if (typeof p.orderId === "boolean" || p.orderId === null || !Number.isInteger(orderId) || orderId <= 0) return { error: "bad payload" };
    if (p.runner != null && p.runner !== "plan" && p.runner !== "builtin") return { error: "bad payload" };
    if (p.dryRun != null && typeof p.dryRun !== "boolean") return { error: "bad payload" };
    const plan = p.runner === "plan";
    if (p.dryRun === true && !plan) return { error: "dryRun needs the plan runner" };
    return { orderId, ...plan ? { runner: "plan" } : {}, ...plan && p.dryRun === true ? { dryRun: true } : {} };
  }
  function isAllowedEgiftLink(raw, hosts = EGIFT_HOSTS) {
    if (typeof raw !== "string") return false;
    let u;
    try {
      u = new URL(raw);
    } catch {
      return false;
    }
    return u.protocol === "https:" && hosts.includes(u.hostname.toLowerCase()) && !u.username && !u.password && !!u.searchParams.get("login");
  }
  function parseEgiftInfo(body) {
    const b = body;
    if (!b || typeof b.link !== "string" || typeof b.email !== "string") return null;
    const email = b.email.trim();
    return b.link && email ? { link: b.link, email } : null;
  }
  var DEFAULT_PATTERNS = {
    code: /\bCode:\s*([A-Za-z0-9-]{4,64})/,
    pin: /\bPIN:\s*([A-Za-z0-9]{2,32})/i,
    sequence: /\b(\d{1,3})\s+of\s+(\d{1,3})\b/i,
    amount: /\$\s?(\d{1,3}(?:,\d{3})*(?:\.\d{2})?|\d+(?:\.\d{2})?)/,
    codeValue: /^[A-Za-z0-9][A-Za-z0-9 -]{2,62}[A-Za-z0-9]$/,
    pinValue: /^[A-Za-z0-9]{2,32}$/
  };
  function amountOf(text, re) {
    const amt = re.exec(text)?.[1];
    const value = amt ? Number(amt.replace(/,/g, "")) : NaN;
    return Number.isFinite(value) && value > 0 && value <= 1e4 ? value : null;
  }
  function readCard(page, pats = {}) {
    const p = { ...DEFAULT_PATTERNS, ...pats };
    const text = page.text ?? "";
    const cell = (v, ok) => {
      const t = (v ?? "").trim().replace(/\s+/g, " ");
      return t && ok.test(t) ? t : null;
    };
    const code3 = cell(page.code, p.codeValue) ?? p.code.exec(text)?.[1] ?? null;
    if (!code3) return null;
    const pin = cell(page.pin, p.pinValue) ?? p.pin.exec(text)?.[1] ?? null;
    const seq = p.sequence.exec(page.counter ?? "") ?? p.sequence.exec(text);
    return {
      index: seq ? Number(seq[1]) : 1,
      total: seq ? Number(seq[2]) : 1,
      code: code3,
      pin,
      value: amountOf(text, p.amount)
    };
  }
  var TITLE_EDGE = /^[\s\-–—:|,.]+|[\s\-–—:|,.]+$/g;
  var TITLE_SUFFIX = /(?:^|\s)(?:e-?gifts?|gifts?|cards?|digital|codes?)$/i;
  var TITLE_PREFIX = /^(?:e-?gifts?|digital)(?:\s+(?:gift\s+)?cards?)?\b/i;
  function titleMerchant(part) {
    let s = part.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").replace(TITLE_EDGE, "");
    for (let i = 0; i < 4 && TITLE_SUFFIX.test(s); i++) s = s.replace(TITLE_SUFFIX, "").replace(TITLE_EDGE, "");
    s = s.replace(TITLE_PREFIX, "").replace(TITLE_EDGE, "");
    return /[A-Za-z]/.test(s) ? s.slice(0, 80) : "";
  }
  function parseCardTitle(title, amount = DEFAULT_PATTERNS.amount) {
    const t = (title ?? "").replace(/\s+/g, " ").trim();
    const re = new RegExp(amount.source, amount.flags.replace("g", ""));
    const m = re.exec(t);
    if (!m) return null;
    const value = amountOf(m[0], re);
    if (value == null) return null;
    const merchant = titleMerchant(t.slice(0, m.index)) || titleMerchant(t.slice(m.index + m[0].length));
    return merchant ? { merchant, value } : null;
  }
  function titleFor(titles, index, total, amount) {
    const parsed = titles.map((t) => parseCardTitle(t, amount));
    if (parsed.length === total) return parsed[index - 1] ?? null;
    const first = parsed[0];
    if (!first) return null;
    return parsed.every((p) => p && p.merchant.toLowerCase() === first.merchant.toLowerCase() && p.value === first.value) ? first : null;
  }
  function egiftPostBody(orderId, card, extra = {}) {
    const body = { orderId, cardNumber: card.code };
    if (card.pin) body.pin = card.pin;
    if (extra.title) {
      body.merchant = extra.title.merchant;
      body.value = extra.title.value;
    } else if (card.value != null) body.value = card.value;
    if (extra.image) body.image = extra.image;
    return body;
  }
  function egiftReport(cards, saved, failure, opened, counts = {}) {
    const via = { ...opened ? { opened } : {}, ...counts };
    if (!failure && cards > 0 && saved === cards) return { status: "done", result: { cards, saved, ...via } };
    return { status: "failed", result: { cards, saved, error: failure ?? "no-cards", ...via } };
  }

  // src/lib/pageHold.ts
  function createPageWait(waitMs2, now, stalePageId = null, holdMs = BOT_HOLD_MS) {
    const hold = botHold(waitMs2, now, holdMs);
    let judge = createPokeJudge(stalePageId);
    let atCheck = false;
    let reopened = false;
    let from = now;
    const blocked = (t) => {
      atCheck = true;
      from = t;
      return hold.seen(true, t) ? { do: "front" } : null;
    };
    return {
      get deadline() {
        return hold.deadline;
      },
      get held() {
        return hold.held;
      },
      /** How long the page now showing has had to load. Time spent at a check does not count, or the page after it would be read half-built. */
      age: (t) => t - from,
      pageId: () => judge.pageId(),
      blocked,
      /** One answer from the page. */
      reply(raw, t) {
        const r = parsePokeReply(raw);
        const outcome = judge.reply(raw);
        if (!r || judge.pageId() !== r.pageId) return null;
        if (r.state === "blocked") return blocked(t);
        if (r.state === "busy") return null;
        atCheck = false;
        hold.seen(false, t);
        if (!outcome) return null;
        if (!hold.held) return { do: "end", outcome };
        if (!reopened) {
          reopened = true;
          from = t;
          judge = createPokeJudge(r.pageId);
          return { do: "reopen" };
        }
        return { do: "end", outcome: { kind: "blocked" } };
      },
      /** The outcome when the tab is closed: at a check nobody got past it, so the tracker must hear blocked. */
      closed: () => atCheck ? { kind: "blocked" } : { kind: "error", message: "tab closed" },
      /** The outcome when the deadline passes. */
      timedOut: (note) => atCheck ? { kind: "blocked" } : { kind: "timeout", note: note ?? judge.note() }
    };
  }

  // src/background/pageWindow.ts
  var store = () => chrome.storage.session ?? chrome.storage.local;
  async function openPageWindow(url) {
    try {
      const win = await chrome.windows.create({ url, state: "minimized", focused: false });
      if (win?.id != null) {
        let tabId = win.tabs?.[0]?.id;
        if (tabId == null) tabId = (await chrome.tabs.query({ windowId: win.id }).catch(() => []))[0]?.id;
        return { windowId: win.id, tabId };
      }
    } catch {
    }
    const tab = await chrome.tabs.create({ url, active: false });
    return { tabId: tab?.id };
  }
  async function openVisibleTab(url) {
    try {
      const tab = await chrome.tabs.create({ url, active: true });
      return { tabId: tab?.id };
    } catch {
      const win = await chrome.windows.create({ url, focused: true });
      return { windowId: win?.id, tabId: win?.tabs?.[0]?.id };
    }
  }
  async function closePageWindow(page) {
    if (page.tabId != null) await chrome.tabs.remove(page.tabId).catch(() => {
    });
    else if (page.windowId != null) await chrome.windows?.remove(page.windowId).catch(() => {
    });
  }
  async function rememberPages(key, value) {
    try {
      await store().set({ [key]: value });
    } catch {
    }
  }
  async function forgetPages(key) {
    try {
      await store().remove(key);
    } catch {
    }
  }
  async function recalledPages(key) {
    try {
      return (await store().get(key))?.[key];
    } catch {
      return void 0;
    }
  }
  function asPage(v) {
    const r = v && typeof v === "object" ? v : {};
    return { windowId: typeof r.windowId === "number" ? r.windowId : void 0, tabId: typeof r.tabId === "number" ? r.tabId : void 0 };
  }

  // src/background/attention.ts
  var BASE = "http://127.0.0.1:5931";
  var SOURCE = "resell-tracker-extension";
  function challengeRect() {
    const sel = 'iframe[src*="hcaptcha"],iframe[src*="recaptcha"],iframe[src*="challenges.cloudflare.com"],iframe[src*="_Incapsula_Resource"],iframe[src*="captcha"],.cf-turnstile,.g-recaptcha,.h-captcha,#px-captcha';
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    return {
      x: Math.round(window.screenX + r.left),
      y: Math.round(window.screenY + (window.outerHeight - window.innerHeight) + r.top),
      w: Math.round(r.width),
      h: Math.round(r.height)
    };
  }
  function post(path, body) {
    return Promise.resolve().then(() => fetch(`${BASE}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(2e3) })).then(() => {
    }, () => {
    });
  }
  var lastNotify = Promise.resolve();
  function notifyAttention(tabId) {
    return lastNotify = send(tabId);
  }
  async function send(tabId) {
    try {
      const tab = await chrome.tabs.get(tabId);
      const host = new URL(tab.url ?? "").hostname.toLowerCase();
      if (!host) return;
      const rect = (await chrome.scripting.executeScript({ target: { tabId }, func: challengeRect }).catch(() => null))?.[0]?.result ?? null;
      await post("/attention", rect ? { source: SOURCE, host, rect } : { source: SOURCE, host });
    } catch {
    }
  }
  function clearAttention() {
    return lastNotify.then(() => post("/attention/clear", { source: SOURCE }));
  }

  // src/background/tabFront.ts
  async function bringToFront(tabId, ownWindowId) {
    const t = await chrome.tabs.update(tabId, { active: true });
    if (t?.windowId == null) return;
    let own = ownWindowId != null && ownWindowId === t.windowId;
    if (!own) own = (await chrome.windows.get(t.windowId).catch(() => null))?.state === "minimized";
    await chrome.windows.update(t.windowId, own ? { focused: true, state: "normal" } : { focused: true }).catch(() => {
    });
    void notifyAttention(tabId);
  }

  // src/background/amazonRun.ts
  var waitMs = () => getScrape("amazon").timeoutsMs.runWaitMs;
  var pending = /* @__PURE__ */ new Map();
  var early = /* @__PURE__ */ new Map();
  var runTabId = null;
  var tabClosed = null;
  var background = false;
  var fillsTracking = false;
  var runWindowId = null;
  var lastPageId = null;
  var seenPageId = null;
  var RUN_TAB_KEY = "amazonRunTab";
  var KEEPALIVE_MS = 2e4;
  var store2 = () => chrome.storage.session ?? chrome.storage.local;
  async function rememberRunTab(tabId, windowId) {
    try {
      await store2().set({ [RUN_TAB_KEY]: { tabId, windowId } });
    } catch {
    }
  }
  async function forgetRunTab() {
    try {
      await store2().remove(RUN_TAB_KEY);
    } catch {
    }
  }
  async function keepAwake(work) {
    const t = setInterval(() => {
      chrome.runtime.getPlatformInfo().catch(() => {
      });
    }, KEEPALIVE_MS);
    try {
      return await work();
    } finally {
      clearInterval(t);
      await forgetRunTab();
    }
  }
  async function closeOrphanRunTab() {
    if (runner.isRunning()) return;
    try {
      const got = await store2().get(RUN_TAB_KEY);
      const rec = got[RUN_TAB_KEY];
      if (!rec) return;
      await forgetRunTab();
      await closePageWindow(asPage(rec));
      await saveRun(rec.tabId == null ? "stopped early; tab left open for you" : "stopped early; tab closed", "error");
    } catch {
    }
  }
  function expect(tabId, url) {
    return new Promise((resolve) => {
      const wait = createPageWait(waitMs(), Date.now(), lastPageId);
      let t;
      seenPageId = null;
      let settled = false;
      let poke = null;
      const done = (o, pageId) => {
        if (settled) return;
        settled = true;
        clearTimeout(t);
        if (poke) clearTimeout(poke);
        if (pending.get(tabId) === land) pending.delete(tabId);
        if (wait.held) void clearAttention();
        lastPageId = pageId ?? wait.pageId() ?? seenPageId ?? lastPageId;
        resolve(o);
      };
      const arm = () => {
        clearTimeout(t);
        t = setTimeout(() => {
          chrome.tabs.get(tabId).then((tab) => done(wait.timedOut(tab.status === "loading" ? "the tab was still loading" : void 0))).catch(() => done(wait.timedOut()));
        }, Math.max(0, wait.deadline - Date.now()));
      };
      const act = (step3) => {
        if (settled) return;
        if (step3?.do === "end") {
          done(step3.outcome);
          return;
        }
        if (step3?.do === "front") {
          void rememberRunTab();
          void bringToFront(tabId, runWindowId ?? void 0).catch(() => {
          });
        }
        if (step3?.do === "reopen") void chrome.tabs.update(tabId, { url }).catch(() => {
        });
        arm();
      };
      const land = (o, pageId) => {
        if (o.kind === "blocked") act(wait.blocked(Date.now()));
        else done(o, pageId);
      };
      arm();
      const ask = async () => {
        poke = null;
        let answer = null;
        const elapsed = wait.age(Date.now());
        try {
          answer = await chrome.tabs.sendMessage(tabId, { type: "AMAZON_CAPTURE_NOW", force: shouldForce(elapsed), forceAny: shouldForceAny(elapsed) });
        } catch {
        }
        if (settled) return;
        act(wait.reply(answer, Date.now()));
        if (!settled) poke = setTimeout(ask, POKE_EVERY_MS);
      };
      poke = setTimeout(ask, POKE_FIRST_MS);
      pending.set(tabId, land);
      tabClosed = () => done(wait.closed());
      const e = early.get(tabId);
      if (e) {
        early.delete(tabId);
        land(e.outcome, e.pageId);
      }
    });
  }
  function isRunTab(tabId) {
    return tabId !== void 0 && tabId === runTabId;
  }
  function notePage(tabId, pageId) {
    if (isRunTab(tabId) && typeof pageId === "string" && pageId && !isStaleOutcome(pageId, lastPageId)) seenPageId = pageId;
  }
  function notifyOutcome(tabId, outcome, pageId) {
    if (!isRunTab(tabId)) return;
    if (isStaleOutcome(pageId, lastPageId)) return;
    const id = typeof pageId === "string" && pageId ? pageId : void 0;
    const p = pending.get(tabId);
    if (p) p(outcome, id);
    else early.set(tabId, { outcome, pageId: id });
  }
  var waiter = null;
  var deps = {
    async openTab(url) {
      let tab;
      if (background) {
        try {
          const win = await chrome.windows.create({ url, state: "minimized", focused: false });
          runWindowId = win?.id ?? null;
          tab = win?.tabs?.[0];
        } catch {
          tab = await chrome.tabs.create({ url, active: false });
        }
      } else {
        const page = await openVisibleTab(url);
        runWindowId = page.windowId ?? null;
        tab = page.tabId != null ? { id: page.tabId } : void 0;
      }
      if (!tab?.id) throw new Error("could not open a tab");
      runTabId = tab.id;
      lastPageId = null;
      early.delete(tab.id);
      waiter = expect(tab.id, url);
      await rememberRunTab(tab.id, runWindowId);
      return tab.id;
    },
    async navigate(tabId, url) {
      early.delete(tabId);
      waiter = expect(tabId, url);
      await chrome.tabs.update(tabId, background ? { url } : { url, active: true });
    },
    async waitForOutcome() {
      return waiter ?? { kind: "timeout" };
    },
    async closeTab(tabId) {
      await captureDiag(tabId);
      await closePageWindow({ tabId });
    },
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    fetchVisits: fetchVisitPlan
  };
  chrome.tabs.onRemoved.addListener((tabId) => {
    if (isRunTab(tabId)) tabClosed?.();
  });
  var runner = createSyncRunner(deps);
  async function startAmazonRun() {
    await saveRun("running...", "running");
    fillsTracking = true;
    let out;
    try {
      out = await keepAwake(() => runner.run());
    } finally {
      fillsTracking = false;
    }
    runTabId = null;
    if ("started" in out) return { started: false, reason: out.reason };
    const text = formatRunSummary(out);
    await saveRun(text, out.status);
    await reportRun({ ...out, text });
    return { ...out, text };
  }
  async function startTrackingRun(orders) {
    if (runner.isRunning()) return { started: false, reason: "a sync is already running" };
    background = true;
    runWindowId = null;
    try {
      const out = await keepAwake(() => runner.run({ orders, maxPages: orders.length * 4 }));
      if ("started" in out) return { started: false, reason: out.reason };
      const text = `tracking: ${formatRunSummary(out)}`;
      await saveRun(text, out.status);
      return { ...out, text };
    } finally {
      background = false;
      runWindowId = null;
      runTabId = null;
    }
  }
  async function startVisitRun(visits) {
    if (runner.isRunning()) return { started: false, reason: "a sync is already running" };
    background = true;
    fillsTracking = true;
    runWindowId = null;
    try {
      const out = await keepAwake(() => runner.run({ visits, maxPages: visits.length * 4 }));
      if ("started" in out) return { started: false, reason: out.reason };
      const text = `email visits: ${formatRunSummary(out)}`;
      await saveRun(text, out.status);
      return { ...out, text };
    } finally {
      background = false;
      fillsTracking = false;
      runWindowId = null;
      runTabId = null;
    }
  }
  function isTrackRunTab(tabId) {
    return (background || fillsTracking) && isRunTab(tabId);
  }
  function amazonRunActive() {
    return runner.isRunning();
  }

  // src/background/carrierRun.ts
  var MAX_ITEMS2 = 5;
  var MAX_TEXT = 2e5;
  var POLL_MS = 2e3;
  var WAIT_MS = 4e4;
  var GAP_MIN_MS = 5e3;
  var GAP_MAX_MS = 15e3;
  var KEEPALIVE_MS2 = 2e4;
  var DEFAULT_STATUS_WORDS = ["delivered", "in transit", "out for delivery", "on the way", "exception", "delivery exception", "label created", "shipment created", "pending", "delayed", "picked up", "arriving"];
  var RESULT_MARKERS = ["obtain proof of delivery", "how was your delivery", "signed for by"];
  var NO_RESULT = [
    { re: /\bwe can.?t find that tracking number\b/i, note: "page says number not found (or lookup refused)" },
    { re: /\bduplicate results found\b|\bmore than one shipment was found\b/i, note: "page lists several shipments for this number" }
  ];
  function statusRegex(words) {
    const esc = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    return new RegExp(`\\b(${esc.join("|")})\\b`, "i");
  }
  var running = false;
  function carrierRunActive() {
    return running;
  }
  function pageUrl(item) {
    const n = encodeURIComponent(item.trackingNumber);
    return item.carrier === "fedex" ? `https://www.fedex.com/fedextrack/?trknbr=${n}` : `https://www.ups.com/track?tracknum=${n}`;
  }
  function parseCarrierPayload(raw, userId) {
    let p;
    try {
      p = JSON.parse(raw ?? "null");
    } catch {
      return { error: "bad payload" };
    }
    if (!p || !Array.isArray(p.items)) return { error: "bad payload" };
    if (userId && p.userId != null && String(p.userId) !== String(userId)) return { error: "command is for another user" };
    const items = [];
    for (const it of p.items.slice(0, MAX_ITEMS2)) {
      const c = it?.carrier;
      const n = String(it?.trackingNumber ?? "").replace(/\s+/g, "").toUpperCase();
      if ((c === "fedex" || c === "ups") && /^[A-Z0-9]{8,40}$/.test(n)) items.push({ carrier: c, trackingNumber: n });
    }
    const sent = Array.isArray(p.statusWords) ? p.statusWords.filter((w) => typeof w === "string" && w.length > 0 && w.length <= 40).slice(0, 40) : [];
    const statusWords = sent.length ? sent : [...DEFAULT_STATUS_WORDS];
    return items.length ? { items, statusWords } : { error: "no usable items" };
  }
  function readPage(max) {
    return { text: (document.body?.innerText ?? "").slice(0, max) };
  }
  var sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  var BOT_WORDS = ["access denied", "unusual traffic", "verify you are", "confirm you are", "are you a robot", "captcha", "forbidden", "you have been blocked"];
  var TITLE_ONLY_WORDS = ["blocked", "cookie", "consent", "privacy choices"];
  var MAX_NOTE = 200;
  var MAX_REASON = 100;
  var MAX_ERROR = 80;
  function looksBlocked(title) {
    const t = title.toLowerCase();
    return BOT_WORDS.some((w) => t.includes(w)) || TITLE_ONLY_WORDS.some((w) => t.includes(w));
  }
  function looksBlockedPage(text) {
    const t = text.toLowerCase();
    return BOT_WORDS.some((w) => t.includes(w));
  }
  function noResultNote(text) {
    return NO_RESULT.find((n) => n.re.test(text))?.note ?? null;
  }
  function safeTitle(title, trackingNumber) {
    const t = (title ?? "").split(trackingNumber).join("").replace(/[\r\n\t']+/g, " ").replace(/\s+/g, " ").trim();
    return t.slice(0, 40);
  }
  function safeError(e, trackingNumber) {
    const name2 = e instanceof Error && e.name ? e.name : typeof e;
    const raw = e instanceof Error ? e.message : typeof e === "string" ? e : "";
    let msg = String(raw ?? "");
    if (trackingNumber) msg = msg.split(trackingNumber).join("#");
    msg = msg.replace(/\b[a-z][a-z0-9+.-]*:\/\/\S*/gi, "<url>").replace(/\bwww\.\S+/gi, "<url>").replace(/\S*\?\S*[=&]\S*/g, "<url>").replace(/(?<![a-z0-9])(?=[a-z0-9_-]*\d)[a-z0-9_-]{8,}(?![a-z0-9])/gi, "#").replace(/[\r\n\t"'`]+/g, " ").replace(/\s+/g, " ").trim();
    return (msg && msg !== name2 ? `${name2}: ${msg}` : name2).slice(0, MAX_ERROR);
  }
  function joinNotes(notes) {
    return notes.join("; ").slice(0, MAX_NOTE);
  }
  var PAGE_KEY = "carrierRunPage";
  async function closePage(page) {
    await closePageWindow(page);
    await forgetPages(PAGE_KEY);
  }
  async function closeOrphanCarrierPage() {
    if (running) return;
    try {
      const rec = await recalledPages(PAGE_KEY);
      if (!rec || running) return;
      await closePage(asPage(rec));
    } catch {
    }
  }
  async function readWhenReady(tabId, ready, waitMs2, pollMs2) {
    const deadline = Date.now() + waitMs2;
    let blocked = false;
    let lastNone = null;
    while (Date.now() < deadline) {
      await sleep(pollMs2);
      try {
        const res = await chrome.scripting.executeScript({ target: { tabId }, func: readPage, args: [MAX_TEXT] });
        const text = res[0]?.result?.text ?? "";
        const none = noResultNote(text);
        if (none) {
          if (none === lastNone) return { kind: "none", note: none };
          lastNone = none;
          continue;
        }
        lastNone = null;
        if (ready.test(text)) return { kind: "ready", text };
        if (looksBlockedPage(text)) blocked = true;
      } catch {
      }
    }
    return { kind: "timeout", blocked };
  }
  async function timeoutReason(tabId, item, blocked) {
    let tab;
    try {
      tab = await chrome.tabs.get(tabId);
    } catch {
      return `${item.carrier} tab closed`;
    }
    if ((tab.url ?? "").startsWith("chrome-error:")) return `${item.carrier} failed to load`;
    const title = safeTitle(tab.title, item.trackingNumber);
    const wall = blocked || looksBlocked(title);
    return `${item.carrier} timed out${title ? `, title '${title}'` : ", no title"}${wall ? " (looks like a bot/consent page)" : ""}`;
  }
  async function readOne(item, ready, post2, opts) {
    const url = pageUrl(item);
    let page = {};
    try {
      page = await openPageWindow(url);
      await rememberPages(PAGE_KEY, page);
      const tabId = page.tabId;
      if (tabId == null) return { ok: false, reason: `${item.carrier} tab failed to open` };
      const read2 = await readWhenReady(tabId, ready, opts.waitMs, opts.pollMs);
      if (read2.kind === "none") return { ok: false, reason: `${item.carrier} ${read2.note}` };
      if (read2.kind === "timeout") {
        await captureDiag(tabId);
        return { ok: false, reason: await timeoutReason(tabId, item, read2.blocked) };
      }
      const r = await post2({ carrier: item.carrier, trackingNumber: item.trackingNumber, url, text: read2.text });
      if (!r.ok) await captureDiag(tabId);
      return r.ok ? { ok: true } : { ok: false, reason: `${item.carrier} tracker answered ${r.status}` };
    } catch (e) {
      await captureDiag(page.tabId);
      return { ok: false, reason: `${item.carrier} error ${safeError(e, item.trackingNumber)}`.slice(0, MAX_REASON) };
    } finally {
      await closePage(page);
    }
  }
  async function runCarrierItems(items, post2, statusWords = DEFAULT_STATUS_WORDS, opts = {}) {
    const ready = statusRegex([...statusWords.length ? statusWords : DEFAULT_STATUS_WORDS, ...RESULT_MARKERS]);
    if (running) return { ok: false, done: 0, failed: items.length, lastNote: "another carrier run is active" };
    running = true;
    const keep = setInterval(() => {
      chrome.runtime.getPlatformInfo().catch(() => {
      });
    }, KEEPALIVE_MS2);
    let done = 0;
    let failed = 0;
    const notes = [];
    const read2 = { waitMs: opts.waitMs ?? WAIT_MS, pollMs: opts.pollMs ?? POLL_MS };
    const gapMin = opts.gapMinMs ?? GAP_MIN_MS;
    const gapMax = opts.gapMaxMs ?? GAP_MAX_MS;
    try {
      for (let i = 0; i < items.length; i++) {
        if (i > 0) await sleep(gapMin + Math.random() * (gapMax - gapMin));
        const r = await readOne(items[i], ready, post2, read2);
        if (r.ok) done++;
        else {
          failed++;
          notes.push(r.reason);
        }
      }
    } finally {
      clearInterval(keep);
      running = false;
    }
    return { ok: done > 0, done, failed, lastNote: joinNotes(notes) };
  }

  // src/background/cbmScrape.ts
  function createCbmScraper(deps2 = { open: openPageWindow, close: closePageWindow }) {
    const pending2 = /* @__PURE__ */ new Map();
    function scrape(merchant, url, timeoutMs) {
      return new Promise((resolve) => {
        let page;
        let settled = false;
        const finish = (o) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          pending2.delete(merchant);
          if (page) deps2.close(page).catch(() => {
          });
          resolve(o);
        };
        const timer = setTimeout(() => finish({ ok: false, rateCount: 0, note: "page did not report in time" }), timeoutMs);
        pending2.set(merchant, (ok, rateCount) => finish({ ok, rateCount, note: ok ? void 0 : "could not post rates to the tracker" }));
        deps2.open(url).then((p) => {
          page = p;
          if (settled) deps2.close(p).catch(() => {
          });
        }).catch((e) => finish({ ok: false, rateCount: 0, note: `page did not open: ${String(e).slice(0, 80)}` }));
      });
    }
    function done(merchant, ok, count) {
      pending2.get(merchant)?.(ok, count);
    }
    return { scrape, done };
  }

  // src/lib/portalRefresh.ts
  var REFRESH_GAP_MS = 4e3;
  var MAX_MERCHANTS = 85;
  function parseRefreshPayload(payloadJson) {
    let p = null;
    try {
      p = payloadJson ? JSON.parse(payloadJson) : null;
    } catch {
      p = null;
    }
    if (!p || !Array.isArray(p.merchants)) return null;
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    for (const m of p.merchants) {
      const name2 = typeof m === "string" ? m.trim().slice(0, 80) : "";
      if (seen.has(name2.toLowerCase())) continue;
      seen.add(name2.toLowerCase());
      out.push(name2);
    }
    return out;
  }
  async function refreshPortalRates(merchants, d) {
    const items = [];
    let opened = 0;
    for (const merchant of merchants) {
      const url = merchant ? d.storeUrl(merchant) : "";
      if (!url) {
        items.push({ merchant, status: "skipped", rateCount: 0, note: "unknown merchant: no store page" });
        continue;
      }
      if (opened >= MAX_MERCHANTS) {
        items.push({ merchant, status: "skipped", rateCount: 0, note: "over the per-run limit" });
        continue;
      }
      if (opened++ > 0) await d.sleep(d.gapMs ?? REFRESH_GAP_MS);
      try {
        const r = await d.scrape(merchant, url);
        if (r.ok && r.rateCount > 0) items.push({ merchant, status: "ok", rateCount: r.rateCount });
        else items.push({ merchant, status: "failed", rateCount: 0, note: r.note ?? "no rates on the page" });
      } catch (e) {
        items.push({ merchant, status: "failed", rateCount: 0, note: String(e).slice(0, 100) });
      }
    }
    return {
      refreshed: items.filter((i) => i.status === "ok").length,
      failed: items.filter((i) => i.status === "failed").length,
      skipped: items.filter((i) => i.status === "skipped").length,
      merchants: items
    };
  }

  // src/lib/egiftPage.ts
  function settings() {
    const s = getScrape("costcoEgift");
    const ms = (k, d) => {
      const v = s.timeoutsMs[k];
      return typeof v === "number" && v > 0 ? v : d;
    };
    const clickables = s.selectors.clickables || 'button, a, [role="button"], input[type="button"], input[type="submit"]';
    const emailInput = s.selectors.emailInput || '#p2, input[type="email"]';
    return {
      page: {
        clickables,
        emailInput,
        alert: s.selectors.alert || '[role="alert"]',
        alertText: s.patterns.alertText || "\\b(invalid|not match|incorrect|error)\\b",
        openLabel: s.labels.openLabel || "Access eGift",
        nextButton: s.selectors.nextButton || "",
        nextText: s.patterns.nextButton || "^next\\b",
        counter: s.selectors.counter || "",
        labelCells: s.selectors.labelCells || "td, th, div, p, li, span, label",
        codeLabel: s.labels.codeLabel || "Code:",
        pinLabel: s.labels.pinLabel || "PIN:",
        botCheck: s.selectors.botCheck || "",
        botCheckText: s.patterns.botCheckText || "",
        itemTitle: s.selectors.itemTitle || "section.order-item .order-item-title",
        cardImage: s.selectors.cardImage || "#print-content-section, #body-canvas"
      },
      submit: {
        emailInput,
        submitButton: s.selectors.submitButton || 'button[type="submit"], input[type="submit"]',
        buttons: s.selectors.buttons || "button",
        submitText: s.patterns.submitText || "submit|continue|next|view|access"
      },
      pats: {
        code: s.regex("code"),
        pin: s.regex("pin", "i"),
        sequence: s.regex("sequence", "i"),
        amount: s.regex("amount"),
        codeValue: s.regex("codeValue"),
        pinValue: s.regex("pinValue")
      },
      pollMs: ms("pollMs", 1500),
      waitMs: ms("waitMs", 4e4),
      stepDelayMs: ms("stepDelayMs", 3e3),
      newTabWaitMs: ms("newTabWaitMs", 1e4)
    };
  }
  function pageText(c) {
    const rx3 = (src, flags) => {
      try {
        return src ? new RegExp(src, flags) : null;
      } catch {
        return null;
      }
    };
    const qa = (sel) => {
      try {
        return sel ? Array.from(document.querySelectorAll(sel)) : [];
      } catch {
        return [];
      }
    };
    const q = (sel) => qa(sel)[0] ?? null;
    const text = document.body?.innerText ?? "";
    const label = (e) => (e.value || e.textContent || "").trim();
    const clickables = qa(c.clickables);
    const open = c.openLabel.toLowerCase();
    const nextRe = rx3(c.nextText, "i");
    const alertRe = rx3(c.alertText, "i");
    const botRe = rx3(c.botCheckText, "i");
    const labelled = (want) => {
      const w = want.trim().toLowerCase();
      if (!w) return null;
      let best = null;
      for (const el of qa(c.labelCells)) {
        const t = (el.textContent ?? "").trim();
        if (t.length <= w.length || t.length > w.length + 100 || !t.toLowerCase().startsWith(w)) continue;
        if (!best || best.contains(el)) best = el;
      }
      if (!best) return null;
      const span = Array.from(best.querySelectorAll("span")).map((s) => (s.textContent ?? "").trim()).find((t) => t && !t.toLowerCase().startsWith(w));
      if (span) return span;
      const rest = (best.textContent ?? "").trim().slice(w.length).trim();
      return rest || null;
    };
    const nextEl = q(c.nextButton);
    return {
      text: text.slice(0, 1e5),
      hasEmail: !!q(c.emailInput),
      hasOpen: clickables.some((e) => label(e).toLowerCase().includes(open)),
      hasNext: !!nextEl && !nextEl.disabled || !!nextRe && clickables.some((e) => nextRe.test(label(e))),
      alert: !!alertRe && qa(c.alert).some((el) => alertRe.test(el.textContent ?? "")),
      botCheck: !!q(c.botCheck) || !!botRe && botRe.test(text.slice(0, 5e3)),
      code: labelled(c.codeLabel),
      pin: labelled(c.pinLabel),
      counter: (q(c.counter)?.textContent ?? "").trim() || null,
      // The redemption page's one title per card ("Brand $25"): brand and value, not secrets.
      titles: qa(c.itemTitle).map((e) => (e.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 200)).filter(Boolean).slice(0, 60)
    };
  }
  function cardRect(selector, to = "") {
    let el = null;
    try {
      el = selector ? document.querySelector(selector) : null;
    } catch {
      el = null;
    }
    if (!el) return null;
    const r = el.getBoundingClientRect();
    let end = null;
    if (to) {
      try {
        end = document.querySelector(to);
      } catch {
        end = null;
      }
      if (!end) return null;
    }
    const height = end ? end.getBoundingClientRect().bottom - r.top : r.height;
    if (r.width < 20 || height < 20) return null;
    const ready = Array.from(el.querySelectorAll("img")).every((i) => i.complete);
    return { x: Math.max(0, r.left + window.scrollX), y: Math.max(0, r.top + window.scrollY), width: Math.min(r.width, 4e3), height: Math.min(height, 8e3), ready };
  }
  function enterEmail(email, c) {
    const pick = (root, sel) => {
      try {
        return root.querySelector(sel);
      } catch {
        return null;
      }
    };
    const input2 = pick(document, c.emailInput);
    if (!input2) return false;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    input2.focus();
    setter?.call(input2, email);
    for (const type of ["input", "keyup", "change"]) input2.dispatchEvent(new Event(type, { bubbles: true }));
    input2.blur();
    const form = input2.closest("form");
    let re = null;
    try {
      re = new RegExp(c.submitText, "i");
    } catch {
    }
    const byText = (root) => {
      try {
        return Array.from(root.querySelectorAll(c.buttons)).find((b) => !!re && re.test(b.textContent ?? "")) ?? null;
      } catch {
        return null;
      }
    };
    const btn = (form && pick(form, c.submitButton)) ?? pick(document, c.submitButton) ?? (form && byText(form)) ?? byText(document);
    if (btn) btn.click();
    else form?.requestSubmit();
    return true;
  }
  function clickOpen(c, click = false) {
    const want = c.openLabel.toLowerCase();
    let els = [];
    try {
      els = Array.from(document.querySelectorAll(c.clickables));
    } catch {
      return { ok: false };
    }
    const el = els.find((e) => ((e.value || e.textContent) ?? "").trim().toLowerCase().includes(want));
    if (!el) return { ok: false };
    if (click) {
      el.click();
      return { ok: true };
    }
    el.scrollIntoView({ block: "center", inline: "center" });
    const r = el.getBoundingClientRect();
    return { ok: true, x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
  }
  function clickNext(c, click = false) {
    let el = null;
    try {
      el = c.nextButton ? document.querySelector(c.nextButton) : null;
    } catch {
      el = null;
    }
    if (!el) {
      let re = null;
      try {
        re = new RegExp(c.nextText, "i");
      } catch {
        return { ok: false };
      }
      let els = [];
      try {
        els = Array.from(document.querySelectorAll(c.clickables));
      } catch {
        return { ok: false };
      }
      el = els.find((e) => re.test(((e.value || e.textContent) ?? "").trim())) ?? null;
    }
    if (!el || el.disabled) return { ok: false };
    if (click) {
      el.click();
      return { ok: true };
    }
    el.scrollIntoView({ block: "center", inline: "center" });
    const r = el.getBoundingClientRect();
    return { ok: true, x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
  }
  function keepInTab() {
    const w = window;
    if (w.__rtKeepInTab) return;
    w.__rtKeepInTab = true;
    window.open = function(url) {
      if (url) location.assign(String(url));
      return window;
    };
    const submit = HTMLFormElement.prototype.submit;
    HTMLFormElement.prototype.submit = function() {
      this.target = "_self";
      return submit.call(this);
    };
    document.addEventListener("submit", (e) => {
      const f = e.target;
      if (f) f.target = "_self";
    }, true);
    document.addEventListener("click", (e) => {
      const el = e.target?.closest?.("a[target], button[formtarget], input[formtarget]");
      if (el) {
        el.removeAttribute("target");
        el.removeAttribute("formtarget");
      }
      const f = e.target?.closest?.("form");
      if (f) f.target = "_self";
    }, true);
  }

  // src/background/egiftShot.ts
  var SHOT_TIMEOUT_MS = 12e3;
  var MAX_B64 = 54e5;
  var READY_TRIES = 5;
  var WARM_MS = 500;
  var sleep2 = (ms) => new Promise((r) => setTimeout(r, ms));
  function within(p, ms) {
    return Promise.race([p, sleep2(ms).then(() => "timeout")]);
  }
  function cardCamera(tabId) {
    const target = { tabId };
    let attached = false;
    let off = typeof chrome.debugger?.attach !== "function";
    let bringForward = false;
    let warmed = false;
    const onDetach = (src, reason) => {
      if (src.tabId !== tabId) return;
      attached = false;
      if (reason === "canceled_by_user") off = true;
    };
    async function capture(rect) {
      const params = rect ? { format: "jpeg", quality: 85, captureBeyondViewport: true, clip: { x: rect.x, y: rect.y, width: rect.width, height: rect.height, scale: 1 } } : { format: "jpeg", quality: 85 };
      const r = await within(chrome.debugger.sendCommand(target, "Page.captureScreenshot", params), SHOT_TIMEOUT_MS);
      if (r === "timeout") return "timeout";
      const data = r?.data;
      return typeof data === "string" && data.length > 100 && data.length <= MAX_B64 ? data : null;
    }
    async function locate(selector, to = "") {
      let rect = null;
      for (let i = 0; i < READY_TRIES; i++) {
        rect = (await chrome.scripting.executeScript({ target: { tabId }, func: cardRect, args: [selector, to] }))[0]?.result ?? null;
        if (!rect || rect.ready) break;
        await sleep2(1e3);
      }
      return rect;
    }
    async function forward(fn) {
      const tab = await chrome.tabs.get(tabId);
      const [prev] = await chrome.tabs.query({ active: true, windowId: tab.windowId });
      const win = await chrome.windows.get(tab.windowId).catch(() => null);
      const wasMinimized = win?.state === "minimized";
      if (wasMinimized) await chrome.windows.update(tab.windowId, { state: "normal", focused: false }).catch(() => {
      });
      await chrome.tabs.update(tabId, { active: true });
      try {
        await sleep2(400);
        return await fn();
      } finally {
        if (prev?.id != null && prev.id !== tabId) await chrome.tabs.update(prev.id, { active: true }).catch(() => {
        });
        if (wasMinimized) await chrome.windows.update(tab.windowId, { state: "minimized" }).catch(() => {
        });
      }
    }
    return {
      /** Base64 JPEG of the card (the element `selector` names, else the visible page), or null. */
      async shoot(selector, to) {
        if (off) return null;
        try {
          if (!attached) {
            await chrome.debugger.attach(target, "1.3");
            attached = true;
            chrome.debugger.onDetach.addListener(onDetach);
          }
          let rect = await locate(selector, to);
          if (!warmed) {
            warmed = true;
            if (!bringForward && await capture(rect) === "timeout") bringForward = true;
            await sleep2(WARM_MS);
            rect = await locate(selector, to);
          }
          if (!bringForward) {
            const shot2 = await capture(rect);
            if (shot2 !== "timeout") return shot2;
            bringForward = true;
          }
          const shot = await forward(() => capture(rect));
          if (shot === "timeout") {
            off = true;
            return null;
          }
          return shot;
        } catch {
          return null;
        }
      },
      async close() {
        chrome.debugger?.onDetach?.removeListener(onDetach);
        if (attached) await chrome.debugger.detach(target).catch(() => {
        });
        attached = false;
      }
    };
  }

  // src/background/realClick.ts
  var DETACH_IDLE_MS = 15e3;
  var tabs = /* @__PURE__ */ new Map();
  var lastErr = "";
  var realClickError = () => lastErr;
  var sleep3 = (ms) => new Promise((r) => setTimeout(r, ms));
  function available() {
    return typeof chrome !== "undefined" && typeof chrome.debugger?.attach === "function";
  }
  function scheduleDetach(tabId) {
    const st = tabs.get(tabId);
    if (!st || !st.owned) return;
    if (st.idle) clearTimeout(st.idle);
    st.idle = setTimeout(() => {
      void detachRealClick(tabId);
    }, DETACH_IDLE_MS);
  }
  async function ensureAttached(tabId) {
    if (!available()) return false;
    let st = tabs.get(tabId);
    if (!st) {
      st = { attached: false, owned: false };
      tabs.set(tabId, st);
    }
    if (!st.attached) {
      try {
        await chrome.debugger.attach({ tabId }, "1.3");
        st.attached = true;
        st.owned = true;
      } catch (e) {
        if (/already attached/i.test(String(e?.message ?? e))) {
          st.attached = true;
          st.owned = false;
        } else {
          lastErr = String(e?.message ?? e);
          tabs.delete(tabId);
          return false;
        }
      }
    }
    scheduleDetach(tabId);
    return st.attached;
  }
  async function detachRealClick(tabId) {
    const st = tabs.get(tabId);
    if (!st) return;
    if (st.idle) clearTimeout(st.idle);
    tabs.delete(tabId);
    if (st.attached && st.owned) await chrome.debugger.detach({ tabId }).catch(() => {
    });
  }
  async function realClickAt(tabId, x, y) {
    lastErr = "";
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0) {
      lastErr = "bad-coords";
      return false;
    }
    if (!available()) {
      lastErr = "no-debugger";
      return false;
    }
    if (!await ensureAttached(tabId)) return false;
    const target = { tabId };
    const send2 = (params) => chrome.debugger.sendCommand(target, "Input.dispatchMouseEvent", params);
    try {
      await send2({ type: "mouseMoved", x, y, buttons: 0 });
      await send2({ type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
      await sleep3(20);
      await send2({ type: "mouseReleased", x, y, button: "left", buttons: 1, clickCount: 1 });
      scheduleDetach(tabId);
      return true;
    } catch (e) {
      lastErr = String(e?.message ?? e);
      return false;
    }
  }
  if (typeof chrome !== "undefined" && chrome.tabs?.onRemoved) {
    chrome.tabs.onRemoved.addListener((tabId) => {
      tabs.delete(tabId);
    });
  }
  if (typeof chrome !== "undefined" && chrome.debugger?.onDetach) {
    chrome.debugger.onDetach.addListener((src) => {
      if (src.tabId != null) tabs.delete(src.tabId);
    });
  }

  // src/background/egiftRun.ts
  var KEEPALIVE_MS3 = 2e4;
  var running2 = false;
  function egiftRunActive() {
    return running2;
  }
  function claimEgiftRun() {
    if (running2) return false;
    running2 = true;
    return true;
  }
  function releaseEgiftRun() {
    running2 = false;
  }
  var sleep4 = (ms) => new Promise((r) => setTimeout(r, ms));
  async function read(tabId, c) {
    const res = await chrome.scripting.executeScript({ target: { tabId }, func: pageText, args: [c] });
    return res[0]?.result ?? null;
  }
  async function clickPage(tabId, func, c) {
    const loc = (await chrome.scripting.executeScript({ target: { tabId }, func, args: [c, false] }))[0]?.result;
    if (!loc?.ok) return false;
    if (loc.x != null && loc.y != null && await realClickAt(tabId, loc.x, loc.y)) return true;
    const syn = (await chrome.scripting.executeScript({ target: { tabId }, func, args: [c, true] }))[0]?.result;
    return !!syn?.ok;
  }
  async function waitFor(tabId, cfg, ok, keep, ownWindowId, waitMs2 = cfg.waitMs) {
    const hold = botHold(waitMs2, Date.now(), BOT_HOLD_MS);
    let last2 = null;
    try {
      while (Date.now() < hold.deadline) {
        await sleep4(cfg.pollMs);
        try {
          const s = await read(tabId, cfg.page);
          if (!s) continue;
          last2 = s;
          if (ok(s)) return { hit: s, last: last2 };
          if (hold.seen(!!s.botCheck, Date.now())) await bringToFront(tabId, ownWindowId).catch(() => {
          });
        } catch {
        }
      }
    } finally {
      if (hold.held) void clearAttention();
    }
    if (last2?.botCheck) keep.add(tabId);
    return { hit: null, last: last2 };
  }
  var timedOut = (last2, otherwise) => last2?.botCheck ? "bot-check" : otherwise;
  function hostOf(url) {
    try {
      return url ? new URL(url).hostname.toLowerCase() : "";
    } catch {
      return "";
    }
  }
  function watchNewTabs(openerId) {
    const seen = /* @__PURE__ */ new Set();
    const onCreated = (t) => {
      if (t.id != null && t.id !== openerId) seen.add(t.id);
    };
    chrome.tabs.onCreated.addListener(onCreated);
    return {
      stop: () => chrome.tabs.onCreated.removeListener(onCreated),
      async portal() {
        const out = [];
        for (const id of [...seen]) {
          try {
            const t = await chrome.tabs.get(id);
            if (t.openerTabId === openerId || EGIFT_HOSTS.includes(hostOf(t.pendingUrl || t.url))) out.push(id);
          } catch {
            seen.delete(id);
          }
        }
        return out;
      }
    };
  }
  async function runEgiftOrder(base, headers, orderId, doFetch = fetch) {
    if (running2) return egiftReport(0, 0, "run-busy");
    running2 = true;
    const keep = setInterval(() => {
      chrome.runtime.getPlatformInfo().catch(() => {
      });
    }, KEEPALIVE_MS3);
    const cfg = settings();
    let tabId;
    let page;
    let tabs2 = null;
    let cards = 0;
    let saved = 0;
    let failure = null;
    let opened;
    let camera = null;
    const counts = { images: 0, named: 0, mismatched: 0 };
    const keepTabs = /* @__PURE__ */ new Set();
    let step3 = "info";
    const card = (s) => readCard(s, cfg.pats);
    try {
      const res = await doFetch(`${base}/api/extension/egift?orderId=${orderId}`, { headers, cache: "no-store" });
      if (!res.ok) return egiftReport(0, 0, `info-http-${res.status}`);
      const info = parseEgiftInfo(await res.json().catch(() => null));
      if (!info) return egiftReport(0, 0, "no-link");
      if (!isAllowedEgiftLink(info.link)) return egiftReport(0, 0, "link-rejected");
      step3 = "tab";
      page = await openPageWindow(info.link);
      tabId = page.tabId;
      if (tabId == null) return egiftReport(0, 0, "error-tab");
      step3 = "page";
      const first = await waitFor(tabId, cfg, (s) => s.hasEmail || s.hasOpen || s.alert || !!card(s), keepTabs, page?.windowId);
      if (!first.hit) return egiftReport(0, 0, timedOut(first.last, "page-timeout"));
      if (first.hit.hasEmail && !first.hit.hasOpen && !card(first.hit)) {
        step3 = "email";
        await chrome.scripting.executeScript({ target: { tabId }, func: enterEmail, args: [info.email, cfg.submit] });
        await sleep4(cfg.stepDelayMs);
      }
      step3 = "page";
      const list2 = await waitFor(tabId, cfg, (s) => s.hasOpen || s.alert || !!card(s), keepTabs, page?.windowId);
      if (!list2.hit) return egiftReport(0, 0, timedOut(list2.last, list2.last?.hasEmail ? "email-no-response" : "page-timeout"));
      if (list2.hit.alert && !list2.hit.hasOpen && !card(list2.hit)) return egiftReport(0, 0, "email-rejected");
      const titles = list2.hit.titles ?? [];
      let cardTab = tabId;
      if (!card(list2.hit)) {
        step3 = "open";
        tabs2 = watchNewTabs(tabId);
        for (const attempt of ["new-tab", "kept-in-tab"]) {
          await sleep4(cfg.stepDelayMs);
          if (attempt === "kept-in-tab") await chrome.scripting.executeScript({ target: { tabId }, world: "MAIN", func: keepInTab });
          if (!await clickPage(tabId, clickOpen, cfg.page)) return egiftReport(0, 0, "no-open-button");
          step3 = "card-tab";
          const deadline = Date.now() + cfg.newTabWaitMs;
          while (Date.now() < deadline) {
            await sleep4(cfg.pollMs);
            const child = (await tabs2.portal())[0];
            if (child != null) {
              cardTab = child;
              opened = "new-tab";
              break;
            }
            try {
              const s = await read(tabId, cfg.page);
              if (s && card(s)) {
                opened = attempt === "new-tab" ? "same-tab" : "kept-in-tab";
                break;
              }
            } catch {
            }
          }
          if (opened) break;
          step3 = "open";
        }
        if (!opened) {
          const late = (await tabs2.portal())[0];
          if (late != null) {
            cardTab = late;
            opened = "new-tab";
          }
        }
      } else {
        opened = "same-tab";
      }
      let expected = 1;
      let total = 0;
      let lastCode = "";
      while (cards < MAX_CARDS) {
        step3 = "page";
        const got = await waitFor(cardTab, cfg, (st) => {
          const c2 = card(st);
          return !!c2 && c2.code !== lastCode;
        }, keepTabs, page?.windowId);
        if (!got.hit) {
          failure = cards ? "ended-early" : timedOut(got.last, "page-timeout");
          break;
        }
        const c = card(got.hit);
        if (cards === 0) total = c.total;
        if (c.index !== expected) {
          failure = "out-of-sequence";
          break;
        }
        if (c.total !== total) {
          failure = "total-mismatch";
          break;
        }
        cards++;
        lastCode = c.code;
        const title = titleFor(titles, c.index, total, cfg.pats.amount);
        if (title && c.value != null && c.value !== title.value) counts.mismatched++;
        camera ?? (camera = cardCamera(cardTab));
        const image = await camera.shoot(cfg.page.cardImage);
        let ok = false;
        try {
          const r = await doFetch(`${base}/api/extension/egift`, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...headers },
            body: JSON.stringify(egiftPostBody(orderId, c, { title, image }))
          });
          ok = r.ok;
        } catch {
          ok = false;
        }
        if (!ok) {
          failure = "save-failed";
          break;
        }
        saved++;
        if (image) counts.images++;
        if (title) counts.named++;
        if (c.index >= total) {
          if (c.index !== total) failure = "ended-early";
          break;
        }
        step3 = "next";
        await sleep4(cfg.stepDelayMs);
        if (!await clickPage(cardTab, clickNext, cfg.page)) {
          failure = "ended-early";
          break;
        }
        expected++;
      }
      if (!failure && cards >= MAX_CARDS && saved < total) failure = "ended-early";
      return egiftReport(cards, saved, failure, opened, counts);
    } catch (e) {
      return egiftReport(cards, saved, egiftErrorCode(step3, e), opened, counts);
    } finally {
      clearInterval(keep);
      if (failure || !saved) await captureDiag(tabId);
      if (camera) await camera.close().catch(() => {
      });
      if (tabs2) {
        tabs2.stop();
        for (const id of await tabs2.portal().catch(() => [])) if (!keepTabs.has(id)) await chrome.tabs.remove(id).catch(() => {
        });
      }
      if (page && tabId != null && !keepTabs.has(tabId)) await closePageWindow(page);
      running2 = false;
    }
  }

  // src/lib/plans.default.json
  var plans_default_default = {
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

  // src/lib/plan2.ts
  var INTERPRETER_VERSION = 6;
  var SHOW_FOLLOW_SHOOT_INTERPRETER = 5;
  var FRONT_INTERPRETER = 6;
  var STEP_NAMES = [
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
    "pause",
    "shoot"
  ];
  var CAPABILITIES = ["debugger", "downloads", "allFrames", "pageWindow", "showPage", "followTab"];
  var PLAN2_CAPS = {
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
  var SHOW_WAIT_MAX_MS = 6e5;
  var DEFAULT_IMAGE_BYTES = 5 * 1024 * 1024;
  var ENDPOINT_PREFIX = "/api/extension/";
  var ENDPOINT_ALIASES = { result: "plan-result" };
  var ENDPOINT_DENY = ["pair", "commands", "plans", "scrape-config", "plan-result"];
  var ENDPOINT_NAME_RE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
  var LEGACY_ENDPOINTS = ["result", "egift"];
  var NAMED_ENDPOINTS_INTERPRETER = 4;
  function endpointPath(name2) {
    if (typeof name2 !== "string" || name2.length > 40 || !ENDPOINT_NAME_RE.test(name2) || ENDPOINT_DENY.includes(name2)) return null;
    return `${ENDPOINT_PREFIX}${Object.prototype.hasOwnProperty.call(ENDPOINT_ALIASES, name2) ? ENDPOINT_ALIASES[name2] : name2}`;
  }
  var BASE_DENY_WORDS = [
    "place order",
    "place your order",
    "buy now",
    "buy",
    "pay",
    "pay now",
    "checkout",
    "check out",
    "transfer",
    "withdraw",
    "send money",
    "delete",
    "cancel order",
    "sign out",
    "sign off",
    "log out",
    "logout",
    "log off",
    "logoff",
    "signout",
    "sign-out"
  ];
  var escapeWord = (w) => w.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  function denySource(extra = []) {
    return `\\b(?:${[...BASE_DENY_WORDS, ...extra].map(escapeWord).join("|")})\\b`;
  }
  function urlDenied(url, extra = []) {
    let u;
    try {
      u = new URL(url);
    } catch {
      return true;
    }
    return textDenied(`${u.pathname} ${u.search}`, extra);
  }
  function textDenied(text, extra = []) {
    let t = text;
    try {
      t = decodeURIComponent(text.replace(/\+/g, " "));
    } catch {
    }
    t = t.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[-_/.=&?:;,{}[\]"'%]+/g, " ");
    return new RegExp(denySource(extra), "i").test(t);
  }
  var CLICK_DENY_WORDS = ["redeem", "apply to your balance", "apply to balance"];
  function clickDenySource(extra = []) {
    return denySource([...CLICK_DENY_WORDS, ...extra]);
  }
  var HOST_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
  var LOCAL_SUFFIX = /\.(local|localhost|internal|lan|home|home\.arpa|corp|intranet)$/;
  function publicHost(h) {
    return HOST_RE.test(h) && !/^\d+$/.test(h.split(".").pop() ?? "") && !LOCAL_SUFFIX.test(h) && h !== "localhost";
  }
  var HOST_DENY_SUFFIXES = [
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
  var HOST_DENY_LABELS = [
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
  var HOST_DENY_WORDS = /bank|creditunion|paypal/;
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
  var REF_RE = /\{([A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)*)\}/g;
  function refsOf(s) {
    return [...s.matchAll(REF_RE)].map((m) => m[1]);
  }
  function wholeRef(s) {
    const m = /^\{([A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)*)\}$/.exec(s);
    return m ? m[1] : null;
  }
  function lookupPath(vars, path) {
    let cur = vars;
    for (const seg of path.split(".")) {
      if (cur == null || typeof cur !== "object") return void 0;
      if (!Object.prototype.hasOwnProperty.call(cur, seg)) return void 0;
      cur = cur[seg];
    }
    return cur;
  }
  function checkInputs(plan, raw, trackerHost) {
    const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const values = {};
    for (const [name2, spec] of Object.entries(plan.inputs)) {
      const v = src[name2];
      if (v == null || v === "") {
        if (spec.optional) continue;
        return { ok: false, detail: `input ${name2} is missing` };
      }
      if (spec.type === "url") {
        if (!urlOnHosts(v, plan.hosts, trackerHost)) return { ok: false, detail: `input ${name2} is not an https url on a plan host` };
        if (spec.path) {
          let ok = false;
          try {
            ok = new RegExp(spec.path).test(new URL(v).pathname);
          } catch {
            ok = false;
          }
          if (!ok) return { ok: false, detail: `input ${name2} path is not allowed` };
        }
      } else if (spec.type === "id") {
        let ok = false;
        try {
          ok = typeof v === "string" && v.length <= 200 && new RegExp(spec.pattern).test(v);
        } catch {
          ok = false;
        }
        if (!ok) return { ok: false, detail: `input ${name2} does not match` };
      } else if (spec.type === "text") {
        if (typeof v !== "string" || v.length > spec.max) return { ok: false, detail: `input ${name2} is not text up to ${spec.max}` };
      } else {
        if (typeof v !== "number" || !Number.isFinite(v) || spec.min != null && v < spec.min || spec.max != null && v > spec.max) return { ok: false, detail: `input ${name2} is not an allowed number` };
      }
      values[name2] = v;
    }
    return { ok: true, values };
  }
  function mergeReads(spec, results) {
    const rs = results.filter((r) => r != null);
    if (spec.url) return rs[0] ?? null;
    if (spec.list) return rs.flatMap((r) => Array.isArray(r) ? r : []).slice(0, spec.list.max);
    const out = {};
    for (const name2 of Object.keys(spec.fields ?? {})) {
      out[name2] = null;
      for (const r of rs) {
        const v = r?.[name2];
        if (v != null) {
          out[name2] = v;
          break;
        }
      }
    }
    return out;
  }
  var Bad = class extends Error {
  };
  var bad = (m) => {
    throw new Bad(m);
  };
  function isObj(v) {
    if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
    const p = Object.getPrototypeOf(v);
    return p === Object.prototype || p === null;
  }
  var MAX_STR = 2e3;
  var MAX_RX = 500;
  var ID_RE = /^[A-Za-z][A-Za-z0-9_-]{0,47}$/;
  var NAME_RE2 = /^[A-Za-z][A-Za-z0-9_]{0,47}$/;
  var CODE_RE = /^[a-z][a-z0-9-]{1,40}$/;
  var ATTRS = ["text", "href", "src", "value", "alt", "title", "aria-label"];
  var KEYS = ["Enter", "Tab", "Escape", "ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "PageDown", "PageUp", "Home", "End", "Space"];
  var FORMATS = ["png", "jpg", "gif", "webp", "pdf"];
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
        const list2 = v[k];
        if (!Array.isArray(list2) || !list2.length || list2.length > 8) return bad(`${where}.${k} must be 1..8 conditions`);
        for (const [i, c] of list2.entries()) cond(c, `${where}.${k}[${i}]`, ctx, depth + 1);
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
        onlyKeys(raw, ["id", "do", "until", "timeoutMs", "pollMs", "optional", "show", "showAfterMs", "else"], w);
        cond(raw.until, `${w}.until`, ctx);
        optional();
        if ("show" in raw) {
          bool(raw.show, `${w}.show`);
          ctx.v5.add("wait.show");
        }
        if ("showAfterMs" in raw) {
          if (raw.show !== true) bad(`${w}.showAfterMs needs show: true`);
          int(raw.showAfterMs, `${w}.showAfterMs`, 0, 12e4);
        }
        if ("timeoutMs" in raw) int(raw.timeoutMs, `${w}.timeoutMs`, 100, raw.show === true ? SHOW_WAIT_MAX_MS : 3e5);
        if ("pollMs" in raw) int(raw.pollMs, `${w}.pollMs`, 100, 3e4);
        elseCode();
        return;
      case "click":
        onlyKeys(raw, ["id", "do", "selector", "clickable", "orText", "text", "follow", "front", "allFrames", "delayMs", "optional", "else"], w);
        if (!("selector" in raw || "clickable" in raw || "orText" in raw || "text" in raw)) bad(`${w} needs selector, clickable, orText or text`);
        if ("text" in raw) {
          rx(raw.text, `${w}.text`);
          ctx.v5.add("click.text");
        }
        if ("follow" in raw) {
          bool(raw.follow, `${w}.follow`);
          ctx.v5.add("click.follow");
        }
        if ("front" in raw) {
          bool(raw.front, `${w}.front`);
          ctx.v6.add("click.front");
        }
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
      case "shoot": {
        onlyKeys(raw, ["id", "do", "selector", "to", "maxBytes", "optional", "into", "else"], w);
        ctx.v5.add("shoot");
        if ("selector" in raw) str(raw.selector, `${w}.selector`);
        if ("to" in raw) {
          if (!Array.isArray(raw.to) || !raw.to.length || raw.to.length > 4) bad(`${w}.to must be 1..4 ends`);
          for (const [i, e] of raw.to.entries()) {
            if (!isObj(e)) return bad(`${w}.to[${i}] must be an object`);
            onlyKeys(e, ["selector", "label", "text"], `${w}.to[${i}]`);
            if (Object.keys(e).length !== 1) bad(`${w}.to[${i}] needs exactly one of selector, label, text`);
            if ("selector" in e) str(e.selector, `${w}.to[${i}].selector`);
            if ("label" in e) str(e.label, `${w}.to[${i}].label`, 200);
            if ("text" in e) tpl(e.text, `${w}.to[${i}].text`, ctx, false, 200);
          }
        }
        if ("maxBytes" in raw) int(raw.maxBytes, `${w}.maxBytes`, 1, PLAN2_CAPS.fileBytes);
        optional();
        elseCode();
        into();
        return;
      }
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
    const ctx = { ids: /* @__PURE__ */ new Set(), inputs, vars: /* @__PURE__ */ new Set(), hosts, used: /* @__PURE__ */ new Set(), count: 0, posts: /* @__PURE__ */ new Set(), v5: /* @__PURE__ */ new Set(), v6: /* @__PURE__ */ new Set() };
    for (const s of raw.steps) step(s, ctx, { each: 0, loop: 0 });
    if (ctx.v5.size && !(typeof raw.minInterpreter === "number" && raw.minInterpreter >= SHOW_FOLLOW_SHOOT_INTERPRETER)) {
      bad(`${[...ctx.v5].join(", ")} need minInterpreter ${SHOW_FOLLOW_SHOOT_INTERPRETER} or higher`);
    }
    if (ctx.v6.size && !(typeof raw.minInterpreter === "number" && raw.minInterpreter >= FRONT_INTERPRETER)) bad(`${[...ctx.v6].join(", ")} need minInterpreter ${FRONT_INTERPRETER} or higher`);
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
  function effectiveLimits2(plan) {
    const l = plan.limits ?? {};
    return {
      steps: Math.min(l.steps ?? PLAN2_CAPS.steps, PLAN2_CAPS.steps),
      runMs: Math.min(l.runMs ?? PLAN2_CAPS.runMs, PLAN2_CAPS.runMs),
      tabs: Math.min(l.tabs ?? PLAN2_CAPS.tabs, PLAN2_CAPS.tabs)
    };
  }
  function sniffFile(b) {
    const at = (i) => b[i];
    const ascii = (from, to) => String.fromCharCode(...b.subarray(from, to));
    if (b.length >= 8 && at(0) === 137 && ascii(1, 4) === "PNG" && at(4) === 13 && at(5) === 10 && at(6) === 26 && at(7) === 10) return { format: "png", mime: "image/png" };
    if (b.length >= 3 && at(0) === 255 && at(1) === 216 && at(2) === 255) return { format: "jpg", mime: "image/jpeg" };
    if (b.length >= 6 && (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a")) return { format: "gif", mime: "image/gif" };
    if (b.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { format: "webp", mime: "image/webp" };
    if (b.length >= 5 && ascii(0, 5) === "%PDF-") return { format: "pdf", mime: "application/pdf" };
    return null;
  }

  // src/lib/stepPlan.ts
  var PLAN_CAPS = { steps: 600, repeat: 100, runMs: 12e5, tabs: 4 };
  var PLAN_INPUTS = ["link", "email", "orderId"];
  var VALUE_INPUTS = ["link", "email"];
  var CLICK_DENY_SOURCE = "\\b(?:cancel|delete|remove|place\\s+order|buy|pay|return|sign\\s*out)";
  var PLAN_FAILURE_CODES = [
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
  var DEFAULT_TIMING = { pollMs: 1500, waitMs: 4e4, newTabWaitMs: 1e4 };
  function effectiveLimits(plan) {
    const l = plan.limits ?? {};
    return {
      steps: Math.min(l.steps ?? PLAN_CAPS.steps, PLAN_CAPS.steps),
      repeat: Math.min(l.repeat ?? PLAN_CAPS.repeat, PLAN_CAPS.repeat),
      runMs: Math.min(l.runMs ?? PLAN_CAPS.runMs, PLAN_CAPS.runMs),
      tabs: Math.min(l.tabs ?? PLAN_CAPS.tabs, PLAN_CAPS.tabs)
    };
  }
  function effectiveTiming(plan) {
    return { ...DEFAULT_TIMING, ...plan.timing ?? {} };
  }
  var ID_RE2 = /^[A-Za-z][A-Za-z0-9_-]{0,47}$/;
  var MAX_STR2 = 2e3;
  var MAX_RX2 = 500;
  var MAX_MS2 = 3e5;
  var OPENED = ["new-tab", "same-tab", "kept-in-tab"];
  function isObj2(v) {
    if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
    const p = Object.getPrototypeOf(v);
    return p === Object.prototype || p === null;
  }
  var Bad2 = class extends Error {
  };
  var bad2 = (m) => {
    throw new Bad2(m);
  };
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
  var bundledCheck2 = validatePlanFile(plans_default_default);
  var BUNDLED_PLANS = bundledCheck2.ok ? bundledCheck2.file : null;
  var BUNDLED_PLANS_ERROR = bundledCheck2.ok ? null : bundledCheck2.reason;

  // src/lib/planRun.ts
  var NOT_READY = "not-ready";
  var noHook = {
    parse: () => "plan-failed",
    postBody: () => void 0,
    afterPost: () => {
    },
    atEnd: () => ({ stop: false })
  };
  function egiftHook(plan) {
    const re = (k, flags = "") => {
      const src = plan.patterns?.[k];
      try {
        return src ? new RegExp(src, flags) : void 0;
      } catch {
        return void 0;
      }
    };
    const pats = {};
    for (const [k, flags] of [["code", ""], ["pin", "i"], ["sequence", "i"], ["amount", ""], ["codeValue", ""], ["pinValue", ""]]) {
      const r = re(k, flags);
      if (r) pats[k] = r;
    }
    return {
      parse(kind, f, vars, st) {
        if (kind !== "card") return "plan-failed";
        const card = readCard({ text: f.text ?? "", code: f.code, pin: f.pin, counter: f.counter }, pats);
        if (!card) return NOT_READY;
        if (st.cards === 0) st.total = card.total;
        if (card.index !== st.cards + 1) return "out-of-sequence";
        if (card.total !== st.total) return "total-mismatch";
        st.cards++;
        const title = titleFor(Array.isArray(vars.titles) ? vars.titles : [], card.index, st.total, pats.amount);
        if (title && card.value != null && card.value !== title.value) st.mismatched++;
        vars.card = card;
        vars.title = title;
        return null;
      },
      postBody(to, vars, inputs) {
        if (to !== "egift") return void 0;
        return egiftPostBody(inputs.orderId, vars.card, { title: vars.title, image: vars.image ?? null });
      },
      afterPost(vars, st) {
        if (vars.image) st.images++;
        if (vars.title) st.named++;
      },
      atEnd(vars, st) {
        const c = vars.card;
        if (!c || c.index < st.total) return { stop: false };
        return c.index !== st.total ? { stop: true, failure: "ended-early" } : { stop: true };
      }
    };
  }
  var planHooks = { costcoEgift: egiftHook };
  var MAX_TRACE = 800;
  function hostOk(url, hosts) {
    try {
      const u = new URL(url);
      const h = u.hostname.toLowerCase();
      return u.protocol === "https:" && !u.username && !u.password && hosts.includes(h) && !hostDenied(h);
    } catch {
      return false;
    }
  }
  function planErrorCode(e) {
    return egiftErrorCode("page", e).replace(/^error-page/, "plan-error");
  }
  var kindOf = (c) => ["exists", "clickable", "label", "text", "alert", "counterAtEnd"].find((k) => k in c) ?? "cond";
  async function runPlan(name2, plan, version, driver, inputs, opts = {}) {
    const lim = effectiveLimits(plan);
    const timing = effectiveTiming(plan);
    const hook = (planHooks[name2] ?? (() => noHook))(plan);
    const st = { cards: 0, saved: 0, images: 0, named: 0, mismatched: 0, total: 0 };
    const vars = {};
    const lastSeen = {};
    const trace = [];
    const dry = !!opts.dryRun;
    const start = driver.now();
    let tab = null;
    let executed = 0;
    let opens = 0;
    let cur = "";
    let failure = null;
    let failedStep;
    const failFlow = (code3, step3) => ({ fail: code3, step: step3 });
    const inputOf = (v) => v === "$link" ? inputs.link : v === "$email" ? inputs.email : v;
    const need = () => {
      if (tab == null) throw new Error("no tab");
      return tab;
    };
    const conds = (c) => ({ page: plan.page, conds: c });
    const holds = (c, i, r) => {
      if (!r.hits[i]) return false;
      if (c.changed && c.label) return r.labels[i] != null && r.labels[i] !== lastSeen[c.label];
      return true;
    };
    async function wait(step3, iter) {
      const t = need();
      const list2 = [...step3.any?.map((a) => a.when) ?? [], ...step3.until ? [step3.until] : []];
      const altAt = list2.length;
      if (step3.timeoutAlt) list2.push(step3.timeoutAlt.when);
      const req = conds(list2);
      const hold = botHold(step3.timeoutMs ?? timing.waitMs, driver.now(), BOT_HOLD_MS);
      const tag = (m) => hold.held ? `${m} after botCheck` : m;
      let last2 = null;
      try {
        while (driver.now() < hold.deadline) {
          await driver.sleep(timing.pollMs);
          try {
            const r = await driver.probe(t, req);
            if (!r) continue;
            last2 = r;
            if (step3.any) {
              for (const [i, a] of step3.any.entries()) {
                if (!holds(a.when, i, r)) continue;
                if (a.opened) st.opened = a.opened;
                return { flow: { go: a.go }, matched: tag(`any[${i}]:${kindOf(a.when)}`) };
              }
            } else if (step3.until && holds(step3.until, 0, r)) return { flow: "next", matched: tag(`until:${kindOf(step3.until)}`) };
            if (r.alert && step3.alert) return { flow: failFlow(step3.alert, step3.id), matched: "alert" };
            if (hold.seen(!!r.botCheck, driver.now())) await driver.showTab?.(t).catch(() => {
            });
          } catch {
          }
        }
      } finally {
        if (hold.held) driver.clearTab?.();
      }
      let code3 = iter === 0 && step3.timeoutFirst ? step3.timeoutFirst : step3.timeout;
      if (step3.timeoutAlt && last2 && last2.hits[altAt]) code3 = step3.timeoutAlt.code;
      if (last2?.botCheck) {
        code3 = "bot-check";
        driver.keepOpen?.(t);
      }
      return { flow: failFlow(code3, step3.id), matched: last2?.botCheck ? "botCheck" : "timeout" };
    }
    async function follow(step3, spec) {
      let t = need();
      const watcher = driver.watch(t);
      const landed = conds([step3.landed]);
      const attempts = step3.retryKeepInTab ? ["new-tab", "kept-in-tab"] : ["new-tab"];
      let opened;
      let child;
      const adoptChild = (id) => {
        if (++opens > lim.tabs) return false;
        driver.adopt(id);
        return true;
      };
      for (const attempt of attempts) {
        await driver.sleep(step3.delayMs ?? 0);
        if (attempt === "kept-in-tab") await driver.keepInTab(t);
        const r = await driver.click(t, spec, CLICK_DENY_SOURCE);
        if (r === "denied") return { flow: failFlow("click-denied", step3.id) };
        if (r === "none") return { flow: failFlow(step3.else ?? "no-open-button", step3.id) };
        const deadline = driver.now() + timing.newTabWaitMs;
        while (driver.now() < deadline) {
          await driver.sleep(timing.pollMs);
          const c = (await watcher.portal())[0];
          if (c != null) {
            child = c;
            opened = "new-tab";
            break;
          }
          try {
            const p = await driver.probe(t, landed);
            if (p && p.hits[0]) {
              opened = attempt === "new-tab" ? "same-tab" : "kept-in-tab";
              break;
            }
          } catch {
          }
        }
        if (opened) break;
      }
      if (!opened) {
        const late = (await watcher.portal())[0];
        if (late != null) {
          child = late;
          opened = "new-tab";
        }
      }
      if (child != null) {
        if (!adoptChild(child)) return { flow: failFlow("plan-failed", step3.id) };
        t = child;
        tab = t;
      }
      if (opened) st.opened = opened;
      return { flow: "next", matched: opened ?? "none" };
    }
    async function exec(step3, iter) {
      switch (step3.do) {
        case "open": {
          const url = inputOf(step3.url);
          if (!hostOk(url, plan.hosts)) return { flow: failFlow("link-rejected", step3.id) };
          if (++opens > lim.tabs) return { flow: failFlow("plan-failed", step3.id) };
          tab = await driver.open(url);
          return { flow: "next" };
        }
        case "wait":
          return wait(step3, iter);
        case "click": {
          const spec = { page: plan.page, selector: step3.selector, clickable: step3.clickable, orText: step3.orText };
          if (step3.follow) return follow(step3, spec);
          await driver.sleep(step3.delayMs ?? 0);
          const r = await driver.click(need(), spec, CLICK_DENY_SOURCE);
          if (r === "denied") return { flow: failFlow("click-denied", step3.id) };
          if (r === "none") return { flow: failFlow(step3.else ?? "ended-early", step3.id) };
          return { flow: "next" };
        }
        case "fill": {
          if (dry) return { flow: "halt", matched: "skipped" };
          const spec = {
            selector: step3.selector,
            submit: step3.submit,
            submitButton: step3.submitButton ?? 'button[type="submit"], input[type="submit"]',
            buttons: step3.buttons ?? "button",
            submitText: step3.submitText ?? "submit|continue|next|view|access"
          };
          const ok = await driver.fill(need(), spec, inputOf(step3.value), CLICK_DENY_SOURCE);
          if (!ok && step3.else) return { flow: failFlow(step3.else, step3.id) };
          await driver.sleep(step3.delayMs ?? 0);
          return { flow: "next" };
        }
        case "read": {
          const spec = { page: plan.page, fields: step3.fields, all: step3.all };
          const notRead = () => ({ flow: failFlow(st.cards ? "ended-early" : "page-timeout", step3.id) });
          if (!step3.parse) {
            const res = await driver.read(need(), spec);
            if (!res) return notRead();
            if (step3.all) {
              vars[step3.into] = res.all;
              return { flow: "next" };
            }
            vars[step3.into] = res.fields;
            return { flow: "next" };
          }
          const deadline = driver.now() + timing.waitMs;
          let lastErr2 = null;
          for (let tries = 0; ; tries++) {
            if (tries) {
              if (driver.now() >= deadline) {
                if (lastErr2) throw lastErr2;
                return { ...notRead(), matched: "not-ready" };
              }
              await driver.sleep(timing.pollMs);
            }
            let res = null;
            try {
              res = await driver.read(need(), spec);
              lastErr2 = null;
            } catch (e) {
              lastErr2 = e;
            }
            if (!res) continue;
            for (const [k, f] of Object.entries(step3.fields ?? {})) {
              const v = res.fields[k];
              if (f.label && v) lastSeen[f.label] = v;
            }
            vars[step3.into] = res.fields;
            const code3 = hook.parse(step3.parse, res.fields, vars, st);
            if (code3 === NOT_READY) continue;
            if (code3) return { flow: failFlow(code3, step3.id) };
            return { flow: "next", ...tries ? { matched: `retry:${tries}` } : {} };
          }
        }
        case "shoot": {
          if (dry) {
            vars[step3.into] = null;
            return { flow: "next", matched: "skipped" };
          }
          vars[step3.into] = await driver.shoot(need(), step3.selector).catch(() => null);
          return { flow: "next" };
        }
        case "post": {
          if (dry) return { flow: "next", matched: "skipped" };
          let body = hook.postBody(step3.to, vars, inputs);
          if (body === void 0) {
            const b = {};
            for (const [k, ref] of Object.entries(step3.body)) {
              const [v, field2] = ref.slice(1).split(".");
              const val = vars[v];
              b[k] = field2 && val && typeof val === "object" ? val[field2] : val;
            }
            body = b;
          }
          let ok = false;
          const path = endpointPath(step3.to);
          try {
            ok = !!path && await driver.post(path, body);
          } catch {
            ok = false;
          }
          if (!ok) return { flow: failFlow(step3.else ?? "save-failed", step3.id) };
          st.saved++;
          hook.afterPost(vars, st);
          return { flow: "next" };
        }
        case "repeat": {
          const max = Math.min(step3.max, lim.repeat);
          for (let i = 0; i < max; i++) {
            const f = await runList(step3.steps, i, false);
            if (f === "break") return { flow: "next" };
            if (f !== "next") return { flow: f };
          }
          return step3.onMax ? { flow: failFlow(step3.onMax, step3.id), matched: "max" } : { flow: "next", matched: "max" };
        }
        case "stopIf": {
          if (step3.when.counterAtEnd) {
            const e = hook.atEnd(vars, st);
            if (e.failure) return { flow: failFlow(e.failure, step3.id), matched: "counterAtEnd" };
            return e.stop ? { flow: "break", matched: "counterAtEnd" } : { flow: "next" };
          }
          const r = await driver.probe(need(), conds([step3.when]));
          return r && holds(step3.when, 0, r) ? { flow: "break", matched: kindOf(step3.when) } : { flow: "next" };
        }
        case "go":
          return { flow: { go: step3.to } };
        case "fail":
          return { flow: failFlow(step3.code, step3.id) };
      }
    }
    async function runList(steps, iter, top) {
      let i = 0;
      while (i < steps.length) {
        const step3 = steps[i];
        cur = step3.id;
        if (++executed > lim.steps) return failFlow("plan-failed", step3.id);
        if (driver.now() - start > lim.runMs) return failFlow("plan-failed", step3.id);
        const t0 = driver.now();
        const r = await exec(step3, iter);
        if (trace.length < MAX_TRACE) trace.push({ stepId: step3.id, ...r.matched ? { matched: r.matched } : {}, ms: driver.now() - t0 });
        const f = r.flow;
        if (f === "next") {
          i++;
          continue;
        }
        if (typeof f === "object" && "go" in f && top) {
          const at = steps.findIndex((s) => s.id === f.go);
          if (at < 0) return failFlow("plan-failed", step3.id);
          i = at;
          continue;
        }
        return f;
      }
      return "next";
    }
    try {
      const f = await runList(plan.steps, 0, true);
      if (typeof f === "object" && "fail" in f) {
        failure = f.fail;
        failedStep = f.step;
      }
      if (!failure && !dry && st.cards >= MAX_CARDS && st.saved < st.total) failure = "ended-early";
    } catch (e) {
      failure = planErrorCode(e);
      failedStep = cur;
    } finally {
      await driver.closeAll().catch(() => {
      });
    }
    const counts = { images: st.images, named: st.named, mismatched: st.mismatched };
    const extra = { runner: `plan v${version}`, ...failedStep ? { step: failedStep } : {}, trace };
    if (dry && !failure) return { status: "done", result: { cards: st.cards, saved: 0, opened: st.opened, ...counts, ...extra, dryRun: true } };
    const base = egiftReport(st.cards, st.saved, failure, st.opened, counts);
    return { status: base.status, result: { ...base.result, ...extra, ...dry ? { dryRun: true } : {} } };
  }

  // src/lib/planPage.ts
  function planProbe(req) {
    const c = req.page;
    const rx3 = (src, flags) => {
      try {
        return src ? new RegExp(src, flags) : null;
      } catch {
        return null;
      }
    };
    const qa = (sel) => {
      try {
        return sel ? Array.from(document.querySelectorAll(sel)) : [];
      } catch {
        return [];
      }
    };
    const text = (document.body?.innerText ?? "").slice(0, 1e5);
    const label = (e) => (e.value || e.textContent || "").trim();
    const clickables = qa(c.clickables);
    const alertRe = rx3(c.alertText, "i");
    const botRe = rx3(c.botCheckText, "i");
    const labelled = (want) => {
      const w = want.trim().toLowerCase();
      if (!w) return null;
      let best = null;
      for (const el of qa(c.labelCells)) {
        const t = (el.textContent ?? "").trim();
        if (t.length <= w.length || t.length > w.length + 100 || !t.toLowerCase().startsWith(w)) continue;
        if (!best || best.contains(el)) best = el;
      }
      if (!best) return null;
      const span = Array.from(best.querySelectorAll("span")).map((s) => (s.textContent ?? "").trim()).find((t) => t && !t.toLowerCase().startsWith(w));
      if (span) return span;
      const rest = (best.textContent ?? "").trim().slice(w.length).trim();
      return rest || null;
    };
    const alert = !!alertRe && qa(c.alert).some((el) => alertRe.test(el.textContent ?? ""));
    const botCheck = qa(c.botCheck).length > 0 || !!botRe && botRe.test(text.slice(0, 5e3));
    const hits = [];
    const labels = [];
    for (const k of req.conds) {
      let hit = false;
      let value = null;
      if (k.exists !== void 0) hit = qa(k.exists).length > 0;
      else if (k.clickable !== void 0) {
        const want = k.clickable.toLowerCase();
        hit = clickables.some((e) => label(e).toLowerCase().includes(want));
      } else if (k.label !== void 0) {
        value = labelled(k.label);
        hit = value != null;
      } else if (k.text !== void 0) {
        const re = rx3(k.text, "i");
        hit = !!re && re.test(text);
      } else if (k.alert) hit = alert;
      hits.push(hit);
      labels.push(value);
    }
    return { hits, labels, alert, botCheck };
  }
  function planClick(spec, deny, click = false) {
    const rx3 = (src, flags) => {
      try {
        return src ? new RegExp(src, flags) : null;
      } catch {
        return null;
      }
    };
    const qa = (sel) => {
      try {
        return sel ? Array.from(document.querySelectorAll(sel)) : [];
      } catch {
        return [];
      }
    };
    const label = (e) => (e.value || e.textContent || "").trim();
    const denyRe = rx3(deny, "i");
    let el = qa(spec.selector)[0] ?? null;
    if (!el && spec.clickable) {
      const want = spec.clickable.toLowerCase();
      el = qa(spec.page.clickables).find((e) => label(e).toLowerCase().includes(want)) ?? null;
    }
    if (!el && spec.orText) {
      const re = rx3(spec.orText, "i");
      if (re) el = qa(spec.page.clickables).find((e) => re.test(label(e))) ?? null;
    }
    if (!el || el.disabled) return { status: "none" };
    if (!denyRe || denyRe.test(label(el)) || denyRe.test(el.getAttribute("aria-label") ?? "")) return { status: "denied" };
    if (click) {
      el.click();
      return { status: "ok" };
    }
    el.scrollIntoView({ block: "center", inline: "center" });
    const r = el.getBoundingClientRect();
    return { status: "ok", x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
  }
  function planFill(spec, value, deny) {
    const pick = (root, sel) => {
      try {
        return root.querySelector(sel);
      } catch {
        return null;
      }
    };
    const input2 = pick(document, spec.selector);
    if (!input2) return false;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    input2.focus();
    setter?.call(input2, value);
    for (const type of ["input", "keyup", "change"]) input2.dispatchEvent(new Event(type, { bubbles: true }));
    input2.blur();
    if (!spec.submit) return true;
    const form = input2.closest("form");
    let re = null;
    try {
      re = new RegExp(spec.submitText, "i");
    } catch {
    }
    let denyRe = null;
    try {
      denyRe = new RegExp(deny, "i");
    } catch {
    }
    const byText = (root) => {
      try {
        return Array.from(root.querySelectorAll(spec.buttons)).find((b) => !!re && re.test(b.textContent ?? "")) ?? null;
      } catch {
        return null;
      }
    };
    const btn = (form && pick(form, spec.submitButton)) ?? pick(document, spec.submitButton) ?? (form && byText(form)) ?? byText(document);
    if (btn) {
      if (!denyRe || denyRe.test((btn.value || btn.textContent || "").trim())) return false;
      btn.click();
    } else form?.requestSubmit();
    return true;
  }
  function planRead(spec) {
    const c = spec.page;
    const qa = (sel) => {
      try {
        return sel ? Array.from(document.querySelectorAll(sel)) : [];
      } catch {
        return [];
      }
    };
    const text = (document.body?.innerText ?? "").slice(0, 1e5);
    const labelled = (want) => {
      const w = want.trim().toLowerCase();
      if (!w) return null;
      let best = null;
      for (const el of qa(c.labelCells)) {
        const t = (el.textContent ?? "").trim();
        if (t.length <= w.length || t.length > w.length + 100 || !t.toLowerCase().startsWith(w)) continue;
        if (!best || best.contains(el)) best = el;
      }
      if (!best) return null;
      const span = Array.from(best.querySelectorAll("span")).map((s) => (s.textContent ?? "").trim()).find((t) => t && !t.toLowerCase().startsWith(w));
      if (span) return span;
      const rest = (best.textContent ?? "").trim().slice(w.length).trim();
      return rest || null;
    };
    const fields = {};
    for (const [name2, f] of Object.entries(spec.fields ?? {})) {
      let v = null;
      if (f.label !== void 0) v = labelled(f.label);
      else if (f.selector !== void 0) {
        const el = qa(f.selector)[0];
        v = el ? ((el === document.body ? el.innerText : el.textContent) ?? "").trim().slice(0, 1e5) || null : null;
      } else if (f.regex !== void 0) {
        let re = null;
        try {
          re = new RegExp(f.regex, "i");
        } catch {
          re = null;
        }
        const m = re ? re.exec(text) : null;
        v = m ? m[1] ?? m[0] : null;
      }
      fields[name2] = v;
    }
    const all = spec.all ? qa(spec.all).map((e) => (e.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 200)).filter(Boolean).slice(0, 60) : [];
    return { fields, all };
  }

  // src/background/planDriver.ts
  var KEEPALIVE_MS4 = 2e4;
  function hostOf2(url) {
    try {
      return url ? new URL(url).hostname.toLowerCase() : "";
    } catch {
      return "";
    }
  }
  function watchNewTabs2(openerId, hosts) {
    const seen = /* @__PURE__ */ new Set();
    const onCreated = (t) => {
      if (t.id != null && t.id !== openerId) seen.add(t.id);
    };
    chrome.tabs.onCreated.addListener(onCreated);
    return {
      stop: () => chrome.tabs.onCreated.removeListener(onCreated),
      async portal() {
        const out = [];
        for (const id of [...seen]) {
          try {
            const t = await chrome.tabs.get(id);
            if (t.openerTabId === openerId || hosts.includes(hostOf2(t.pendingUrl || t.url))) out.push(id);
          } catch {
            seen.delete(id);
          }
        }
        return out;
      }
    };
  }
  function chromeDriver(base, headers, hosts, doFetch = fetch) {
    const keep = setInterval(() => {
      chrome.runtime.getPlatformInfo().catch(() => {
      });
    }, KEEPALIVE_MS4);
    const opened = /* @__PURE__ */ new Set();
    const kept = /* @__PURE__ */ new Set();
    const windows = /* @__PURE__ */ new Map();
    const watchers = [];
    const cameras = /* @__PURE__ */ new Map();
    const run = async (tabId, func, args, world) => {
      const res = await chrome.scripting.executeScript({ target: { tabId }, ...world ? { world } : {}, func, args });
      return res[0]?.result ?? null;
    };
    const isPortalTab = async (tab) => {
      for (const w of watchers) if ((await w.portal().catch(() => [])).includes(tab)) return true;
      return false;
    };
    return {
      async open(url) {
        const page = await openPageWindow(url);
        if (page.tabId == null) {
          await closePageWindow(page);
          throw new Error("no tab id");
        }
        opened.add(page.tabId);
        if (page.windowId != null) windows.set(page.tabId, page.windowId);
        return page.tabId;
      },
      watch(opener) {
        const w = watchNewTabs2(opener, hosts);
        watchers.push(w);
        return w;
      },
      adopt(tabId) {
        opened.add(tabId);
      },
      probe: (tab, req) => run(tab, planProbe, [req]),
      async click(tab, spec, deny) {
        const loc = await run(tab, planClick, [spec, deny, false]);
        if (!loc || loc.status !== "ok") return loc?.status ?? "none";
        if (loc.x != null && loc.y != null && await realClickAt(tab, loc.x, loc.y)) return "ok";
        return (await run(tab, planClick, [spec, deny, true]))?.status ?? "none";
      },
      async fill(tab, spec, value, deny) {
        return !!await run(tab, planFill, [spec, value, deny]);
      },
      read: (tab, spec) => run(tab, planRead, [spec]),
      async shoot(tab, selector) {
        let cam = cameras.get(tab);
        if (!cam) {
          cam = cardCamera(tab);
          cameras.set(tab, cam);
        }
        return cam.shoot(selector);
      },
      async post(path, body) {
        const r = await doFetch(`${base}${path}`, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
        return r.ok;
      },
      async keepInTab(tab) {
        await run(tab, keepInTab, [], "MAIN");
      },
      // Own, adopted and portal tabs alike: bringToFront un-minimizes whichever window the tab sits in if it is minimized.
      async showTab(tab) {
        if (opened.has(tab) || await isPortalTab(tab)) await bringToFront(tab, windows.get(tab));
      },
      clearTab() {
        void clearAttention();
      },
      keepOpen(tab) {
        if (opened.has(tab)) kept.add(tab);
      },
      async closeAll() {
        clearInterval(keep);
        for (const cam of cameras.values()) await cam.close().catch(() => {
        });
        cameras.clear();
        for (const w of watchers) {
          for (const id of await w.portal().catch(() => [])) opened.add(id);
          w.stop();
        }
        for (const id of opened) if (!kept.has(id)) await closePageWindow({ tabId: id, windowId: windows.get(id) });
        opened.clear();
        windows.clear();
      },
      sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
      now: () => Date.now()
    };
  }

  // src/lib/planKey.ts
  var PLAN_PUBLIC_KEY_B64 = "PJSuG/6QfP0Pjw1dmxI4lUNZrfzcWVjg+9SIlc3bnk4=";

  // src/lib/planRemote.ts
  var NEGOTIATION_QUERY = `interp=${INTERPRETER_VERSION}&steps=${STEP_NAMES.join(",")}&caps=${CAPABILITIES.join(",")}`;
  var PLAN_STORAGE_KEY = "remotePlans";
  var PLAN_STATUS_KEY = "remotePlansStatus";
  function chromeStore2() {
    return {
      async get() {
        return (await chrome.storage.local.get(PLAN_STORAGE_KEY))[PLAN_STORAGE_KEY];
      },
      async put(v) {
        await chrome.storage.local.set({ [PLAN_STORAGE_KEY]: v });
      },
      async putStatus(s) {
        await chrome.storage.local.set({ [PLAN_STATUS_KEY]: s });
      }
    };
  }
  function b64ToBytes(s) {
    const bin = atob(s);
    const out = new Uint8Array(new ArrayBuffer(bin.length));
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  async function verifyPlans(plans, sig, deps2 = {}) {
    const keyB64 = deps2.publicKeyB64 ?? PLAN_PUBLIC_KEY_B64;
    if (!keyB64) return { ok: false, code: "no-key" };
    if (typeof sig !== "string" || !sig) return { ok: false, code: "no-sig" };
    if (typeof plans !== "string" || !plans) return { ok: false, code: "invalid" };
    const subtle = deps2.subtle ?? (typeof crypto !== "undefined" ? crypto.subtle : void 0);
    if (!subtle) return { ok: false, code: "no-webcrypto" };
    let good = false;
    try {
      const key = await subtle.importKey("raw", b64ToBytes(keyB64), { name: "Ed25519" }, false, ["verify"]);
      good = await subtle.verify({ name: "Ed25519" }, key, b64ToBytes(sig), new TextEncoder().encode(plans));
    } catch (e) {
      const name2 = e?.name;
      return { ok: false, code: name2 === "NotSupportedError" ? "no-webcrypto" : "bad-sig" };
    }
    if (!good) return { ok: false, code: "bad-sig" };
    let parsed;
    try {
      parsed = JSON.parse(plans);
    } catch {
      return { ok: false, code: "invalid" };
    }
    const v = validatePlanFile(parsed);
    return v.ok ? { ok: true, file: v.file } : { ok: false, code: "invalid" };
  }
  function readStored2(raw) {
    if (!raw || typeof raw !== "object") return null;
    const r = raw;
    if (typeof r.plans !== "string" || typeof r.sig !== "string") return null;
    return { plans: r.plans, sig: r.sig, etag: typeof r.etag === "string" ? r.etag : null, fetchedAt: typeof r.fetchedAt === "number" ? r.fetchedAt : 0 };
  }
  async function verifiedStored(store4, deps2) {
    let raw;
    try {
      raw = await store4.get();
    } catch {
      return null;
    }
    const stored = readStored2(raw);
    if (!stored) return null;
    const v = await verifyPlans(stored.plans, stored.sig, deps2);
    return v.ok ? { file: v.file, stored } : null;
  }
  async function selectPlans(deps2 = {}) {
    const bundled = deps2.bundled === void 0 ? BUNDLED_PLANS : deps2.bundled;
    try {
      const hit = await verifiedStored(deps2.store ?? chromeStore2(), deps2);
      if (hit && (!bundled || hit.file.version >= bundled.version)) return { file: hit.file, source: "remote" };
    } catch {
    }
    return { file: bundled, source: "bundled" };
  }
  async function loadRemotePlans(tracker, deps2 = {}) {
    const store4 = deps2.store ?? chromeStore2();
    const now = deps2.now ?? Date.now;
    const bundled = deps2.bundled === void 0 ? BUNDLED_PLANS : deps2.bundled;
    let code3 = "no-tracker";
    let updated = false;
    try {
      const current = await verifiedStored(store4, deps2);
      const keyB64 = deps2.publicKeyB64 ?? PLAN_PUBLIC_KEY_B64;
      if (!keyB64) {
        code3 = "no-key";
      } else if (tracker) {
        const headers = { ...tracker.headers };
        if (current?.stored.etag) headers["If-None-Match"] = current.stored.etag;
        const res = await (deps2.fetch ?? fetch)(`${tracker.base.replace(/\/$/, "")}/api/extension/plans?${NEGOTIATION_QUERY}`, { headers, cache: "no-store" });
        if (res.status === 304 && current) {
          code3 = "not-modified";
        } else if (!res.ok) {
          code3 = `http-${res.status}`;
        } else {
          let body = null;
          try {
            body = JSON.parse(await res.text());
          } catch {
          }
          const b = body && typeof body === "object" ? body : {};
          const v = await verifyPlans(b.plans, b.sig, deps2);
          if (!v.ok) code3 = v.code;
          else if (v.file.version < Math.max(bundled?.version ?? 0, current?.file.version ?? 0)) code3 = "older";
          else {
            await store4.put({ plans: b.plans, sig: b.sig, etag: res.headers.get("ETag"), fetchedAt: now() });
            code3 = "ok";
            updated = true;
          }
        }
      }
    } catch {
      code3 = "fetch-error";
    }
    const sel = await selectPlans(deps2);
    const out = { source: sel.source, version: sel.file?.version ?? 0, code: code3, updated };
    try {
      await store4.putStatus({ source: out.source, version: out.version, code: code3, ts: now() });
    } catch {
    }
    return out;
  }
  function pickPlan(sel, name2) {
    const f = sel.file;
    const p = f?.plans2?.[name2];
    if (f && p) return { kind: "plan", plan: p, version: f.version };
    const why = f?.unavailable?.[name2];
    if (f && why) return { kind: "unavailable", reason: why };
    return { kind: "unknown" };
  }

  // src/background/egiftPlan.ts
  var PLAN_NAME = "costcoEgift";
  async function runEgiftPlan(base, headers, orderId, opts = {}, doFetch = fetch) {
    const sel = await selectPlans();
    const withPlan = sel.file?.plans[PLAN_NAME] ? sel : { file: BUNDLED_PLANS, source: "bundled" };
    const bundled = withPlan.file;
    const plan = bundled?.plans[PLAN_NAME];
    if (!bundled || !plan) {
      if (opts.dryRun) return { ...egiftReport(0, 0, "plan-failed"), result: { ...egiftReport(0, 0, "plan-failed").result, runner: "plan-invalid" } };
      const r = await runEgiftOrder(base, headers, orderId, doFetch);
      return { status: r.status, result: { ...r.result, runner: "builtin", planFallback: BUNDLED_PLANS_ERROR ? "plan-invalid" : "plan-missing" } };
    }
    if (!claimEgiftRun()) return { ...egiftReport(0, 0, "run-busy"), result: { ...egiftReport(0, 0, "run-busy").result, runner: `plan v${bundled.version}` } };
    try {
      const res = await doFetch(`${base}/api/extension/egift?orderId=${orderId}`, { headers, cache: "no-store" });
      const fail = (c) => ({ status: "failed", result: { ...egiftReport(0, 0, c).result, runner: `plan v${bundled.version}`, trace: [] } });
      if (!res.ok) return fail(`info-http-${res.status}`);
      const info = parseEgiftInfo(await res.json().catch(() => null));
      if (!info) return fail("no-link");
      let trackerHost = "";
      try {
        trackerHost = new URL(base).hostname.toLowerCase();
      } catch {
      }
      if (plan.hosts.some((h) => onTrackerSite(h, trackerHost))) return fail("link-rejected");
      if (!isAllowedEgiftLink(info.link, plan.hosts)) return fail("link-rejected");
      const driver = chromeDriver(base, headers, plan.hosts, doFetch);
      return await runPlan(PLAN_NAME, plan, bundled.version, driver, { link: info.link, email: info.email, orderId }, opts);
    } finally {
      releaseEgiftRun();
    }
  }

  // src/lib/plan2Page.ts
  function p2Probe(cond3, hosts) {
    if (!hosts.includes((location.hostname ?? "").toLowerCase())) return false;
    const rx3 = (src) => {
      try {
        return new RegExp(src, "i");
      } catch {
        return null;
      }
    };
    const qa = (sel) => {
      try {
        return Array.from(document.querySelectorAll(sel));
      } catch {
        return [];
      }
    };
    if (cond3.exists !== void 0) return qa(cond3.exists).length > 0;
    if (cond3.count) {
      const n = qa(cond3.count.selector).length;
      return (cond3.count.min == null || n >= cond3.count.min) && (cond3.count.max == null || n <= cond3.count.max);
    }
    if (cond3.text !== void 0) {
      const re = rx3(cond3.text);
      return !!re && re.test((document.body?.innerText ?? "").slice(0, 1e5));
    }
    if (cond3.url !== void 0) {
      const re = rx3(cond3.url);
      return !!re && re.test(location.href);
    }
    if (cond3.title !== void 0) {
      const re = rx3(cond3.title);
      return !!re && re.test(document.title ?? "");
    }
    if (cond3.clickable !== void 0) {
      const want = cond3.clickable.toLowerCase();
      return qa('button, a, [role="button"], input[type="button"], input[type="submit"], summary').some((e) => (e.value || e.textContent || "").trim().toLowerCase().includes(want));
    }
    return false;
  }
  function p2Click(spec, deny, click, hosts) {
    if (!hosts.includes((location.hostname ?? "").toLowerCase())) return { status: "none" };
    const rx3 = (src) => {
      try {
        return src ? new RegExp(src, "i") : null;
      } catch {
        return null;
      }
    };
    const qa = (sel) => {
      try {
        return sel ? Array.from(document.querySelectorAll(sel)) : [];
      } catch {
        return [];
      }
    };
    const label = (e) => (e.value || e.textContent || "").trim();
    const nameOf = (e) => {
      const parts2 = [];
      let n = 0;
      const add = (t) => {
        if (t) {
          parts2.push(t);
          n += t.length;
        }
      };
      const walk = (x2, depth) => {
        if (depth > 25 || n > 4e3) return;
        if (x2.nodeType === 3) {
          add(x2.textContent);
          return;
        }
        if (x2.nodeType !== 1) return;
        const el2 = x2;
        for (const a of ["aria-label", "title", "alt", "value"]) add(el2.getAttribute(a));
        const iv = el2.value;
        if (typeof iv === "string") add(iv);
        const sr = el2.shadowRoot;
        if (sr) for (const c of Array.from(sr.childNodes)) walk(c, depth + 1);
        for (const c of Array.from(el2.childNodes)) walk(c, depth + 1);
      };
      walk(e, 0);
      for (const id of (e.getAttribute("aria-labelledby") ?? "").split(/\s+/)) {
        const t = id ? document.getElementById(id) : null;
        if (t) walk(t, 0);
      }
      return parts2.join(" ").replace(/\s+/g, " ").trim();
    };
    const CLICKABLE = 'button, a[href], [role="button"], input[type="button"], input[type="submit"], input[type="image"], input[type="reset"], summary, [onclick]';
    const denyRe = rx3(deny);
    const all = qa('button, a, [role="button"], input[type="button"], input[type="submit"], summary');
    let el = qa(spec.selector)[0] ?? null;
    if (!el && spec.clickable) {
      const want = spec.clickable.toLowerCase();
      el = all.find((e) => label(e).toLowerCase().includes(want)) ?? null;
    }
    if (!el && spec.orText) {
      const re = rx3(spec.orText);
      if (re) el = all.find((e) => re.test(label(e))) ?? null;
    }
    if (!el && spec.text) {
      const re = rx3(spec.text);
      if (re) el = qa('button, a, [role="button"], div, span').find((e) => e.children.length === 0 && re.test((e.textContent || "").trim())) ?? null;
    }
    if (!el || el.disabled) return { status: "none" };
    if (!denyRe) return { status: "denied" };
    const bad3 = (e) => {
      if (!e) return false;
      const t = nameOf(e);
      return !t || denyRe.test(t);
    };
    if (bad3(el) || bad3(el.closest(CLICKABLE))) return { status: "denied" };
    const target = el;
    const about = () => {
      let hrefHost;
      try {
        const a = target.closest("a[href]");
        if (a) hrefHost = new URL(a.href, location.href).hostname.toLowerCase();
      } catch {
      }
      return { tag: (target.tagName ?? "").toLowerCase(), ...hrefHost ? { hrefHost } : {} };
    };
    if (click) {
      el.click();
      return { status: "ok", ...about() };
    }
    el.scrollIntoView({ block: "center", inline: "center" });
    const r = el.getBoundingClientRect();
    const x = Math.round(r.left + r.width / 2);
    const y = Math.round(r.top + r.height / 2);
    if (typeof document.elementFromPoint === "function") {
      let hit = document.elementFromPoint(x, y);
      for (let i = 0; hit && i < 10; i++) {
        const sr = hit.shadowRoot;
        const inner = sr && typeof sr.elementFromPoint === "function" ? sr.elementFromPoint(x, y) : null;
        if (!inner || inner === hit) break;
        hit = inner;
      }
      if (!hit) return { status: "none" };
      const hitClick = hit.closest(CLICKABLE);
      if (bad3(hit) || bad3(hitClick)) return { status: "denied" };
      const inside = (outer, inner) => {
        let n = inner;
        for (let i = 0; n && i < 200; i++) {
          if (n === outer) return true;
          n = n.parentNode ?? n.host ?? null;
        }
        return false;
      };
      if (!inside(el, hit) && !(hitClick && inside(el, hitClick))) return { status: "none" };
    }
    return { status: "ok", x, y, ...about() };
  }
  function p2Fill(selector, value, submit, deny, hosts) {
    if (!hosts.includes((location.hostname ?? "").toLowerCase())) return "none";
    let input2 = null;
    try {
      input2 = document.querySelector(selector);
    } catch {
      input2 = null;
    }
    if (!input2) return "none";
    const type = (input2.getAttribute("type") ?? "").toLowerCase();
    const ac = (input2.getAttribute("autocomplete") ?? "").toLowerCase();
    const nm = `${input2.getAttribute("name") ?? ""} ${input2.id ?? ""}`.toLowerCase();
    if (type === "password" || /(^|\s)cc-/.test(ac) || /(card.?n(um|o)|cc.?num|cvv|cvc|cvn|security.?code|verification.?(num|code)|credit.?card|card.?(ver|code|exp|holder))/.test(nm)) return "denied";
    let denyRe = null;
    try {
      denyRe = new RegExp(deny, "i");
    } catch {
      denyRe = null;
    }
    const form = input2.closest("form");
    const nameOf = (e) => {
      const parts2 = [];
      let n = 0;
      const add = (t) => {
        if (t) {
          parts2.push(t);
          n += t.length;
        }
      };
      const walk = (x, depth) => {
        if (depth > 25 || n > 4e3) return;
        if (x.nodeType === 3) {
          add(x.textContent);
          return;
        }
        if (x.nodeType !== 1) return;
        const el = x;
        for (const a of ["aria-label", "title", "alt", "value"]) add(el.getAttribute(a));
        const iv = el.value;
        if (typeof iv === "string") add(iv);
        const sr = el.shadowRoot;
        if (sr) for (const c of Array.from(sr.childNodes)) walk(c, depth + 1);
        for (const c of Array.from(el.childNodes)) walk(c, depth + 1);
      };
      walk(e, 0);
      for (const id of (e.getAttribute("aria-labelledby") ?? "").split(/\s+/)) {
        const t = id ? document.getElementById(id) : null;
        if (t) walk(t, 0);
      }
      return parts2.join(" ").replace(/\s+/g, " ").trim();
    };
    if (submit && form) {
      if (!denyRe) return "denied";
      const subs = Array.from(form.querySelectorAll('button, input[type="submit"], input[type="image"]')).filter((b) => b.tagName === "INPUT" || ["", "submit"].includes((b.getAttribute("type") ?? "").toLowerCase()));
      for (const b of subs) {
        const t = nameOf(b);
        if (!t || denyRe.test(t)) return "denied";
      }
      if (!subs.length) {
        let action = form.getAttribute("action") ?? "";
        try {
          action = decodeURIComponent(action);
        } catch {
        }
        const t = `${nameOf(form)} ${form.id ?? ""} ${form.getAttribute("name") ?? ""} ${action}`.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[-_/.=&?:+%]+/g, " ");
        if (denyRe.test(t)) return "denied";
      }
    }
    const proto = input2.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    input2.focus();
    if (setter) setter.call(input2, value);
    else input2.value = value;
    for (const t of ["input", "keyup", "change"]) input2.dispatchEvent(new Event(t, { bubbles: true }));
    input2.blur();
    if (!submit) return "ok";
    const btn = form?.querySelector('button[type="submit"], input[type="submit"], button:not([type])');
    if (btn) btn.click();
    else form?.requestSubmit();
    return "ok";
  }
  function p2Select(selector, value, hosts) {
    if (!hosts.includes((location.hostname ?? "").toLowerCase())) return false;
    let el = null;
    try {
      el = document.querySelector(selector);
    } catch {
      el = null;
    }
    if (!el || el.tagName !== "SELECT") return false;
    const want = value.trim().toLowerCase();
    const opt = Array.from(el.options).find((o) => o.value.toLowerCase() === want || (o.textContent ?? "").trim().toLowerCase() === want);
    if (!opt) return false;
    for (const o of Array.from(el.options)) o.selected = o === opt;
    try {
      el.value = opt.value;
    } catch {
    }
    for (const t of ["input", "change"]) el.dispatchEvent(new Event(t, { bubbles: true }));
    return true;
  }
  function p2Key(key, selector, hosts) {
    if (!hosts.includes((location.hostname ?? "").toLowerCase())) return false;
    let el = null;
    try {
      el = selector ? document.querySelector(selector) : document.activeElement ?? document.body;
    } catch {
      el = null;
    }
    if (!el) return false;
    const k = key === "Space" ? " " : key;
    for (const type of ["keydown", "keypress", "keyup"]) el.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true }));
    return true;
  }
  function p2Scroll(to, hosts) {
    if (!hosts.includes((location.hostname ?? "").toLowerCase())) return false;
    if (to === "top") {
      window.scrollTo(0, 0);
      return true;
    }
    if (to === "bottom") {
      window.scrollTo(0, document.documentElement.scrollHeight);
      return true;
    }
    let el = null;
    try {
      el = document.querySelector(to);
    } catch {
      el = null;
    }
    if (!el) return false;
    el.scrollIntoView({ block: "center" });
    return true;
  }
  function p2Read(spec, hosts) {
    if (!hosts.includes((location.hostname ?? "").toLowerCase())) return null;
    const qa = (root, sel) => {
      try {
        return Array.from(root.querySelectorAll(sel));
      } catch {
        return [];
      }
    };
    if (spec.url) return location.href;
    const pageText2 = (document.body?.innerText ?? "").slice(0, 1e5);
    const secret = (e) => {
      const t = (e.getAttribute("type") ?? "").toLowerCase();
      const ac = (e.getAttribute("autocomplete") ?? "").toLowerCase();
      const nm = `${e.getAttribute("name") ?? ""} ${e.id ?? ""}`.toLowerCase();
      return t === "password" || /(^|\s)cc-/.test(ac) || /(card.?n(um|o)|cc.?num|cvv|cvc|cvn|security.?code|verification.?(num|code)|credit.?card|card.?(ver|code|exp|holder))/.test(nm);
    };
    const one = (f, root) => {
      let base;
      if (f.selector !== void 0) {
        const el = qa(root ?? document, f.selector)[0] ?? (root && root.matches?.(f.selector) ? root : void 0);
        if (!el) return null;
        const a = f.attr ?? "text";
        if (a === "text") base = (el.innerText ?? el.textContent ?? "").trim();
        else if (a === "href" || a === "src") base = (el[a] || el.getAttribute(a)) ?? null;
        else if (a === "value") base = secret(el) ? null : el.value ?? el.getAttribute("value");
        else base = el.getAttribute(a);
      } else if (root) {
        const a = f.attr;
        if (a === "value" && secret(root)) return null;
        base = a && a !== "text" ? a === "href" || a === "src" ? root[a] || root.getAttribute(a) : root.getAttribute(a) : (root.innerText ?? root.textContent ?? "").trim();
      } else base = pageText2;
      if (base == null) return null;
      if (f.regex !== void 0) {
        let re = null;
        try {
          re = new RegExp(f.regex, "i");
        } catch {
          re = null;
        }
        const m = re ? re.exec(base) : null;
        base = m ? m[f.group ?? (m.length > 1 ? 1 : 0)] ?? null : null;
        if (base == null) return null;
      }
      base = base.trim().slice(0, 1e5);
      return base || null;
    };
    const fieldsOf = (fields, root) => {
      const out = {};
      for (const [k, f] of Object.entries(fields)) out[k] = one(f, root);
      return out;
    };
    if (spec.list) {
      return qa(document, spec.list.selector).slice(0, spec.list.max).map((row) => fieldsOf(spec.list.fields, row));
    }
    return fieldsOf(spec.fields ?? {}, null);
  }
  function p2FindImage(spec, hosts) {
    if (!hosts.includes((location.hostname ?? "").toLowerCase())) return null;
    const rx3 = (src2) => {
      try {
        return src2 ? new RegExp(src2, "i") : null;
      } catch {
        return null;
      }
    };
    let imgs = [];
    try {
      imgs = spec.selector ? Array.from(document.querySelectorAll(spec.selector)) : Array.from(document.querySelectorAll("img"));
    } catch {
      imgs = [];
    }
    const altRe = rx3(spec.altRx);
    const srcRe = rx3(spec.srcRx);
    const el = imgs.find((i) => {
      if (i.tagName !== "IMG") return false;
      const alt = (i.getAttribute("alt") ?? "").trim();
      if (spec.alt !== void 0 && alt.toLowerCase() !== spec.alt.toLowerCase()) return false;
      if (altRe && !altRe.test(alt)) return false;
      const src2 = i.currentSrc || i.src || i.getAttribute("src") || "";
      if (!src2) return false;
      return !srcRe || srcRe.test(src2);
    });
    if (!el) return null;
    const src = el.currentSrc || el.src || el.getAttribute("src") || "";
    const m = /^data:image\/(?:png|jpeg|gif|webp);base64,([A-Za-z0-9+/=]+)$/.exec(src);
    if (m) return { b64: m[1] };
    return /^https:\/\//.test(src) ? { url: src } : null;
  }
  function p2MarkEnd(start, ends, hosts) {
    if (!hosts.includes((location.hostname ?? "").toLowerCase())) return "no-start";
    for (const e of Array.from(document.querySelectorAll("[data-rt-end]"))) e.removeAttribute("data-rt-end");
    try {
      if (!document.querySelector(start)) return "no-start";
    } catch {
      return "no-start";
    }
    if (!ends.length) return "ok";
    const norm = (t) => t.replace(/\s+/g, "");
    const leaves = () => Array.from(document.body.querySelectorAll("*")).filter((e) => !e.children.length);
    let best = null;
    const consider = (el) => {
      if (el && (!best || el.getBoundingClientRect().bottom > best.getBoundingClientRect().bottom)) best = el;
    };
    for (const e of ends) {
      if (e.selector !== void 0) {
        try {
          consider(document.querySelector(e.selector));
        } catch {
        }
      } else if (e.text !== void 0) {
        const want = norm(e.text);
        if (want) {
          for (const el of leaves()) if (norm(el.textContent || "") === want) consider(el);
        }
      } else if (e.label !== void 0) {
        const want = e.label.trim().toLowerCase();
        for (const el of leaves()) {
          const t = (el.textContent || "").trim();
          if (!want || !t.toLowerCase().startsWith(want)) continue;
          const parent = el.parentElement;
          const pt = (parent?.innerText || "").trim();
          consider(t.length <= want.length + 2 && parent && parent !== document.body && pt.length > t.length && pt.length < 400 ? parent : el);
        }
      }
    }
    if (!best) return "no-end";
    best.setAttribute("data-rt-end", "1");
    return "ok";
  }

  // src/lib/plan2Net.ts
  async function readCapped(r, maxBytes) {
    const declared = Number(r.headers.get("content-length") ?? 0);
    if (declared > maxBytes) {
      try {
        await r.body?.cancel();
      } catch {
      }
      return { bytes: new Uint8Array(0), tooBig: true };
    }
    if (!r.body) {
      const all = new Uint8Array(await r.arrayBuffer());
      return all.length > maxBytes ? { bytes: all.subarray(0, maxBytes + 1), tooBig: true } : { bytes: all, tooBig: false };
    }
    const reader = r.body.getReader();
    const chunks = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      chunks.push(value);
      if (total > maxBytes) {
        try {
          await reader.cancel();
        } catch {
        }
        break;
      }
    }
    const out = new Uint8Array(total);
    let at = 0;
    for (const c of chunks) {
      out.set(c, at);
      at += c.byteLength;
    }
    return total > maxBytes ? { bytes: out.subarray(0, maxBytes + 1), tooBig: true } : { bytes: out, tooBig: false };
  }
  function toB64(b) {
    let s = "";
    for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
    return btoa(s);
  }
  async function fetchBytesChecked(f, url, credentials, maxBytes, hosts, trackerHost) {
    try {
      const r = await f(url, { credentials: credentials ? "include" : "omit", redirect: "follow" });
      if (!r.ok) return null;
      if (!urlOnHosts(r.url || url, hosts, trackerHost)) {
        try {
          await r.body?.cancel();
        } catch {
        }
        return null;
      }
      const got = await readCapped(r, maxBytes);
      return got.tooBig ? null : toB64(got.bytes);
    } catch {
      return null;
    }
  }
  async function fetchDataChecked(f, url, method, headers, body, maxBytes, hosts, trackerHost) {
    try {
      const r = await f(url, { method, headers, body, credentials: "include", redirect: method === "POST" ? "manual" : "follow" });
      if (r.type === "opaqueredirect" || method === "POST" && r.status >= 300 && r.status < 400) {
        try {
          await r.body?.cancel();
        } catch {
        }
        return null;
      }
      if (!urlOnHosts(r.url || url, hosts, trackerHost)) {
        try {
          await r.body?.cancel();
        } catch {
        }
        return null;
      }
      const got = await readCapped(r, maxBytes);
      return { status: r.status, text: new TextDecoder().decode(got.bytes), ...got.tooBig ? { tooBig: true } : {} };
    } catch {
      return null;
    }
  }
  function downloadMatches(d, hosts, trackerHost, sinceMs) {
    const url = d.finalUrl || d.url || "";
    if (!urlOnHosts(url, hosts, trackerHost)) return false;
    const t = d.startTime ? Date.parse(d.startTime) : NaN;
    return Number.isNaN(t) ? true : t >= sinceMs - 2e3;
  }

  // src/lib/returnLabel.ts
  var MAX_PARTS = 6;
  var MAX_PART_BYTES = 5 * 1024 * 1024;
  var MAX_PAGE_PDF_BYTES = 15 * 1024 * 1024;
  var RMA = /^[A-Za-z0-9]{6,40}$/;
  var LABEL_PATH = /^\/spr\/returns\/label\/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
  var UPS = /\b1Z[0-9A-Z]{16}\b/;
  var ALT_ROLE = {
    "return mailing label": "label",
    "return authorization slip": "slip",
    "hazmat label": "hazmat",
    "qr code label": "qr"
  };
  var ROLE_HOST = {
    label: "www.amazon.com",
    slip: "trans-rmabarcode-images-na.s3.amazonaws.com",
    hazmat: "transportation-hazmat-images.s3.amazonaws.com",
    qr: "trans-qrcode-images-na.s3.amazonaws.com"
  };
  var IMAGE_HOSTS = Object.values(ROLE_HOST);
  function roleForAlt(alt) {
    return ALT_ROLE[alt.replace(/\s+/g, " ").trim().toLowerCase()] ?? null;
  }
  function validateLabelUrl(labelUrl, rmaId) {
    if (typeof rmaId !== "string" || !RMA.test(rmaId)) return { ok: false, error: "bad rmaId" };
    if (typeof labelUrl !== "string") return { ok: false, error: "bad labelUrl" };
    let u;
    try {
      u = new URL(labelUrl);
    } catch {
      return { ok: false, error: "bad labelUrl" };
    }
    if (u.protocol !== "https:" || u.hostname !== "www.amazon.com" || u.port || u.username || u.password) return { ok: false, error: "labelUrl host not allowed" };
    if (!LABEL_PATH.test(u.pathname)) return { ok: false, error: "labelUrl path not allowed" };
    const ids = u.searchParams.getAll("rmaId");
    if (ids.length !== 1 || !RMA.test(ids[0]) || ids[0] !== rmaId) return { ok: false, error: "labelUrl rmaId mismatch" };
    return { ok: true };
  }
  function parseReturnLabelPayload(raw) {
    let p;
    try {
      p = raw ? JSON.parse(raw) : null;
    } catch {
      p = null;
    }
    if (!p || typeof p !== "object") return { error: "bad payload" };
    if (p.store !== "amazon") return { error: "store not supported" };
    if (typeof p.orderId !== "number" || !Number.isInteger(p.orderId) || p.orderId <= 0) return { error: "bad orderId" };
    const v = validateLabelUrl(p.labelUrl, p.rmaId);
    if (!v.ok) return { error: v.error };
    return { orderId: p.orderId, rmaId: p.rmaId, labelUrl: p.labelUrl };
  }
  function imageAllowed(role, src) {
    let u;
    try {
      u = new URL(src);
    } catch {
      return false;
    }
    if (u.protocol !== "https:" || u.hostname !== ROLE_HOST[role] || u.port || u.username || u.password) return false;
    if (role === "label") return /^\/documents\/download\/[A-Za-z0-9._-]+\/ShipperLabel$/.test(u.pathname);
    return u.pathname.length > 1;
  }
  function pickImages(imgs) {
    const out = {};
    for (const i of imgs) {
      const role = roleForAlt(String(i?.alt ?? ""));
      if (!role || out[role]) continue;
      const src = String(i?.src ?? "");
      if (imageAllowed(role, src)) out[role] = src;
    }
    return out;
  }
  function pageFormat(found) {
    if (found.label) return "label";
    return found.qr ? "qr" : "none";
  }
  function hasImageMagic(b) {
    if (b.length >= 6 && b[0] === 71 && b[1] === 73 && b[2] === 70 && b[3] === 56 && (b[4] === 55 || b[4] === 57) && b[5] === 97) return true;
    if (b.length >= 8 && b[0] === 137 && b[1] === 80 && b[2] === 78 && b[3] === 71 && b[4] === 13 && b[5] === 10 && b[6] === 26 && b[7] === 10) return true;
    return b.length >= 3 && b[0] === 255 && b[1] === 216 && b[2] === 255;
  }
  function checkPart(b) {
    if (b.length === 0 || b.length > MAX_PART_BYTES) return { ok: false, error: "bad size" };
    if (!hasImageMagic(b)) return { ok: false, error: "not an image" };
    return { ok: true };
  }
  function checkPagePdf(b64) {
    if (typeof b64 !== "string" || b64.length < 8) return { ok: false, error: "bad size" };
    if (b64.length > Math.ceil(MAX_PAGE_PDF_BYTES / 3) * 4) return { ok: false, error: "bad size" };
    let head;
    try {
      head = atob(b64.slice(0, 8));
    } catch {
      return { ok: false, error: "not a pdf" };
    }
    return head.startsWith("%PDF-") ? { ok: true } : { ok: false, error: "not a pdf" };
  }
  function toBase64(b) {
    let s = "";
    for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
    return btoa(s);
  }
  function findReturnTracking(text) {
    return UPS.exec(text)?.[0];
  }
  function buildReturnLabelBody(plan, parts2, returnTracking) {
    return {
      orderId: plan.orderId,
      store: "amazon",
      rmaId: plan.rmaId,
      ...returnTracking ? { returnTracking } : {},
      parts: parts2.slice(0, MAX_PARTS).map((p) => ({ role: p.role, data: p.data }))
    };
  }
  function parseReturnLabelAnswer(status, body) {
    const b = body ?? {};
    if (status >= 200 && status < 300 && b.ok === true) {
      return { status: "done", result: { saved: b.saved === true, ...b.attachmentId != null ? { attachmentId: b.attachmentId } : {}, ...typeof b.reason === "string" ? { reason: b.reason.slice(0, 100) } : {} } };
    }
    const why = typeof b.error === "string" ? `: ${b.error.slice(0, 80)}` : "";
    return { status: "failed", error: `tracker answered ${status}${why}` };
  }

  // src/background/pagePdf.ts
  var PRINT_TIMEOUT_MS = 2e4;
  var sleep5 = (ms) => new Promise((r) => setTimeout(r, ms));
  function pdfAvailable() {
    return typeof chrome.debugger?.attach === "function";
  }
  async function printPagePdf(tabId) {
    if (!pdfAvailable()) return null;
    const target = { tabId };
    let attached = false;
    try {
      await chrome.debugger.attach(target, "1.3");
      attached = true;
      await sleep5(500);
      const r = await Promise.race([
        chrome.debugger.sendCommand(target, "Page.printToPDF", { printBackground: true }),
        sleep5(PRINT_TIMEOUT_MS).then(() => "timeout")
      ]);
      if (r === "timeout") return null;
      const data = r?.data;
      return checkPagePdf(data).ok ? data : null;
    } catch {
      return null;
    } finally {
      if (attached) await chrome.debugger.detach(target).catch(() => {
      });
    }
  }

  // src/lib/planGate.ts
  var held = false;
  function claimPlanRun() {
    if (held) return false;
    held = true;
    return true;
  }
  function releasePlanRun() {
    held = false;
  }
  function planRunHeld() {
    return held;
  }

  // src/background/plan2Driver.ts
  var KEEPALIVE_MS5 = 2e4;
  var PAGES_KEY = "planRunPages";
  async function closeOrphanPlanPages() {
    if (planRunHeld()) return;
    try {
      const rec = await recalledPages(PAGES_KEY);
      if (!Array.isArray(rec) || planRunHeld()) return;
      for (const r of rec.slice(0, 20)) await closePageWindow(asPage(r));
      await forgetPages(PAGES_KEY);
    } catch {
    }
  }
  function chromeDriver2(base, headers, doFetch = fetch, hosts = [], trackerHost = "") {
    const keep = setInterval(() => {
      chrome.runtime.getPlatformInfo().catch(() => {
      });
    }, KEEPALIVE_MS5);
    const opened = /* @__PURE__ */ new Set();
    const windows = /* @__PURE__ */ new Map();
    const record = () => rememberPages(PAGES_KEY, [...opened].map((tabId) => ({ tabId, windowId: windows.get(tabId) })));
    const spawned = [];
    const unclaimed = [];
    const events = [];
    const born = /* @__PURE__ */ new Set();
    let clicked = "";
    const hostIn = (u) => {
      try {
        return new URL(u ?? "").hostname.toLowerCase() || "blank";
      } catch {
        return "blank";
      }
    };
    const note = (e) => {
      if (events[events.length - 1] !== e && events.length < 12) events.push(e);
    };
    const onTab = (t) => {
      if (t.id == null) return;
      born.add(t.id);
      note(`c:${hostIn(t.pendingUrl || t.url)}`);
      if (t.openerTabId != null && opened.has(t.openerTabId)) {
        opened.add(t.id);
        spawned.push({ id: t.id, opener: t.openerTabId, at: Date.now() });
        void record();
      } else unclaimed.push({ id: t.id, at: Date.now() });
    };
    const onUpdated = (id, info) => {
      if (info.url && born.has(id)) note(`u:${hostIn(info.url)}`);
    };
    const cams = /* @__PURE__ */ new Map();
    const shown = /* @__PURE__ */ new Map();
    try {
      chrome.tabs.onCreated?.addListener(onTab);
      chrome.tabs.onUpdated?.addListener(onUpdated);
    } catch {
    }
    const net = fetch;
    const run = async (tabId, func, args, allFrames = false) => {
      const res = await chrome.scripting.executeScript({ target: { tabId, ...allFrames ? { allFrames: true } : {} }, func, args: [...args, hosts] });
      return res.map((r) => r.result).filter((r) => r != null);
    };
    const one = async (tabId, func, args) => (await run(tabId, func, args))[0] ?? null;
    return {
      async open(url) {
        const page = await openPageWindow(url);
        if (page.tabId == null) {
          await closePageWindow(page);
          throw new Error("no tab id");
        }
        opened.add(page.tabId);
        if (page.windowId != null) windows.set(page.tabId, page.windowId);
        await record();
        return page.tabId;
      },
      async navigate(tab, url) {
        await chrome.tabs.update(tab, { url });
      },
      async host(tab) {
        try {
          return new URL((await chrome.tabs.get(tab)).url ?? "").hostname.toLowerCase();
        } catch {
          return "";
        }
      },
      tabCount: () => opened.size,
      async show(tab) {
        try {
          const t = await chrome.tabs.get(tab);
          const win = await chrome.windows.get(t.windowId).catch(() => null);
          await bringToFront(tab, windows.get(tab) ?? t.windowId);
          shown.set(tab, { windowId: t.windowId, wasMinimized: win?.state === "minimized" });
          await chrome.action?.setBadgeText?.({ text: "!" }).catch(() => {
          });
        } catch {
        }
      },
      async hide(tab) {
        const s = shown.get(tab);
        shown.delete(tab);
        void clearAttention();
        await chrome.action?.setBadgeText?.({ text: "" }).catch(() => {
        });
        if (s?.wasMinimized) await chrome.windows.update(s.windowId, { state: "minimized" }).catch(() => {
        });
      },
      notes() {
        let v = "?";
        try {
          v = chrome.runtime.getManifest().version;
        } catch {
        }
        return `v${v} click=${clicked || "none"} tabs=${events.join(",") || "none"}`;
      },
      async followTab(opener, since, waitMs2) {
        const hostOf3 = async (id) => {
          try {
            return new URL((await chrome.tabs.get(id)).url ?? "").hostname.toLowerCase();
          } catch {
            return "";
          }
        };
        for (const end = Date.now() + waitMs2; ; await new Promise((r) => setTimeout(r, 250))) {
          const hit = spawned.find((s) => s.opener === opener && s.at >= since && opened.has(s.id));
          if (hit) return hit.id;
          for (const u of unclaimed.filter((x) => x.at >= since && !opened.has(x.id))) {
            const t = await chrome.tabs.get(u.id).catch(() => null);
            let h = "";
            try {
              h = new URL(t?.pendingUrl || t?.url || "").hostname.toLowerCase();
            } catch {
            }
            const own = t != null && [...windows.values()].includes(t.windowId);
            if (t && hosts.includes(h) && (own || h !== await hostOf3(opener))) {
              opened.add(u.id);
              if (own) windows.set(u.id, t.windowId);
              void record();
              return u.id;
            }
          }
          if (Date.now() >= end) return null;
        }
      },
      async shoot(tab, spec) {
        const marked = await one(tab, p2MarkEnd, [spec.selector, spec.to]);
        if (marked !== "ok") return marked === "no-end" ? "no-end" : null;
        let cam = cams.get(tab);
        if (!cam) {
          cam = cardCamera(tab);
          cams.set(tab, cam);
        }
        const b64 = await cam.shoot(spec.selector, spec.to.length ? "[data-rt-end]" : void 0);
        await one(tab, p2MarkEnd, [spec.selector, []]).catch(() => {
        });
        return b64 ? { b64 } : null;
      },
      async probe(tab, cond3, allFrames) {
        return (await run(tab, p2Probe, [cond3], allFrames)).some(Boolean);
      },
      async click(tab, spec, deny) {
        events.length = 0;
        const loc = await run(tab, p2Click, [spec, deny, false], spec.allFrames === true);
        const hit = loc.find((r) => r.status === "ok");
        clicked = hit ? `${hit.tag ?? "?"}${hit.hrefHost ? ">" + hit.hrefHost : ""}` : "";
        if (!hit) return loc.some((r) => r.status === "denied") ? "denied" : "none";
        let how = "dom:frame";
        if (!spec.allFrames && hit.x != null && hit.y != null) {
          if (spec.follow) await this.show?.(tab);
          const { x, y } = hit;
          if (await realClickAt(tab, x, y) || spec.follow && await realClickAt(tab, x, y)) {
            clicked += "/real";
            return "ok";
          }
          how = `dom:${realClickError().slice(0, 60)}`;
        }
        clicked += `/${how}`;
        const again = await run(tab, p2Click, [spec, deny, true], spec.allFrames === true);
        return again.some((r) => r.status === "ok") ? "ok" : "none";
      },
      async fill(tab, selector, value, submit, deny) {
        return await one(tab, p2Fill, [selector, value, submit, deny]) ?? "none";
      },
      async select(tab, selector, value) {
        return !!await one(tab, p2Select, [selector, value]);
      },
      async key(tab, key, selector) {
        return !!await one(tab, p2Key, [key, selector ?? null]);
      },
      async scroll(tab, to) {
        return !!await one(tab, p2Scroll, [to]);
      },
      async read(tab, spec, allFrames) {
        const rs = await run(tab, p2Read, [spec], allFrames);
        return rs.length ? mergeReads(spec, rs) : null;
      },
      findImage: (tab, spec) => one(tab, p2FindImage, [spec]),
      fetchBytes: (_tab, url, credentials, maxBytes, allowed) => fetchBytesChecked(net, url, credentials, maxBytes, allowed, trackerHost),
      pdf: (tab) => printPagePdf(tab),
      async captureDownload(tab, spec, deny, timeoutMs) {
        if (!chrome.downloads?.onCreated) return "nodownload";
        let item = null;
        const since = Date.now();
        const onCreated = (d) => {
          if (!item && downloadMatches(d, hosts, trackerHost, since)) item = d;
        };
        chrome.downloads.onCreated.addListener(onCreated);
        try {
          const loc = await run(tab, p2Click, [spec, deny, false]);
          const hit = loc[0];
          if (!hit || hit.status === "none") return "none";
          if (hit.status === "denied") return "denied";
          if (!(hit.x != null && hit.y != null && await realClickAt(tab, hit.x, hit.y))) await run(tab, p2Click, [spec, deny, true]);
          const until = Date.now() + timeoutMs;
          while (!item && Date.now() < until) await new Promise((r) => setTimeout(r, 200));
          const got = item;
          if (!got) return "nodownload";
          await chrome.downloads.cancel(got.id).catch(() => {
          });
          await chrome.downloads.erase({ id: got.id }).catch(() => {
          });
          return { url: got.finalUrl || got.url };
        } finally {
          chrome.downloads.onCreated.removeListener(onCreated);
        }
      },
      fetchData: (_tab, url, method, hdrs, body, maxBytes, allowed) => fetchDataChecked(net, url, method, hdrs, body, maxBytes, allowed, trackerHost),
      async post(path, body) {
        const r = await doFetch(`${base}${path}`, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
        return r.ok;
      },
      async closeAll() {
        clearInterval(keep);
        try {
          chrome.tabs.onCreated?.removeListener(onTab);
          chrome.tabs.onUpdated?.removeListener(onUpdated);
        } catch {
        }
        for (const cam of cams.values()) await cam.close().catch(() => {
        });
        cams.clear();
        for (const id of [...shown.keys()]) await this.hide?.(id);
        for (const id of opened) {
          await detachRealClick(id);
          await closePageWindow({ tabId: id, windowId: windows.get(id) });
        }
        opened.clear();
        windows.clear();
        await forgetPages(PAGES_KEY);
      },
      sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
      now: () => Date.now()
    };
  }

  // src/lib/pollLoop.ts
  function createPollLoop(poll, maxRounds = 50) {
    let busy = false;
    return async () => {
      if (busy) return;
      busy = true;
      try {
        for (let i = 0; i < maxRounds && await poll() > 0; i++) ;
      } finally {
        busy = false;
      }
    };
  }

  // src/lib/plan2Run.ts
  var truthy = (v) => v != null && v !== "" && v !== false && v !== 0 && !(Array.isArray(v) && v.length === 0);
  var b64Bytes = (b) => Math.floor(b.length * 3 / 4) - (b.endsWith("==") ? 2 : b.endsWith("=") ? 1 : 0);
  function sniffB64(b) {
    try {
      const bin = atob(b.slice(0, 32).replace(/[^A-Za-z0-9+/]/g, "").slice(0, 24));
      return sniffFile(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
    } catch {
      return null;
    }
  }
  async function runPlan2(name2, plan, version, driver, rawInputs, opts = {}) {
    const lim = effectiveLimits2(plan);
    const deny = clickDenySource(plan.deny);
    const vars = { ...rawInputs };
    const origin = {};
    const inputNames = new Set(Object.keys(plan.inputs));
    const files = {};
    const trace = [];
    const start = driver.now();
    let tab = null;
    let tabs2 = 0;
    let executed = 0;
    let posted = 0;
    let failure = null;
    let diag;
    let late = null;
    const fail = (step3, code3, detail = "") => ({ fail: code3, detail, step: step3 });
    const FOLLOW_MS = 3e4;
    const elseCode = (s, dflt) => typeof s.else === "string" ? s.else : dflt;
    const need = () => {
      if (tab == null) throw new Error("no tab");
      return tab;
    };
    function resolve(s) {
      const origins = [];
      const touch = (ref) => {
        const o = origin[ref.split(".")[0]];
        if (o) origins.push(...o);
      };
      const whole = wholeRef(s);
      if (whole) {
        const v = lookupPath(vars, whole);
        touch(whole);
        return v === void 0 ? null : { value: v, origins };
      }
      let bad3 = false;
      const out = s.replace(/\{([A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)*)\}/g, (_m, ref) => {
        const v = lookupPath(vars, ref);
        touch(ref);
        if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return String(v);
        bad3 = true;
        return "";
      });
      return bad3 ? null : { value: out, origins };
    }
    const text = (s) => {
      const r = resolve(s);
      return r && typeof r.value === "string" ? r.value : r && (typeof r.value === "number" || typeof r.value === "boolean") ? String(r.value) : null;
    };
    function urlFor(s, extraHosts) {
      const r = resolve(s);
      if (!r || typeof r.value !== "string") return null;
      const hosts = extraHosts ?? plan.hosts;
      if (!urlOnHosts(r.value, hosts, opts.trackerHost)) return null;
      const host = new URL(r.value).hostname.toLowerCase();
      if (r.origins.some((o) => !sameSite(o, host))) return null;
      return { url: r.value, host };
    }
    async function evalCond(c, allFrames = false) {
      if (c.any) {
        for (const x of c.any) if (await evalCond(x, allFrames)) return true;
        return false;
      }
      if (c.all) {
        for (const x of c.all) if (!await evalCond(x, allFrames)) return false;
        return true;
      }
      if (c.not) return !await evalCond(c.not, allFrames);
      if (c.var !== void 0) return truthy(lookupPath(vars, c.var));
      return driver.probe(need(), c, allFrames);
    }
    async function fileFrom(step3, b64, maxBytes) {
      if (!b64) return "missing";
      if (b64Bytes(b64) > maxBytes) return "bad";
      const sn = sniffB64(b64);
      const formats2 = step3.formats ?? ["png", "jpg", "gif", "webp", "pdf"];
      if (!sn || !formats2.includes(sn.format)) return "bad";
      return { mime: sn.mime, b64, format: sn.format };
    }
    async function exec(step3) {
      if (++executed > lim.steps) return fail(step3, "too-many-steps");
      if (driver.now() - start > lim.runMs) return fail(step3, "run-timeout");
      if (driver.tabCount && driver.tabCount() > lim.tabs) return fail(step3, "too-many-tabs");
      trace.push(step3.id);
      const optional = step3.optional === true;
      const miss = (dflt, detail) => optional ? "next" : fail(step3, elseCode(step3, dflt), detail);
      switch (step3.do) {
        case "open": {
          if ((driver.tabCount ? driver.tabCount() : tabs2) >= lim.tabs) return fail(step3, "too-many-tabs");
          const u = urlFor(step3.url);
          if (!u) return fail(step3, "url-not-allowed", "url is not on a plan host");
          if (urlDenied(u.url, plan.deny)) return fail(step3, "url-denied", "the url is on the deny list");
          tab = await driver.open(u.url);
          tabs2++;
          return "next";
        }
        case "navigate": {
          const u = urlFor(step3.url);
          if (!u) return fail(step3, "url-not-allowed", "url is not on a plan host");
          if (urlDenied(u.url, plan.deny)) return fail(step3, "url-denied", "the url is on the deny list");
          await driver.navigate(need(), u.url);
          return "next";
        }
        case "wait": {
          const timeout = step3.timeoutMs ?? 4e4;
          const poll = step3.pollMs ?? 1500;
          const t0 = driver.now();
          const until = t0 + timeout;
          const showAt = t0 + (step3.showAfterMs ?? 2e4);
          let shown = false;
          try {
            while (true) {
              await driver.sleep(poll);
              if (late && driver.followTab) {
                const n = await driver.followTab(late.from, late.since, 0).catch(() => null);
                if (n != null) {
                  tab = n;
                  tabs2++;
                  late = null;
                }
              }
              try {
                if (await evalCond(step3.until)) return "next";
              } catch {
              }
              if (driver.now() >= until) return step3.optional === true ? "next" : fail(step3, elseCode(step3, "wait-timeout"), tab != null ? `on ${await driver.host(tab).catch(() => "")}` : "");
              if (step3.show === true && !shown && driver.now() >= showAt && tab != null) {
                shown = true;
                await driver.show?.(tab).catch(() => {
                });
              }
            }
          } finally {
            late = null;
            if (shown && tab != null) await driver.hide?.(tab).catch(() => {
            });
          }
        }
        case "pause": {
          await driver.sleep(Math.round(step3.minMs + Math.random() * (step3.maxMs - step3.minMs)));
          return "next";
        }
        case "click": {
          const from = need();
          if (step3.front === true) await driver.show?.(from).catch(() => {
          });
          if (step3.delayMs) await driver.sleep(step3.delayMs);
          const since = driver.now();
          late = null;
          const r = await driver.click(from, { selector: step3.selector, clickable: step3.clickable, orText: step3.orText, text: step3.text, allFrames: step3.allFrames, follow: step3.follow }, deny);
          if (r === "ok") {
            if (step3.follow === true && driver.followTab) {
              const next = await driver.followTab(from, since, FOLLOW_MS).catch(() => null);
              if (next != null) {
                tab = next;
                tabs2++;
              } else late = { from, since };
            }
            return "next";
          }
          if (r === "denied") return fail(step3, "click-denied", "the control is on the deny list");
          return miss("click-not-found", "no matching control");
        }
        case "fill": {
          const v = text(step3.value);
          if (v == null) return fail(step3, "bad-value", "value did not resolve");
          const r = await driver.fill(need(), step3.selector, v, step3.submit === true, deny);
          if (r === "ok") return "next";
          if (r === "denied") return fail(step3, "fill-denied", "password and payment fields are never filled");
          return fail(step3, elseCode(step3, "field-not-found"), "no matching field");
        }
        case "select": {
          const v = text(step3.value);
          if (v == null) return fail(step3, "bad-value", "value did not resolve");
          return await driver.select(need(), step3.selector, v) ? "next" : fail(step3, elseCode(step3, "option-not-found"), "no matching option");
        }
        case "key":
          return await driver.key(need(), step3.key, step3.selector) ? "next" : fail(step3, elseCode(step3, "field-not-found"), "no element for the key");
        case "scroll":
          await driver.scroll(need(), step3.to);
          return "next";
        case "read": {
          const spec = { fields: step3.fields, list: step3.list, url: step3.url };
          const got = await driver.read(need(), spec, step3.allFrames === true);
          const value = got ?? (step3.list ? [] : null);
          const empty = value == null || Array.isArray(value) && !value.length || typeof value === "object" && !Array.isArray(value) && Object.values(value).every((x) => x == null);
          if (empty && step3.required === true) return fail(step3, elseCode(step3, "read-empty"), "nothing matched");
          if (inputNames.has(step3.into)) return fail(step3, "name-clash", "a step may not write an input name");
          vars[step3.into] = value;
          origin[step3.into] = [await driver.host(need())];
          return "next";
        }
        case "image": {
          const hosts = step3.hosts?.map((h) => h.toLowerCase()) ?? plan.hosts;
          const max = Math.min(step3.maxBytes ?? DEFAULT_IMAGE_BYTES, PLAN2_CAPS.fileBytes);
          const found = await driver.findImage(need(), { selector: step3.selector, alt: step3.alt, altRx: step3.altRx, srcRx: step3.srcRx });
          if (!found) return miss("image-not-found", "no matching image");
          let b64;
          if ("b64" in found) b64 = found.b64;
          else {
            if (!urlOnHosts(found.url, hosts, opts.trackerHost)) return miss("image-host", "image is not on an allowed host");
            const ih = new URL(found.url).hostname.toLowerCase();
            b64 = await driver.fetchBytes(need(), found.url, sameSite(ih, await driver.host(need())), max, hosts);
          }
          const f = await fileFrom(step3, b64, max);
          if (f === "missing") return miss("image-not-found", "image could not be fetched");
          if (f === "bad") return miss("image-invalid", "image failed the type or size check");
          if (inputNames.has(step3.into)) return fail(step3, "name-clash", "a step may not write an input name");
          files[step3.into] = f;
          vars[step3.into] = { file: step3.into, format: f.format, bytes: b64Bytes(f.b64) };
          return "next";
        }
        case "shoot": {
          const max = Math.min(step3.maxBytes ?? DEFAULT_IMAGE_BYTES, PLAN2_CAPS.fileBytes);
          const to = [];
          for (const e of step3.to ?? []) {
            if (e.text === void 0) {
              to.push(e);
              continue;
            }
            const t = text(e.text);
            if (t == null) return fail(step3, "bad-value", "an end value did not resolve");
            to.push({ text: t });
          }
          if (!driver.shoot) return miss("shoot-unavailable", "this driver cannot take a photo");
          const got = await driver.shoot(need(), { selector: step3.selector ?? "body", to });
          if (got === "no-end") return miss("shoot-end-not-found", "no element to end the photo at");
          if (!got) return miss("shoot-failed", "the photo could not be taken");
          const f = await fileFrom({ ...step3, formats: ["jpg"] }, got.b64, max);
          if (typeof f === "string") return miss("shoot-invalid", "the photo failed the type or size check");
          if (inputNames.has(step3.into)) return fail(step3, "name-clash", "a step may not write an input name");
          files[step3.into] = f;
          vars[step3.into] = { file: step3.into, format: f.format, bytes: b64Bytes(f.b64) };
          return "next";
        }
        case "pdf": {
          const max = Math.min(step3.maxBytes ?? PLAN2_CAPS.fileBytes, PLAN2_CAPS.fileBytes);
          const b64 = await driver.pdf(need());
          const f = await fileFrom({ ...step3, formats: ["pdf"] }, b64, max);
          if (typeof f === "string") return miss(f === "bad" ? "pdf-invalid" : "pdf-unavailable", "the page could not be printed to a valid PDF");
          if (inputNames.has(step3.into)) return fail(step3, "name-clash", "a step may not write an input name");
          files[step3.into] = f;
          vars[step3.into] = { file: step3.into, format: "pdf", bytes: b64Bytes(f.b64) };
          return "next";
        }
        case "download": {
          const max = Math.min(step3.maxBytes ?? PLAN2_CAPS.fileBytes, PLAN2_CAPS.fileBytes);
          const hosts = step3.hosts?.map((h) => h.toLowerCase()) ?? plan.hosts;
          const r = await driver.captureDownload(need(), { selector: step3.selector, clickable: step3.clickable, orText: step3.orText }, deny, step3.timeoutMs ?? 2e4);
          if (r === "denied") return fail(step3, "click-denied", "the control is on the deny list");
          if (r === "none") return miss("click-not-found", "no matching control");
          if (r === "nodownload") return miss("download-not-started", "the page started no download");
          if (!urlOnHosts(r.url, hosts, opts.trackerHost)) return miss("download-host", "download is not on an allowed host");
          const dh = new URL(r.url).hostname.toLowerCase();
          const b64 = await driver.fetchBytes(need(), r.url, sameSite(dh, await driver.host(need())), max, hosts);
          const f = await fileFrom(step3, b64, max);
          if (f === "missing") return miss("download-failed", "the file could not be fetched");
          if (f === "bad") return miss("download-invalid", "the file failed the type or size check");
          if (inputNames.has(step3.into)) return fail(step3, "name-clash", "a step may not write an input name");
          files[step3.into] = f;
          vars[step3.into] = { file: step3.into, format: f.format, bytes: b64Bytes(f.b64) };
          return "next";
        }
        case "fetch": {
          const u = urlFor(step3.url);
          if (!u) return fail(step3, "url-not-allowed", "url is not on a plan host, or carries a value from another site");
          let body;
          if (step3.body !== void 0) {
            const subst = (v) => {
              if (typeof v === "string") {
                const r = resolve(v);
                if (!r) throw new Error("unresolved");
                if (r.origins.some((o) => !sameSite(o, u.host))) throw new Error("taint");
                return r.value;
              }
              if (Array.isArray(v)) return v.map(subst);
              if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, subst(x)]));
              return v;
            };
            try {
              body = JSON.stringify(subst(step3.body));
            } catch (e) {
              return fail(step3, e.message === "taint" ? "taint" : "bad-value", "body did not resolve or carried a value from another site");
            }
          }
          const method = step3.method === "POST" ? "POST" : "GET";
          const headers = { ...body ? { "Content-Type": "application/json" } : {}, ...step3.headers ?? {} };
          if (urlDenied(u.url, plan.deny)) return fail(step3, "url-denied", "the url is on the deny list");
          if (body !== void 0 && (body.length > PLAN2_CAPS.fetchBody || textDenied(body, plan.deny))) return fail(step3, "body-denied", "the body is too big or on the deny list");
          const res = await driver.fetchData(tab, u.url, method, headers, body, PLAN2_CAPS.fetchBytes, plan.hosts);
          if (!res) return fail(step3, elseCode(step3, "fetch-failed"), "request failed");
          if (res.status < 200 || res.status >= 300) return fail(step3, elseCode(step3, "fetch-failed"), `status ${res.status}`);
          if (res.tooBig || res.text.length > PLAN2_CAPS.fetchBytes) return fail(step3, "fetch-too-big");
          let out = res.text;
          if (step3.as !== "text") {
            let parsed;
            try {
              parsed = JSON.parse(res.text);
            } catch {
              return fail(step3, elseCode(step3, "fetch-not-json"), "response is not JSON");
            }
            out = parsed;
            if (step3.pick) {
              const picked = {};
              for (const [k, p] of Object.entries(step3.pick)) picked[k] = lookupPath({ r: parsed }, `r.${p}`) ?? null;
              out = picked;
            }
          }
          if (inputNames.has(step3.into)) return fail(step3, "name-clash", "a step may not write an input name");
          vars[step3.into] = out;
          origin[step3.into] = [u.host];
          return "next";
        }
        case "set": {
          const v = step3.value;
          if (typeof v === "string") {
            const r = resolve(v);
            if (!r) return fail(step3, "bad-value", "value did not resolve");
            if (inputNames.has(step3.into)) return fail(step3, "name-clash", "a step may not write an input name");
            vars[step3.into] = r.value;
            if (r.origins.length) origin[step3.into] = [...new Set(r.origins)];
            else delete origin[step3.into];
          } else {
            if (inputNames.has(step3.into)) return fail(step3, "name-clash", "a step may not write an input name");
            vars[step3.into] = v;
            delete origin[step3.into];
          }
          return "next";
        }
        case "if": {
          const hit = await evalCond(step3.when);
          return runBlock(hit ? step3.then : step3.else ?? []);
        }
        case "each": {
          const src = lookupPath(vars, step3.in);
          const list2 = Array.isArray(src) ? src.slice(0, Math.min(step3.max, PLAN2_CAPS.each)) : [];
          const o = origin[step3.in.split(".")[0]];
          if (inputNames.has(step3.as)) return fail(step3, "name-clash", "a step may not write an input name");
          for (const item of list2) {
            vars[step3.as] = item;
            if (o) origin[step3.as] = o;
            else delete origin[step3.as];
            const f = await runBlock(step3.steps);
            if (f === "break") break;
            if (f !== "next") return f;
          }
          return "next";
        }
        case "break":
          return "break";
        case "stop":
          return "stop";
        case "post": {
          const to = step3.to;
          const path = endpointPath(to);
          if (!path) return fail(step3, "bad-endpoint", "the post target is not an endpoint name");
          let data = {};
          if (step3.data !== void 0) {
            const subst = (v) => {
              if (typeof v === "string") {
                const r = resolve(v);
                if (!r) throw new Error("unresolved");
                return r.value;
              }
              if (Array.isArray(v)) return v.map(subst);
              if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, subst(x)]));
              return v;
            };
            try {
              data = subst(step3.data);
            } catch {
              return fail(step3, "bad-value", "data did not resolve");
            }
            if (JSON.stringify(data).length > PLAN2_CAPS.postData) return fail(step3, "post-too-big", "data is too big");
          }
          let body = data;
          if (to === "result") {
            const out = [];
            let total = 0;
            for (const f of step3.files ?? []) {
              const file = files[f.from];
              if (!file) continue;
              total += file.b64.length;
              out.push({ role: f.role, mime: file.mime, b64: file.b64 });
            }
            if (total > PLAN2_CAPS.postBytes) return fail(step3, "post-too-big");
            body = { commandId: opts.commandId ?? null, plan: name2, planVersion: version, data, files: out };
          }
          const ok = await driver.post(path, body).catch(() => false);
          if (!ok) return fail(step3, elseCode(step3, "post-failed"), "the tracker did not accept the result");
          posted++;
          return "next";
        }
        case "fail":
          return fail(step3, step3.code, "the plan ended with a failure");
      }
      return fail(step3, "unknown-step");
    }
    async function runBlock(steps) {
      for (const s of steps) {
        let f;
        try {
          f = await exec(s);
        } catch {
          f = fail(s, "plan-error", "the step threw");
        }
        if (f !== "next") return f;
      }
      return "next";
    }
    const flow = await runBlock(plan.steps);
    if (typeof flow === "object") {
      failure = { plan: name2, planVersion: version, stepId: flow.step.id, stepType: String(flow.step.do), code: flow.fail, detail: [flow.detail, driver.notes?.()].filter(Boolean).join(" | ") };
      if (tab != null && driver.diag) {
        try {
          diag = await driver.diag(tab);
        } catch {
        }
      }
    }
    await driver.closeAll().catch(() => {
    });
    const result = { runner: "plan2", plan: name2, planVersion: version, interpreter: INTERPRETER_VERSION, steps: executed, trace: trace.slice(-200), posted, ...failure ? { failure } : {}, ...diag !== void 0 ? { diag } : {} };
    return { status: failure ? "failed" : "done", result };
  }

  // src/background/plan2Command.ts
  var claimPlan2Run = claimPlanRun;
  var releasePlan2Run = releasePlanRun;
  async function lookupPlan(name2) {
    const got = pickPlan(await selectPlans(), name2);
    if (got.kind === "plan") return { kind: "plan", name: name2, plan: got.plan, version: got.version };
    if (got.kind === "unavailable") return { kind: "unavailable", name: name2, reason: got.reason };
    return { kind: "unknown", name: name2 };
  }
  async function mappedPlanFor(type, payload) {
    const sel = await selectPlans();
    const name2 = sel.file?.commands?.[type];
    if (!name2) return null;
    const found = await lookupPlan(name2);
    if (found.kind !== "plan") return null;
    let p = null;
    try {
      p = payload ? JSON.parse(payload) : null;
    } catch {
      return null;
    }
    return checkInputs(found.plan, p).ok ? name2 : null;
  }
  async function runPlanCommand(base, headers, name2, inputs, commandId, doFetch = fetch, claimed = false) {
    const failed = (error) => ({ status: "failed", result: { error, plan: name2, interpreter: INTERPRETER_VERSION } });
    if (!claimed && !claimPlanRun()) return failed("run-busy");
    try {
      if (!/^[A-Za-z][A-Za-z0-9_-]{0,47}$/.test(name2)) return failed("bad plan name");
      const found = await lookupPlan(name2);
      if (found.kind === "unknown") return failed("unknown plan");
      if (found.kind === "unavailable") return failed(/^needs /.test(found.reason) ? `extension too old for plan ${name2}` : `plan ${name2} is unavailable: ${found.reason}`.slice(0, 200));
      let trackerHost = "";
      try {
        trackerHost = new URL(base).hostname.toLowerCase();
      } catch {
      }
      const chk = checkInputs(found.plan, inputs, trackerHost);
      if (!chk.ok) return failed(chk.detail);
      const rep = await runPlan2(name2, found.plan, found.version, chromeDriver2(base, headers, doFetch, found.plan.hosts, trackerHost), chk.values, { commandId, trackerHost });
      const f = rep.result.failure;
      return { status: rep.status, result: rep.status === "done" ? { ...rep.result } : { error: f ? `${f.code} at ${f.stepId}` : "failed", ...rep.result } };
    } catch {
      return failed("error");
    } finally {
      if (!claimed) releasePlanRun();
    }
  }

  // src/lib/trackCommand.ts
  var AMAZON_ORDER2 = /^\d{3}-\d{7}-\d{7}$/;
  function trackCommandPlan(payloadJson, settingsUserId, runActive) {
    if (runActive) return { action: "wait" };
    let p = null;
    try {
      p = payloadJson ? JSON.parse(payloadJson) : null;
    } catch {
      p = null;
    }
    if (!p || !Array.isArray(p.orderNumbers)) return { action: "fail", error: "bad payload" };
    if (p.userId != null && String(p.userId) !== String(settingsUserId ?? "")) {
      return { action: "fail", error: `orders belong to user ${String(p.userId)}, this extension is user ${String(settingsUserId ?? "unset")}` };
    }
    const orders = [...new Set(p.orderNumbers.map((o) => String(o).trim()).filter((o) => AMAZON_ORDER2.test(o)))];
    if (!orders.length) return { action: "fail", error: "no Amazon order numbers" };
    return { action: "run", orders };
  }

  // src/background/returnLabelRun.ts
  var POLL_MS2 = 1500;
  var WAIT_MS2 = 3e4;
  var KEEPALIVE_MS6 = 2e4;
  var sleep6 = (ms) => new Promise((r) => setTimeout(r, ms));
  var running3 = false;
  function returnLabelRunActive() {
    return running3;
  }
  function readPage2() {
    const imgs = Array.from(document.images).map((i) => ({ alt: i.alt || "", src: i.currentSrc || i.src || "" }));
    return { imgs, text: (document.body?.innerText ?? "").slice(0, 1e5) };
  }
  async function fetchBytes(role, src) {
    const res = await fetch(src, { credentials: role === "label" ? "include" : "omit", redirect: "follow" });
    if (!res.ok) throw new Error(`${role} http ${res.status}`);
    if (res.url && !imageAllowed(role, res.url)) throw new Error(`${role} redirected off-host`);
    const len = Number(res.headers.get("content-length") ?? 0);
    if (len > MAX_PART_BYTES) throw new Error(`${role} too large`);
    const bytes = new Uint8Array(await res.arrayBuffer());
    const ok = checkPart(bytes);
    if (!ok.ok) throw new Error(`${role} ${ok.error}`);
    return bytes;
  }
  async function runReturnLabel(base, headers, plan) {
    if (running3) return { status: "failed", error: "another return label run is active" };
    running3 = true;
    const keep = setInterval(() => {
      chrome.runtime.getPlatformInfo().catch(() => {
      });
    }, KEEPALIVE_MS6);
    let tabId;
    let page;
    try {
      page = await openPageWindow(plan.labelUrl);
      tabId = page.tabId;
      if (tabId == null) return { status: "failed", error: "tab failed to open" };
      let found = {};
      let text = "";
      const deadline = Date.now() + WAIT_MS2;
      while (Date.now() < deadline) {
        await sleep6(POLL_MS2);
        try {
          const r2 = (await chrome.scripting.executeScript({ target: { tabId }, func: readPage2 }))[0]?.result;
          if (!r2) continue;
          found = pickImages(r2.imgs);
          text = r2.text;
          if (pageFormat(found) !== "none") break;
        } catch {
        }
      }
      const format = pageFormat(found);
      if (format === "none") {
        let signedOut = false;
        try {
          signedOut = /\/ap\/signin|\/ax\/claim/.test((await chrome.tabs.get(tabId)).url ?? "");
        } catch {
        }
        return { status: "failed", error: signedOut ? "signed out of Amazon" : "label image not found" };
      }
      const parts2 = [];
      let pagePdf;
      if (format === "qr") {
        try {
          parts2.push({ role: "qr", data: toBase64(await fetchBytes("qr", found.qr)) });
        } catch (e) {
          return { status: "failed", error: String(e instanceof Error ? e.message : "qr fetch failed").slice(0, 60) };
        }
        const pdf = await printPagePdf(tabId);
        pagePdf = pdf != null;
        if (pdf) parts2.push({ role: "page", data: pdf });
      }
      for (const role of format === "qr" ? [] : ["label", "slip", "hazmat"]) {
        const src = found[role];
        if (!src) {
          if (role === "label") return { status: "failed", error: "label image not found" };
          continue;
        }
        try {
          parts2.push({ role, data: toBase64(await fetchBytes(role, src)) });
        } catch (e) {
          if (role === "label") return { status: "failed", error: String(e instanceof Error ? e.message : "label fetch failed").slice(0, 60) };
          console.log("[return-label] skipped", role);
        }
      }
      console.log("[return-label] parts", parts2.map((p) => p.role).join(","));
      const body = buildReturnLabelBody(plan, parts2, findReturnTracking(text));
      const r = await fetch(`${base}/api/extension/return-label`, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
      let answer = null;
      try {
        answer = await r.json();
      } catch {
      }
      const report = parseReturnLabelAnswer(r.status, answer);
      return report.status === "done" ? { status: "done", result: { ...report.result, parts: parts2.length, ...format === "qr" ? { format: "qr", pagePdf, ...pagePdf ? {} : { note: "page PDF skipped" } } : {} } } : report;
    } catch (e) {
      return { status: "failed", error: `error ${e instanceof Error && e.name ? e.name : typeof e}`.slice(0, 60) };
    } finally {
      clearInterval(keep);
      running3 = false;
      if (page) await closePageWindow(page);
    }
  }

  // src/lib/browserTarget.ts
  function extensionBrowser(extensionBaseUrl) {
    return extensionBaseUrl.startsWith("moz-extension://") ? "firefox" : "chrome";
  }

  // src/lib/costcoPage.ts
  var COSTCO_DOMAIN = "costco.com";
  var HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,100}$/;
  function parseHeaderTemplate(src) {
    if (!src) return null;
    let raw;
    try {
      raw = JSON.parse(src);
    } catch {
      return null;
    }
    if (!Array.isArray(raw) || raw.length === 0 || raw.length > 30) return null;
    const out = [];
    for (const pair of raw) {
      if (!Array.isArray(pair) || pair.length !== 2) return null;
      const [name2, value] = pair;
      if (typeof name2 !== "string" || typeof value !== "string" || !HEADER_NAME.test(name2) || value.length > 500 || /[\r\n]/.test(value)) return null;
      out.push([name2, value]);
    }
    return out;
  }
  function costcoGraphqlRequest(S3) {
    const headers = parseHeaderTemplate(S3.labels.graphqlHeaders) ?? parseHeaderTemplate(BUNDLED_SCRAPE_CONFIG.sites.costco?.labels.graphqlHeaders) ?? [];
    return { url: S3.url("graphql", COSTCO_DOMAIN), headers };
  }
  function inPageCostcoGraphql(url, headers, token, clientId, body) {
    return new Promise((resolve) => {
      if (!url) {
        resolve({ ok: false, status: 0, text: "no GraphQL address" });
        return;
      }
      const xhr = new XMLHttpRequest();
      xhr.open("POST", url);
      let uuid = "";
      const fill = (v) => v.replace(/\{(token|clientId|uuid)\}/g, (_m, k) => {
        if (k === "token") return token;
        if (k === "clientId") return clientId;
        if (!uuid) uuid = crypto.randomUUID();
        return uuid;
      });
      for (const [name2, value] of headers) xhr.setRequestHeader(name2, fill(value));
      xhr.onload = () => resolve({ ok: xhr.status < 400, status: xhr.status, text: xhr.responseText });
      xhr.onerror = () => resolve({ ok: false, status: 0, text: "network error" });
      xhr.send(body);
    });
  }
  function dateFilterOptions(S3) {
    return {
      selector: S3.selectors.dateFilter ?? "",
      optionPattern: S3.regex("dateFilterOption").source,
      waitMs: S3.timeoutsMs.dateFilterWaitMs ?? 8e3,
      pollMs: Math.max(1, S3.timeoutsMs.dateFilterPollMs ?? 200),
      pauseMs: S3.timeoutsMs.dateFilterPauseMs ?? 400
    };
  }
  async function inPageCycleDateFilter(sinceDate, o) {
    const MONTHS = {
      january: 0,
      february: 1,
      march: 2,
      april: 3,
      may: 4,
      june: 5,
      july: 6,
      august: 7,
      september: 8,
      october: 9,
      november: 10,
      december: 11
    };
    const since = new Date(sinceDate);
    let sel = null;
    let optionRe;
    try {
      sel = document.querySelector(o.selector);
      optionRe = new RegExp(o.optionPattern);
    } catch {
      console.log("[CST-MAIN] bad date filter config");
      return 0;
    }
    if (!sel || !sel.options) {
      console.log("[CST-MAIN] date select not found");
      return 0;
    }
    let clicked = 0;
    for (let i = 1; i < sel.options.length; i++) {
      const text = sel.options[i].text.trim();
      const m = text.match(optionRe);
      if (!m) continue;
      const year = parseInt(m[1]);
      const endMonthIdx = MONTHS[(m[3] ?? "").toLowerCase()];
      if (endMonthIdx === void 0) continue;
      const periodEnd = new Date(year, endMonthIdx + 1, 0);
      if (periodEnd < since) break;
      const before = window.__costcoAllOrders;
      const beforeLen = before?.length ?? 0;
      sel.value = sel.options[i].value || text;
      sel.dispatchEvent(new Event("change", { bubbles: true }));
      console.log("[CST-MAIN] selected date period:", text);
      clicked++;
      await new Promise((resolve) => {
        let waited = 0;
        const interval = setInterval(() => {
          waited += o.pollMs;
          const current = window.__costcoAllOrders;
          if ((current?.length ?? 0) > beforeLen || waited >= o.waitMs) {
            clearInterval(interval);
            resolve();
          }
        }, o.pollMs);
      });
      await new Promise((r) => setTimeout(r, o.pauseMs));
    }
    console.log("[CST-MAIN] date cycling done, clicked", clicked, "periods");
    return clicked;
  }

  // src/lib/costcoCommand.ts
  var S = () => getScrape("costco");
  var COSTCO_SIGN_IN_MESSAGE = "Costco sign-in needed - sign in to costco.com in this browser";
  var MAX_DETAIL_ORDERS = 25;
  var costcoAppId = () => S().labels.appId ?? "";
  var isSkipped = (status, X = S()) => X.regex("skipStatus").test(String(status ?? "").toLowerCase());
  var isDigitalCarrier = (carrier, X = S()) => X.regex("digitalCarrier").test(String(carrier ?? "").toLowerCase());
  function costcoOrderUrl(orderNumber, X = S()) {
    return X.url("orderDetail", COSTCO_DOMAIN, { orderNumber });
  }
  function isSignInUrl(url) {
    return S().regex("signInUrl", "i").test(String(url ?? ""));
  }
  function isCostcoUrl(url) {
    return /^https:\/\/([a-z0-9-]+\.)*costco\.com(\/|$)/i.test(String(url ?? ""));
  }
  function orderCommandPlan(payloadJson, settingsUserId) {
    let p = null;
    try {
      p = payloadJson ? JSON.parse(payloadJson) : null;
    } catch {
      p = null;
    }
    if (!p || !Array.isArray(p.orderNumbers)) return { action: "fail", error: "bad payload" };
    const mine = String(settingsUserId ?? "").trim();
    if (mine && p.userId != null && String(p.userId) !== mine) {
      return { action: "fail", error: `orders belong to user ${String(p.userId)}, this extension is user ${mine}` };
    }
    const orderNumbers = [...new Set(p.orderNumbers.map((o) => String(o ?? "").replace(/\D/g, "")).filter(Boolean))].slice(0, MAX_DETAIL_ORDERS);
    if (!orderNumbers.length) return { action: "fail", error: "no order numbers" };
    return { action: "run", orderNumbers };
  }
  function costcoCardLast4(payments) {
    const notACard = S().regex("notACard", "i");
    const cards = (payments ?? []).filter((p) => p && !p.isGOMPayment && !notACard.test(String(p.paymentType ?? ""))).map((p) => ({ raw: String(p.cardNumber ?? ""), charged: Number(p.totalCharged) || 0 })).filter((c) => /^\d{4}$/.test(c.raw) || /^[*xX•\s-]+\d{4}$/.test(c.raw)).map((c) => ({ last4: c.raw.slice(-4), charged: c.charged }));
    if (!cards.length) return void 0;
    cards.sort((a, b) => b.charged - a.charged);
    return cards[0].last4;
  }
  function costcoShipAddress(shipTos) {
    const s = (shipTos ?? []).find((x) => x && !x.isShipToWarehouse && String(x.line1 ?? "").trim());
    if (!s) return "";
    const t = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
    const name2 = [t(s.firstName), t(s.lastName)].filter(Boolean).join(" ");
    const cityLine = [t(s.city) && `${t(s.city)},`, t(s.state), t(s.postalCode)].filter(Boolean).join(" ").replace(/,$/, "");
    return [name2, t(s.line1), t(s.line2), t(s.line3), cityLine].filter(Boolean).join(", ");
  }
  function costcoMerchandiseSubtotal(o) {
    if (!o || o.merchandiseTotal == null || o.merchandiseTotal === "") return null;
    const mt = Number(o.merchandiseTotal);
    if (!Number.isFinite(mt)) return null;
    const disc = Math.abs(Number(o.discountAmount) || 0);
    return Math.round(Math.max(0, mt - disc) * 100) / 100;
  }
  function mapOrderDetails(o) {
    if (!o || !o.orderNumber) return null;
    const X = S();
    if (isSkipped(o.status, X)) return null;
    const lines = (o.shipToAddress ?? []).flatMap((s) => s && s.orderLineItems || []).filter((li) => !isSkipped(li.orderStatus, X));
    const descriptions = [...new Set(lines.map((li) => String(li.itemDescription ?? "").trim()).filter(Boolean))];
    const tracking = [...new Set(
      lines.flatMap((li) => li.shipment ?? []).filter((s) => s && s.trackingNumber && !isDigitalCarrier(s.carrierName, X)).map((s) => String(s.trackingNumber))
    )];
    const row = {
      platform: "Costco",
      orderNumber: String(o.orderNumber),
      orderDate: String(o.orderPlacedDate ?? "").split("T")[0],
      itemDescription: descriptions.join(", ").slice(0, 200),
      cost: Number(o.orderTotal) || 0,
      shippingCost: 0,
      shippingAddress: costcoShipAddress(o.shipToAddress),
      trackingNumbers: tracking,
      sourceUrl: costcoOrderUrl(String(o.orderNumber), X)
    };
    const last4 = costcoCardLast4(o.orderPayment);
    if (last4) row.paymentLast4 = last4;
    const sub = costcoMerchandiseSubtotal(o);
    if (sub != null) row.merchandiseSubtotal = sub;
    return row;
  }
  var COSTCO_TIMEOUT_MESSAGE = "Costco page did not load in time";
  function costcoReport(o) {
    if (o.kind === "done") return { status: "done", result: o.result };
    if (o.kind === "timeout") return { status: "failed", result: { error: String(o.message || COSTCO_TIMEOUT_MESSAGE).slice(0, 300) } };
    const error = String(o.message || "run failed").slice(0, 300);
    return error === COSTCO_SIGN_IN_MESSAGE ? { status: "failed", result: { error, signInNeeded: true } } : { status: "failed", result: { error } };
  }
  function judgeTab(look2) {
    if (isSignInUrl(look2.url)) return "signed-out";
    if (look2.listSeen || look2.orderPages > 0) return "ready";
    return "wait";
  }
  function judgeDeadline(look2) {
    return isSignInUrl(look2.url) ? "signed-out" : "timeout";
  }
  function noDetailsMessage(timedOut2, skipped, deferred = 0) {
    const base = `Costco order details: none of ${timedOut2} page(s) loaded`;
    const notes = [
      skipped > 0 ? `${skipped} other order(s) skipped` : "",
      deferred > 0 ? `${deferred} not tried, out of time` : ""
    ].filter(Boolean);
    return notes.length ? `${base} (${notes.join(", ")})` : base;
  }

  // src/background/costcoRun.ts
  var S2 = () => getScrape("costco");
  var ordersUrl = () => S2().urls.orders;
  var readyWaitMs = () => S2().timeoutsMs.readyWaitMs;
  var syncTimeoutMs = () => S2().timeoutsMs.syncTimeoutMs;
  var detailWaitMs = () => S2().timeoutsMs.detailWaitMs;
  var ordersTimeoutMs = () => S2().timeoutsMs.ordersTimeoutMs;
  var detailDelayMs = () => S2().timeoutsMs.detailDelayMs;
  var pollMs = () => S2().timeoutsMs.pollMs;
  var sleep7 = (ms) => new Promise((r) => setTimeout(r, ms));
  var MAIN = "MAIN";
  var active2 = false;
  var sweeping = true;
  var currentCommandId = null;
  function claimCostcoRun(commandId) {
    if (active2 || sweeping) return false;
    active2 = true;
    currentCommandId = commandId;
    return true;
  }
  function releaseCostcoRun() {
    active2 = false;
    currentCommandId = null;
  }
  var RUN_TAB_KEY2 = "costcoRunTab";
  var KEEPALIVE_MS7 = 2e4;
  var store3 = () => chrome.storage.local;
  var sessionStore = () => chrome.storage.session;
  async function rememberRunTab2(page) {
    const rec = { commandId: currentCommandId, tabId: page.tabId, windowId: page.windowId, startedAt: Date.now() };
    try {
      await store3().set({ [RUN_TAB_KEY2]: rec });
    } catch {
    }
    try {
      await sessionStore()?.set({ [RUN_TAB_KEY2]: rec.startedAt });
    } catch {
    }
  }
  async function forgetRunTab2() {
    try {
      await store3().remove(RUN_TAB_KEY2);
    } catch {
    }
    try {
      await sessionStore()?.remove(RUN_TAB_KEY2);
    } catch {
    }
  }
  async function keepAwake2(work) {
    const t = setInterval(() => {
      chrome.runtime.getPlatformInfo().catch(() => {
      });
    }, KEEPALIVE_MS7);
    try {
      return await work();
    } finally {
      clearInterval(t);
      await forgetRunTab2();
    }
  }
  async function closeOrphanCostcoTab() {
    try {
      const got = await store3().get(RUN_TAB_KEY2);
      const rec = got[RUN_TAB_KEY2];
      if (!rec) return null;
      await store3().remove(RUN_TAB_KEY2);
      const mark = (await sessionStore()?.get(RUN_TAB_KEY2).catch(() => void 0))?.[RUN_TAB_KEY2];
      await sessionStore()?.remove(RUN_TAB_KEY2).catch(() => {
      });
      if (typeof rec.tabId === "number" && typeof rec.startedAt === "number" && mark === rec.startedAt) {
        const tab = await chrome.tabs.get(rec.tabId).catch(() => null);
        if (tab && isCostcoUrl(tab.url)) await closePageWindow({ tabId: rec.tabId });
      }
      return typeof rec.commandId === "number" ? rec.commandId : null;
    } catch {
      return null;
    } finally {
      sweeping = false;
    }
  }
  var pages = /* @__PURE__ */ new Map();
  async function openTab() {
    const page = await openPageWindow(ordersUrl());
    if (page.tabId == null) {
      await closePageWindow(page);
      throw new Error("could not open a tab");
    }
    pages.set(page.tabId, page);
    await rememberRunTab2(page);
    return page.tabId;
  }
  async function closeTab(tabId) {
    if (tabId == null) return;
    await captureDiag(tabId);
    const page = pages.get(tabId) ?? { tabId };
    pages.delete(tabId);
    await closePageWindow(page);
  }
  async function inPage(tabId, func, args = []) {
    try {
      const r = await chrome.scripting.executeScript({ target: { tabId }, world: MAIN, func, args });
      return r[0]?.result ?? null;
    } catch {
      return null;
    }
  }
  async function look(tabId) {
    let url = "";
    try {
      url = (await chrome.tabs.get(tabId)).url ?? "";
    } catch {
    }
    const state = await inPage(tabId, () => {
      const w = window;
      return {
        hasAuth: !!w.__costcoAuth,
        orderPages: (w.__costcoAllOrders ?? []).length,
        listSeen: !!w.__costcoListSeen
      };
    });
    return { url, hasAuth: !!state?.hasAuth, orderPages: state?.orderPages ?? 0, listSeen: !!state?.listSeen };
  }
  async function waitReady(tabId, timeoutMs = readyWaitMs()) {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
      const verdict = judgeTab(await look(tabId));
      if (verdict !== "wait") return verdict;
      await sleep7(pollMs());
    }
    const last2 = await look(tabId);
    return judgeTab(last2) === "ready" ? "ready" : judgeDeadline(last2);
  }
  var waiting = /* @__PURE__ */ new Map();
  function noteCostcoMessage(tabId, message) {
    if (tabId == null) return;
    const settle = waiting.get(tabId);
    if (!settle) return;
    if (message.type === "SYNC_DONE") settle({ kind: "done", result: message.result ?? {} });
    else if (message.type === "SYNC_ERROR") settle({ kind: "error", message: String(message.error ?? "run failed") });
  }
  chrome.tabs.onRemoved.addListener((tabId) => {
    waiting.get(tabId)?.({ kind: "error", message: "tab closed before scan finished" });
  });
  function expectReport(tabId, timeoutMs) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => finish({ kind: "error", message: "Costco sync timed out" }), timeoutMs);
      function finish(o) {
        clearTimeout(timer);
        waiting.delete(tabId);
        resolve(o);
      }
      waiting.set(tabId, finish);
    });
  }
  function runCostcoSync() {
    return keepAwake2(syncOnce);
  }
  async function syncOnce() {
    let tabId;
    try {
      tabId = await openTab();
      const ready = await waitReady(tabId);
      if (ready === "timeout") return { kind: "timeout", message: COSTCO_TIMEOUT_MESSAGE };
      if (ready !== "ready") return { kind: "error", message: COSTCO_SIGN_IN_MESSAGE };
      const report = expectReport(tabId, syncTimeoutMs());
      const alive = await chrome.tabs.sendMessage(tabId, { type: "PING" }).catch(() => null);
      if (!alive) await chrome.scripting.executeScript({ target: { tabId }, files: ["content/costco.js"] });
      await chrome.tabs.sendMessage(tabId, { type: "START_SYNC", platform: "Costco" });
      return await report;
    } catch (e) {
      return { kind: "error", message: String(e).slice(0, 200) };
    } finally {
      if (tabId != null) waiting.delete(tabId);
      await closeTab(tabId);
    }
  }
  function readCostcoOrders(orderNumbers) {
    return keepAwake2(() => readOnce(orderNumbers));
  }
  async function readOnce(orderNumbers) {
    let tabId;
    try {
      tabId = await openTab();
      const ready = await waitReady(tabId);
      if (ready === "timeout") return { kind: "error", message: COSTCO_TIMEOUT_MESSAGE };
      if (ready !== "ready") return { kind: "error", message: COSTCO_SIGN_IN_MESSAGE };
      const appId = await inPage(tabId, ((src) => {
        const m = new RegExp(src).exec(location.hash || "");
        return m ? m[1] : null;
      }), [S2().patterns.appIdHash]) || costcoAppId();
      const deadline = Date.now() + ordersTimeoutMs();
      const rows = [];
      let timedOut2 = 0;
      let skipped = 0;
      let deferred = 0;
      for (let i = 0; i < orderNumbers.length; i++) {
        if (Date.now() >= deadline) {
          deferred = orderNumbers.length - i;
          break;
        }
        if (i > 0) await sleep7(detailDelayMs());
        const n = orderNumbers[i];
        await inPage(tabId, ((h) => {
          location.hash = h;
        }), [S2().urls.orderDetailHash.replace("{appId}", () => String(appId)).replace("{orderNumber}", () => n)]);
        const found = await waitForDetails(tabId, n);
        if (found === "signed-out") return { kind: "error", message: COSTCO_SIGN_IN_MESSAGE };
        if (!found) {
          timedOut2++;
          continue;
        }
        const row = mapOrderDetails(found);
        if (row) rows.push(row);
        else skipped++;
      }
      if (!rows.length && timedOut2) return { kind: "error", message: noDetailsMessage(timedOut2, skipped, deferred) };
      return { kind: "rows", rows, timedOut: timedOut2, skipped, deferred };
    } catch (e) {
      return { kind: "error", message: String(e).slice(0, 200) };
    } finally {
      await closeTab(tabId);
    }
  }
  async function waitForDetails(tabId, orderNumber) {
    const end = Date.now() + detailWaitMs();
    while (Date.now() < end) {
      const o = await inPage(tabId, ((k) => (window.__costcoOrderDetails ?? {})[k] ?? null), [orderNumber]);
      if (o) return o;
      if (judgeTab(await look(tabId)) === "signed-out") return "signed-out";
      await sleep7(pollMs());
    }
    return null;
  }

  // src/lib/cbmParse.ts
  var CBM_DOMAIN = "cashbackmonitor.com";
  var storeSlug = (merchant, S3) => merchant.toLowerCase().replace(/\s+/g, "-").replace(S3.regex("slugDrop", "g"), "");
  function cbmStoreUrl(merchant, S3) {
    const slug = storeSlug(merchant, S3);
    if (!slug.replace(/-/g, "")) return "";
    return S3.url("store", CBM_DOMAIN, { slug, vendor: encodeURIComponent(merchant) });
  }
  function cbmPortalUrl(portal, merchant, S3) {
    const slug = storeSlug(merchant, S3);
    if (!slug.replace(/-/g, "") || !portal.trim()) return "";
    return S3.url("goTo", CBM_DOMAIN, { portal: encodeURIComponent(portal.trim().replace(/\s+/g, "-")), slug });
  }

  // src/lib/bigsky.ts
  var BIGSKY_DOMAIN = "bigskybuyers.com";

  // src/lib/apiSpyMatch.ts
  var SPY_GROUPS = [
    ["cardcenterUrl", "CC"],
    ["buyinggroupUrl", "BG"],
    ["bfmrUrl", "BFMR"],
    ["bigskyUrl", "BigSky"]
  ];
  function classifyGroup(url) {
    const S3 = getScrape("apiSpy");
    for (const [pattern, group] of SPY_GROUPS) if (S3.regex(pattern, "i").test(url)) return group;
    return null;
  }
  function isBgCommitmentWrite(url) {
    return getScrape("apiSpy").regex("bgCommitmentWrite", "i").test(url);
  }

  // src/lib/pairing.ts
  var PAIRING_KEY = "pendingPairing";
  var PAIRING_TTL_MS = 9.5 * 6e4;
  async function stepPairing(store4, save, fetchImpl, now) {
    const p = await store4.get();
    if (!p) return { state: "none" };
    if (now >= p.expiresAt) {
      await store4.clear(p.code);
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
      await store4.clear(p.code);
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
    await store4.clear(p.code);
    return { state: "paired", userName };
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

  // src/background/index.ts
  init_storage();

  // src/lib/scrubLink.ts
  var TRACKING_PARAMS = /* @__PURE__ */ new Set([
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content",
    "utm_id",
    "tag",
    "linkCode",
    "camp",
    "creative",
    "creativeASIN",
    "ascsubtag",
    "linkId",
    "wmlspartner",
    "affp",
    "veh",
    "sourceid",
    "adid",
    "WT.mc_id",
    "icmpid",
    "cid",
    "ranMID",
    "ranEAID",
    "ranSiteID",
    "AID",
    "PID",
    "u1",
    "ref",
    "aff_id",
    "affiliate_id",
    "clickid",
    "click_id",
    "sid",
    "vsid",
    "cmpid",
    "cmp",
    "LSNSUBSITE",
    "LSNPUBID"
  ]);
  var RETAIL_DOMAINS = /* @__PURE__ */ new Set([
    "amazon.com",
    "walmart.com",
    "bestbuy.com",
    "target.com",
    "dell.com",
    "costco.com",
    "bhphotovideo.com",
    "homedepot.com",
    "lowes.com",
    "staples.com",
    "samsclub.com",
    "bedbathandbeyond.com"
  ]);
  var DEST_PARAMS = ["url", "dest", "destination", "u", "r", "redirect", "to", "target", "link", "goto", "out"];
  var bare = (host) => host.replace(/^www\./, "");
  function extractDestParam(u) {
    for (const p of DEST_PARAMS) {
      const v = u.searchParams.get(p);
      if (v && (v.startsWith("https://") || v.startsWith("http://"))) return v;
    }
    return null;
  }
  function cleanUrl(raw) {
    let u;
    try {
      u = new URL(raw);
    } catch {
      return raw;
    }
    const host = bare(u.hostname);
    if (host === "amazon.com" || host.endsWith(".amazon.com")) {
      const m = u.pathname.match(/\/dp\/([A-Z0-9]{10})/i);
      if (m) return `https://www.amazon.com/dp/${m[1]}`;
    }
    if (host === "walmart.com") return `https://www.walmart.com${u.pathname}`;
    if (host === "bestbuy.com") return `https://www.bestbuy.com${u.pathname}`;
    if (host === "target.com") return `https://www.target.com${u.pathname}`;
    if (host === "dell.com" || host.endsWith(".dell.com")) return `https://www.dell.com${u.pathname}`;
    for (const key of [...u.searchParams.keys()]) {
      if (TRACKING_PARAMS.has(key) || key.toLowerCase().startsWith("utm_")) u.searchParams.delete(key);
    }
    return u.toString();
  }
  function scrubUrl(raw) {
    let u;
    try {
      u = new URL(raw);
    } catch {
      return null;
    }
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (RETAIL_DOMAINS.has(bare(u.hostname))) return cleanUrl(raw);
    const dest = extractDestParam(u);
    if (dest) return cleanUrl(dest);
    return cleanUrl(raw);
  }

  // src/lib/groupLinks.ts
  var GROUP_SITES = [
    { key: "bfmr", label: "BFMR", domain: "bfmr.com" },
    { key: "bg", label: "BuyingGroup", domain: "buyinggroup.com" },
    { key: "bigsky", label: "Big Sky Buyers", domain: "bigskybuyers.com" },
    { key: "cok", label: "Cash Out Kings", domain: "thecashoutkings.com", note: "Only redirects your clicks; reads and sends nothing from the page." }
  ];
  var GROUP_LINKS_KEY = "groupLinkSites";
  function isGroupEnabled(s, key) {
    return s?.[key] === true;
  }
  function originsForGroup(site) {
    return [`https://*.${site.domain}/*`, `https://${site.domain}/*`];
  }
  function siteForHost(hostname) {
    const h = hostname.toLowerCase();
    return GROUP_SITES.find((s) => h === s.domain || h.endsWith("." + s.domain)) ?? null;
  }
  function hostIs(host, domain) {
    return host === domain || host.endsWith("." + domain);
  }
  var TRACKING_DOMAINS = [
    "aftership.com",
    "ups.com",
    "usps.com",
    "fedex.com",
    "dhl.com",
    "ontrac.com",
    "lasership.com",
    "lso.com",
    "17track.net",
    "parcelsapp.com",
    "narvar.com",
    "route.com",
    "parcelmonitor.com",
    "track.amazon.com",
    "pitneybowes.com",
    "pkgtrack.com",
    "ordertracking.com"
  ];
  function isTrackingHost(host) {
    const h = host.toLowerCase();
    return TRACKING_DOMAINS.some((d) => hostIs(h, d));
  }
  var SHORTLINK_HOSTS = /* @__PURE__ */ new Set(["ftc.cash", "amzn.to", "a.co", "bit.ly", "tinyurl.com"]);
  function dealDestination(href) {
    const url = scrubUrl(href) ?? href;
    let host = "";
    try {
      host = new URL(url).hostname.toLowerCase();
    } catch {
    }
    return { url, resolve: SHORTLINK_HOSTS.has(host) };
  }

  // src/lib/groupLinkScripts.ts
  var idFor = (s) => `group-links-${s.key}`;
  async function syncGroupLinkScripts() {
    const got = await chrome.storage.sync.get(GROUP_LINKS_KEY).catch(() => ({}));
    const settings2 = got[GROUP_LINKS_KEY];
    for (const site of GROUP_SITES) {
      try {
        await chrome.scripting.unregisterContentScripts({ ids: [idFor(site)] });
      } catch {
      }
      if (!isGroupEnabled(settings2, site.key)) continue;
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

  // src/lib/portalPicker.ts
  var GROUP_TABS_KEY = "groupDealTabs";
  var GROUP_TAB_TTL_MS = 10 * 60 * 1e3;
  function liveGroupTabs(tabs2, now) {
    const out = {};
    for (const [k, at] of Object.entries(tabs2 ?? {})) if (now - at < GROUP_TAB_TTL_MS) out[k] = at;
    return out;
  }
  function pickerDue(markedAt, url, now, trackerHost) {
    if (markedAt === void 0 || now - markedAt >= GROUP_TAB_TTL_MS || !url) return false;
    let u;
    try {
      u = new URL(url);
    } catch {
      return false;
    }
    if (u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    return !isTrackingHost(h) && !siteForHost(h) && !(trackerHost && h === trackerHost.toLowerCase());
  }
  function splitRate(text) {
    const m = text.match(/^(.*\S)\s*\(([^()*]+)(\*{0,2})\)$/);
    if (!m) return { rate: text, note: "" };
    const [, rate, inner, stars] = m;
    return { rate, note: stars === "**" ? `${inner} max per order` : stars ? `${inner} for new or subscribed members` : inner };
  }
  function rateAge(ratesAt, now) {
    const t = typeof ratesAt === "string" ? Date.parse(ratesAt) : NaN;
    if (isNaN(t)) return "age unknown";
    const d = Math.floor((now - t) / 864e5);
    return d <= 0 ? "today" : d === 1 ? "1 day old" : `${d} days old`;
  }
  var str3 = (v, max) => typeof v === "string" ? v.trim().slice(0, max) : typeof v === "number" ? String(v) : "";
  var httpLink = (v) => {
    try {
      const u = new URL(String(v));
      return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : "";
    } catch {
      return "";
    }
  };
  function parsePickerData(body, now, S3) {
    const b = body && typeof body === "object" ? body : {};
    if (!Array.isArray(b.rates)) return null;
    const merchant = str3(b.merchant, 80);
    const kept = b.rates.map((r) => {
      const x = r && typeof r === "object" ? r : {};
      return { portal: str3(x.portal, 60), text: str3(x.rate, 40), clickUrl: x.clickUrl, ratesAt: x.ratesAt };
    }).filter((r) => r.portal && /[1-9]/.test(r.text)).slice(0, 20);
    if (!kept.length) return null;
    const newest = kept.map((r) => r.ratesAt).filter((t) => typeof t === "string" && !isNaN(Date.parse(t))).sort((x, y) => Date.parse(y) - Date.parse(x))[0];
    const updated = rateAge(newest, now);
    const rows = kept.map((r) => {
      const { rate, note } = splitRate(r.text);
      const age = rateAge(r.ratesAt, now);
      return {
        portal: r.portal,
        rate,
        note: [note, age === updated ? "" : age].filter(Boolean).join(", "),
        link: httpLink(r.clickUrl) || cbmPortalUrl(r.portal, merchant, S3)
      };
    });
    return { merchant, updated, storeLink: cbmStoreUrl(merchant, S3), rows };
  }

  // src/lib/portalPickerPage.ts
  function showPortalPicker(data) {
    if (document.getElementById("rt-portal-picker")) return;
    const host = document.createElement("div");
    host.id = "rt-portal-picker";
    host.style.cssText = "all:initial;position:fixed;top:12px;right:12px;z-index:2147483647;";
    const root = host.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = ".box{font:13px/1.4 system-ui,sans-serif;color:#111;background:#fff;border:1px solid #bbb;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.25);width:300px;max-height:calc(100vh - 24px);overflow:auto;box-sizing:border-box;padding:10px}.top{display:flex;justify-content:space-between;align-items:center;font-weight:600;margin-bottom:6px}button{font:inherit;border:0;background:none;cursor:pointer;color:#555;font-size:16px}a,.row{display:flex;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:6px;text-decoration:none;color:#111}a:hover,a:focus-visible{background:#eef4ff}small{display:block;color:#666;font-size:11px}b{white-space:nowrap}.more,.all{display:block;width:100%;box-sizing:border-box;padding:6px 8px;font-size:12px;text-align:left;color:#1a56c4}";
    const box = document.createElement("div");
    box.className = "box";
    const top = document.createElement("div");
    top.className = "top";
    const title = document.createElement("span");
    title.textContent = "Portal rates" + (data.merchant ? " for " + data.merchant : "");
    const updated = document.createElement("small");
    updated.textContent = data.updated === "today" ? "Updated today" : "Rates: " + data.updated;
    title.append(updated);
    const close = document.createElement("button");
    close.textContent = "\xD7";
    close.title = "Dismiss";
    close.addEventListener("click", () => host.remove());
    top.append(title, close);
    box.append(top);
    const link = (href) => {
      const a = document.createElement("a");
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener";
      a.referrerPolicy = "origin";
      return a;
    };
    const rows = data.rows.map((r) => {
      const row = r.link ? link(r.link) : document.createElement("div");
      row.className = "row";
      const left = document.createElement("span");
      left.textContent = r.portal;
      if (r.note) {
        const note = document.createElement("small");
        note.textContent = r.note;
        left.append(note);
      }
      const rate = document.createElement("b");
      rate.textContent = r.rate;
      row.append(left, rate);
      return row;
    });
    const rest = rows.slice(5);
    box.append(...rows.slice(0, 5));
    if (rest.length) {
      const more = document.createElement("button");
      more.className = "more";
      more.textContent = "Show " + rest.length + " more";
      more.addEventListener("click", () => {
        more.replaceWith(...rest);
        rest[0].focus();
      });
      box.append(more);
    }
    if (data.storeLink) {
      const all = link(data.storeLink);
      all.className = "all";
      all.textContent = "All rates on Cashback Monitor";
      box.append(all);
    }
    root.append(style, box);
    document.documentElement.append(host);
  }

  // src/background/groupDeal.ts
  init_storage();
  function trackerBase(trackerUrl) {
    const s = trackerUrl.trim().replace(/\/+$/, "");
    return /^http:\/\/(localhost|\d)/i.test(s) ? s : s.replace(/^http:\/\//i, "https://");
  }
  async function trackerGet(path) {
    const s = await getSettings();
    if (!s.trackerUrl || !s.extensionSecret) return null;
    const headers = { "X-Extension-Secret": s.extensionSecret };
    if (s.userId) headers["X-Extension-User-Id"] = s.userId;
    try {
      const res = await fetch(`${trackerBase(s.trackerUrl)}${path}`, { headers, signal: AbortSignal.timeout(6e3) });
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  }
  async function resolved2(href, fallback) {
    const body = await trackerGet(`/api/bfmr/resolve-link?url=${encodeURIComponent(href)}`);
    try {
      const u = new URL(String(body?.url));
      if (u.protocol === "https:" || u.protocol === "http:") return u.toString();
    } catch {
    }
    return fallback;
  }
  async function openGroupLink(msg, sender) {
    const tab = sender.tab;
    if (!tab) return;
    let url;
    try {
      url = new URL(String(msg.url));
    } catch {
      return;
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") return;
    let target = url.toString();
    if (msg.deal) {
      const d = dealDestination(target);
      target = d.resolve ? await resolved2(target, d.url) : d.url;
    }
    const created = await chrome.tabs.create({ url: target, active: !msg.background, openerTabId: tab.id, index: tab.index + 1 });
    if (!msg.deal || created.id === void 0) return;
    const now = Date.now();
    const marks = liveGroupTabs((await chrome.storage.session.get(GROUP_TABS_KEY))[GROUP_TABS_KEY], now);
    marks[String(created.id)] = now;
    await chrome.storage.session.set({ [GROUP_TABS_KEY]: marks });
  }
  async function maybeShowPicker(tabId, status, url) {
    if (status !== "complete") return;
    const now = Date.now();
    const marks = liveGroupTabs((await chrome.storage.session.get(GROUP_TABS_KEY))[GROUP_TABS_KEY], now);
    const at = marks[String(tabId)];
    if (at === void 0) return;
    let trackerHost;
    try {
      trackerHost = new URL((await getSettings()).trackerUrl).hostname;
    } catch {
    }
    if (!pickerDue(at, url, now, trackerHost)) {
      if (url && /^https:/.test(url)) {
        delete marks[String(tabId)];
        await chrome.storage.session.set({ [GROUP_TABS_KEY]: marks });
      }
      return;
    }
    delete marks[String(tabId)];
    await chrome.storage.session.set({ [GROUP_TABS_KEY]: marks });
    await initScrapeConfig();
    const data = parsePickerData(await trackerGet(`/api/portal-rates/for-host?host=${encodeURIComponent(new URL(url).hostname.toLowerCase())}`), now, getScrape("cashbackmonitor"));
    if (!data) return;
    await chrome.scripting.executeScript({ target: { tabId }, func: showPortalPicker, args: [data] }).catch(() => {
    });
  }

  // src/lib/sessionHandover.ts
  function isSite(url, domain) {
    try {
      const { protocol, hostname } = new URL(url ?? "");
      return protocol === "https:" && (hostname === domain || hostname.endsWith(`.${domain}`));
    } catch {
      return false;
    }
  }
  var RECHECK_MS = 6e4;
  function createSessionHandover(field2) {
    let fineUntil = 0;
    let sent = "";
    return async ({ call, readToken, now = Date.now }) => {
      if (now() < fineUntil) return "skipped";
      const token = await readToken();
      if (!token || token === sent) return "skipped";
      const status = await call("GET");
      if (!status?.ok) return "skipped";
      if ((await status.json()).state === "ok") {
        fineUntil = now() + RECHECK_MS;
        return "skipped";
      }
      sent = token;
      return (await call("POST", { [field2]: token }))?.ok ? "sent" : "refused";
    };
  }
  function sessionCookie(cookies) {
    return cookies.filter((c) => /session/i.test(c.name)).map((c) => `${c.name}=${c.value}`).join("; ") || null;
  }

  // src/background/index.ts
  var ICON_PATHS_CHROME = { 16: "icons/icon16.png", 32: "icons/icon32.png", 48: "icons/icon48.png", 128: "icons/icon128.png" };
  var ICON_PATH_FIREFOX = "icons/icon.svg";
  var _browser = globalThis.browser;
  var extAction = (_browser ?? chrome).action;
  var isFirefox = extensionBrowser((_browser ?? chrome).runtime.getURL("")) === "firefox";
  function setToolbarIcon() {
    if (isFirefox) {
      extAction?.setIcon({ path: ICON_PATH_FIREFOX });
    } else {
      extAction?.setIcon({ path: ICON_PATHS_CHROME });
    }
  }
  setToolbarIcon();
  function reregisterTrackerScript() {
    Promise.resolve().then(() => (init_storage(), storage_exports)).then((m) => m.getSettings()).then(({ trackerUrl }) => {
      if (trackerUrl) ensureTrackerScriptRegistered(trackerUrl).catch(() => {
      });
    }).catch(() => {
    });
  }
  flushQueue().catch(() => {
  });
  async function refreshScrapeConfig() {
    await initScrapeConfig();
    try {
      const { trackerUrl, apiKey, extensionSecret, userId } = await Promise.resolve().then(() => (init_storage(), storage_exports)).then((m) => m.getSettings());
      if (!trackerUrl) {
        await loadScrapeConfig(null);
        await loadRemotePlans(null);
        return;
      }
      const headers = {};
      if (apiKey) headers["X-API-Key"] = apiKey;
      if (extensionSecret) headers["X-Extension-Secret"] = extensionSecret;
      if (userId) headers["X-Extension-User-Id"] = userId;
      headers["X-Extension-Browser"] = isFirefox ? "firefox" : "chrome";
      await loadScrapeConfig({ base: upgradeUrl2(trackerUrl), headers });
      await loadRemotePlans({ base: upgradeUrl2(trackerUrl), headers });
    } catch {
    }
  }
  initScrapeConfig().then(() => refreshScrapeConfig()).catch(() => {
  });
  chrome.runtime.onInstalled.addListener(() => {
    console.log("[Reselling Tracker] Extension installed.");
    setToolbarIcon();
    chrome.alarms.create("scrapeConfig", { delayInMinutes: 1, periodInMinutes: 360 });
    refreshScrapeConfig().catch(() => {
    });
    chrome.alarms.create("pollCommands", { when: Date.now() + 2e3, periodInMinutes: 1 });
    pollUntilIdle().catch(console.error);
    reregisterTrackerScript();
    syncGroupLinkScripts().catch(() => {
    });
  });
  chrome.runtime.onStartup.addListener(() => {
    setToolbarIcon();
    chrome.alarms.create("scrapeConfig", { delayInMinutes: 1, periodInMinutes: 360 });
    refreshScrapeConfig().catch(() => {
    });
    chrome.alarms.create("pollCommands", { when: Date.now() + 2e3, periodInMinutes: 1 });
    pollUntilIdle().catch(console.error);
    reregisterTrackerScript();
    syncGroupLinkScripts().catch(() => {
    });
  });
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === "scrapeConfig") refreshScrapeConfig().catch(() => {
    });
    if (alarm.name === "pollCommands") {
      stepPairing(localPairingStore(), savePaired, (url, init) => fetch(url, init), Date.now()).catch(() => {
      });
      pollUntilIdle().catch(console.error);
      flushQueue().catch(console.error);
    }
  });
  var PLATFORM_CONFIG = {
    Walmart: { host: "www.walmart.com", url: () => getScrape("walmart").url("orders", "walmart.com"), script: "content/walmart.js" },
    Costco: { host: "www.costco.com", url: () => getScrape("costco").url("orders", COSTCO_DOMAIN), script: "content/costco.js" },
    BigSkyBuyers: { host: "www.bigskybuyers.com", url: () => getScrape("bigsky").url("main", BIGSKY_DOMAIN), script: "content/bigskybuyers.js" }
  };
  var openedScrapeTabs = /* @__PURE__ */ new Map();
  async function triggerSyncInBackground(platform, activeTabId, activeTabUrl) {
    console.log(`[BG] triggerSync ${platform} | activeTabId=${activeTabId} | activeTabUrl=${activeTabUrl ?? "(none)"}`);
    const config = PLATFORM_CONFIG[platform];
    if (!config) {
      console.warn(`[BG] triggerSync: no config for platform ${platform}`);
      return;
    }
    let targetTabId;
    let weOpenedIt = false;
    if (activeTabId && activeTabUrl) {
      try {
        if (new URL(activeTabUrl).hostname === config.host) {
          targetTabId = activeTabId;
          console.log(`[BG] triggerSync: reusing active tab ${activeTabId} (host matches)`);
        }
      } catch {
      }
    }
    if (!targetTabId) {
      let currentWindowId;
      try {
        currentWindowId = (await chrome.windows.getCurrent()).id;
      } catch (e) {
        console.warn("[BG] windows.getCurrent failed:", e);
      }
      if (currentWindowId === void 0) {
        try {
          currentWindowId = (await chrome.windows.getLastFocused()).id;
        } catch (e) {
          console.warn("[BG] windows.getLastFocused failed:", e);
        }
      }
      console.log(`[BG] triggerSync: opening new tab in window ${currentWindowId ?? "(any)"}`);
      let newTab;
      try {
        await initScrapeConfig();
        newTab = await chrome.tabs.create({ url: config.url(), active: true, windowId: currentWindowId });
      } catch (e) {
        console.error(`[BG] triggerSync: tabs.create FAILED for ${platform}`, e);
        return;
      }
      if (!newTab.id) {
        console.error(`[BG] triggerSync: tabs.create returned no id for ${platform}`);
        return;
      }
      targetTabId = newTab.id;
      weOpenedIt = true;
      openedScrapeTabs.set(newTab.id, { platform, openedAt: Date.now() });
      console.log(`[BG] triggerSync: created tab ${targetTabId}, waiting for load\u2026`);
      const loadStart = Date.now();
      const loadResult = await new Promise((resolve) => {
        let tabListener;
        const timeout = setTimeout(() => {
          chrome.tabs.onUpdated.removeListener(tabListener);
          resolve("timeout");
        }, 1e4);
        tabListener = (tabId, info) => {
          if (tabId === targetTabId && info.status === "complete") {
            chrome.tabs.onUpdated.removeListener(tabListener);
            clearTimeout(timeout);
            resolve("complete");
          }
        };
        chrome.tabs.onUpdated.addListener(tabListener);
      });
      console.log(`[BG] triggerSync: tab load ${loadResult} after ${Date.now() - loadStart}ms`);
    }
    const alive = await chrome.tabs.sendMessage(targetTabId, { type: "PING" }).catch(() => null);
    if (!alive) {
      try {
        await chrome.scripting.executeScript({ target: { tabId: targetTabId }, files: [config.script] });
        console.log(`[BG] triggerSync: injected ${config.script} into tab ${targetTabId}`);
      } catch (e) {
        console.error("[BG] injection failed", e);
        if (weOpenedIt && targetTabId) {
          openedScrapeTabs.delete(targetTabId);
          chrome.tabs.remove(targetTabId).catch(() => {
          });
        }
        return;
      }
    } else {
      console.log(`[BG] triggerSync: content script already alive in tab ${targetTabId}`);
    }
    chrome.tabs.sendMessage(targetTabId, { type: "START_SYNC", platform }).then(() => {
      console.log(`[BG] triggerSync: START_SYNC delivered to tab ${targetTabId}`);
    }).catch(
      (e) => console.error("[BG] START_SYNC failed", e)
    );
  }
  var STATUS_KEY_BY_PLATFORM = {
    Amazon: "amazonSyncStatus",
    Walmart: "walmartSyncStatus",
    Costco: "costcoSyncStatus",
    BigSkyBuyers: "bigskySyncStatus"
  };
  chrome.tabs.onRemoved.addListener((tabId) => {
    const opened = openedScrapeTabs.get(tabId);
    if (!opened) return;
    openedScrapeTabs.delete(tabId);
    const key = STATUS_KEY_BY_PLATFORM[opened.platform];
    if (!key) return;
    chrome.storage.local.get(key).then((stored) => {
      const current = stored[key];
      if (!current || current.type === "SYNC_STARTED" || current.type === "SYNC_PROGRESS") {
        chrome.storage.local.set({
          [key]: { type: "SYNC_ERROR", error: "tab closed before scan finished", ts: Date.now() }
        }).catch(() => {
        });
      }
    }).catch(() => {
    });
  });
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "OPEN_GROUP_LINK") {
      openGroupLink(message, sender).catch(() => {
      });
      return;
    }
    if (message.type === "ASIN_PRICES") {
      fetchAsinPrices(String(message.asin)).then((prices) => sendResponse({ prices })).catch(() => sendResponse({ prices: [] }));
      return true;
    }
    if (message.type === "PING") {
      sendResponse({ ok: true });
      return;
    }
    if (message.type === "REAL_CLICK") {
      const tabId = sender.tab?.id;
      if (tabId == null) {
        sendResponse({ ok: false });
        return true;
      }
      realClickAt(tabId, Number(message.x), Number(message.y)).then((ok) => sendResponse({ ok })).catch(() => sendResponse({ ok: false }));
      return true;
    }
    if (message.type === "SCRAPE_LOG") {
      const fn = message.level === "warn" ? console.warn : console.log;
      fn(...message.args ?? []);
      return;
    }
    if (message.type === "SYNC_DONE" || message.type === "SYNC_ERROR") {
      const tabId = sender.tab?.id;
      noteCostcoMessage(tabId, message);
      if (tabId != null && openedScrapeTabs.has(tabId)) {
        openedScrapeTabs.delete(tabId);
        setTimeout(() => {
          chrome.tabs.remove(tabId).catch(() => {
          });
        }, 2e3);
      }
    }
    if (message.type === "POLL_COMMANDS_NOW") {
      chrome.storage.local.get("lastForcedPoll").then(({ lastForcedPoll }) => {
        const now = Date.now();
        if (typeof lastForcedPoll === "number" && now - lastForcedPoll < 1e4) {
          sendResponse({ ok: true, skipped: true });
          return;
        }
        chrome.storage.local.set({ lastForcedPoll: now });
        pollUntilIdle().catch((e) => console.error("[BG] forced poll error", e));
        sendResponse({ ok: true, skipped: false });
      });
      return true;
    }
    if (message.type === "TRIGGER_SYNC") {
      triggerSyncInBackground(message.platform, message.activeTabId, message.activeTabUrl).catch(
        (e) => console.error("[BG] triggerSyncInBackground error", e)
      );
      sendResponse({ ok: true });
      return;
    }
    if (message.type === "SET_BADGE") {
      const tabId = sender.tab?.id;
      if (tabId) {
        chrome.action.setBadgeText({ text: message.text, tabId });
        chrome.action.setBadgeBackgroundColor({ color: message.color ?? "#3b82f6", tabId });
      }
    }
    if (message.type === "FETCH_USERS") {
      handleFetchUsers(message.trackerUrl).then(sendResponse).catch(
        (e) => sendResponse({ error: String(e) })
      );
      return true;
    }
    if (message.type === "FETCH_HTML" || message.type === "FETCH_IMAGE_BYTES") {
      if (/(^|\.)amazon\.com$/i.test((() => {
        try {
          return new URL(String(message.url)).hostname;
        } catch {
          return "";
        }
      })())) {
        sendResponse({ error: "Amazon is passive-only; the extension does not fetch Amazon URLs" });
        return true;
      }
    }
    if (message.type === "FETCH_HTML") {
      fetch(message.url, { credentials: "include" }).then((r) => r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))).then((html) => sendResponse({ html })).catch((e) => sendResponse({ error: String(e) }));
      return true;
    }
    if (message.type === "FETCH_IMAGE_BYTES") {
      fetch(message.url, { credentials: "include" }).then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const buf = await r.arrayBuffer();
        if (buf.byteLength > 5 * 1024 * 1024) throw new Error(`oversized: ${buf.byteLength} bytes`);
        const bytes = new Uint8Array(buf);
        let binary = "";
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        const base64 = btoa(binary);
        sendResponse({ base64, mimeType: r.headers.get("content-type") || "image/jpeg" });
      }).catch((e) => sendResponse({ error: String(e) }));
      return true;
    }
    if (message.type === "CYCLE_DATE_FILTER") {
      const tabId = sender.tab?.id;
      if (!tabId) {
        sendResponse(null);
        return;
      }
      initScrapeConfig().then(() => chrome.scripting.executeScript({
        target: { tabId },
        world: "MAIN",
        func: inPageCycleDateFilter,
        args: [message.sinceDate, dateFilterOptions(getScrape("costco"))]
      })).then((results) => sendResponse(results[0]?.result ?? null)).catch((e) => {
        console.error("[BG] CYCLE_DATE_FILTER error", e);
        sendResponse(null);
      });
      return true;
    }
    if (message.type === "GET_CAPTURED_ORDERS") {
      const tabId = sender.tab?.id;
      if (!tabId) {
        sendResponse(null);
        return;
      }
      chrome.scripting.executeScript({
        target: { tabId },
        world: "MAIN",
        func: () => window.__costcoAllOrders ?? null
      }).then((results) => sendResponse(results[0]?.result ?? null)).catch(() => sendResponse(null));
      return true;
    }
    if (message.type === "GET_CAPTURED_RECEIPTS") {
      const tabId = sender.tab?.id;
      if (!tabId) {
        sendResponse(null);
        return;
      }
      chrome.scripting.executeScript({
        target: { tabId },
        world: "MAIN",
        func: () => ({
          list: window.__costcoReceiptList ?? [],
          details: window.__costcoReceiptDetails ?? {}
        })
      }).then((results) => sendResponse(results[0]?.result ?? null)).catch(() => sendResponse(null));
      return true;
    }
    if (message.type === "GET_COSTCO_AUTH") {
      const tabId = sender.tab?.id;
      if (!tabId) {
        sendResponse(null);
        return;
      }
      chrome.scripting.executeScript({
        target: { tabId },
        world: "MAIN",
        func: () => window.__costcoAuth
      }).then((results) => sendResponse(results[0]?.result ?? null)).catch(() => sendResponse(null));
      return true;
    }
    if (message.type === "COSTCO_GRAPHQL") {
      const tabId = sender.tab?.id;
      if (!tabId) {
        sendResponse({ error: "no tab id" });
        return;
      }
      initScrapeConfig().then(() => {
        const req = costcoGraphqlRequest(getScrape("costco"));
        return chrome.scripting.executeScript({
          target: { tabId },
          world: "MAIN",
          func: inPageCostcoGraphql,
          args: [req.url, req.headers, message.token, message.clientId, message.body]
        });
      }).then((results) => sendResponse(results[0]?.result ?? { error: "no result" })).catch((e) => sendResponse({ error: String(e) }));
      return true;
    }
    if (message.type === "AMAZON_PAGE_CAPTURE") {
      const tabId = sender.tab?.id;
      const pageId = message.pageId;
      notePage(tabId, pageId);
      handleCapture(message, isRunTab(tabId), isTrackRunTab(tabId)).then((r) => {
        if ("result" in r && r.result) notifyOutcome(tabId, { kind: "result", result: r.result }, pageId);
        else if (!r.ok) notifyOutcome(tabId, { kind: "error", message: "send failed" }, pageId);
        else notifyOutcome(tabId, { kind: "result", result: {} }, pageId);
        sendResponse(r);
      }).catch((e) => {
        notifyOutcome(tabId, { kind: "error", message: String(e) }, pageId);
        sendResponse({ ok: false, error: String(e) });
      });
      return true;
    }
    if (message.type === "AMAZON_PAGE_SKIPPED") {
      notifyOutcome(sender.tab?.id, { kind: "error", message: "page skipped" }, message.pageId);
      return false;
    }
    if (message.type === "AMAZON_PAGE_BLOCKED") {
      notifyOutcome(sender.tab?.id, { kind: "blocked" }, message.pageId);
      return false;
    }
    if (message.type === "AMAZON_SYNC_NOW") {
      if (amazonRunActive()) {
        sendResponse({ started: false, reason: "a sync is already running" });
        return false;
      }
      startAmazonRun().catch(console.error);
      sendResponse({ started: true });
      return false;
    }
    if (message.type === "AMAZON_CAPTURE_STATUS") {
      Promise.all([getCaptureStatus(), getLastRun()]).then(([st, run]) => sendResponse({ ...st, run, running: amazonRunActive() })).catch(() => sendResponse(null));
      return true;
    }
    if (message.type === "PUSH_ORDERS") {
      handlePushOrders(message.trackerUrl, message.apiKey, message.userId, message.orders).then(sendResponse).catch((e) => sendResponse({ error: String(e) }));
      return true;
    }
    if (message.type === "PUSH_COSTCO_RECEIPTS") {
      handlePushCostcoReceipts(message.trackerUrl, message.apiKey, message.userId, message.receipts, message.receiptHtml).then(sendResponse).catch((e) => sendResponse({ error: String(e) }));
      return true;
    }
    if (message.type === "PUSH_BIGSKY_ORDERS") {
      handlePushBigskyOrders(message.trackerUrl, message.apiKey, message.userId, message.groups, message.notCheckedInTracking).then(sendResponse).catch((e) => sendResponse({ error: String(e) }));
      return true;
    }
    if (message.type === "CBM_SCRAPE_DONE") {
      const { merchant, rates, rateCount } = message;
      const tabId = sender.tab?.id;
      (async () => {
        let ok = true;
        if (rates && rates.length > 0) {
          try {
            const { trackerUrl, apiKey, extensionSecret, userId } = await Promise.resolve().then(() => (init_storage(), storage_exports)).then((m) => m.getSettings());
            if (trackerUrl) {
              const base = trackerUrl.replace(/\/$/, "");
              const headers = { "Content-Type": "application/json" };
              if (apiKey) headers["X-API-Key"] = apiKey;
              if (extensionSecret) headers["X-Extension-Secret"] = extensionSecret;
              if (userId) headers["X-Extension-User-Id"] = userId;
              const res = await fetch(`${base}/api/portal-rates/bulk`, {
                method: "POST",
                headers,
                body: JSON.stringify([{ merchant, rates }])
              });
              ok = res.ok;
            }
          } catch {
            ok = false;
          }
        }
        cbm.done(merchant, ok, rateCount);
        if (tabId) chrome.tabs.remove(tabId).catch(() => {
        });
      })();
      return;
    }
    if (message.type === "API_LOG") {
      appendApiLog(message.entry).catch(() => {
      });
      return;
    }
    if (message.type === "DEV_LOGS_CLEAR") {
      chrome.storage.local.set({ apiLogs: [], apiLogNextId: 0 }).then(() => sendResponse({ ok: true })).catch(() => sendResponse({ ok: false }));
      return true;
    }
    if (message.type === "DEV_SPY_NOW") {
      injectSpy(message.tabId).then(() => sendResponse({ ok: true })).catch((e) => sendResponse({ error: String(e) }));
      return true;
    }
  });
  var _apiLogQueue = Promise.resolve();
  function appendApiLog(entry) {
    _apiLogQueue = _apiLogQueue.then(async () => {
      const stored = await chrome.storage.local.get(["apiLogs", "apiLogNextId"]);
      const logs = stored.apiLogs ?? [];
      const nextId = stored.apiLogNextId ?? 0;
      logs.push({ ...entry, id: nextId });
      if (logs.length > 200) logs.splice(0, logs.length - 200);
      await chrome.storage.local.set({ apiLogs: logs, apiLogNextId: nextId + 1 });
    });
    void forwardErrorIfRelevant(entry);
    void triggerCommitmentSyncIfRelevant(entry);
    return _apiLogQueue;
  }
  var _commitmentSyncTimer = null;
  async function triggerCommitmentSyncIfRelevant(entry) {
    try {
      const status = typeof entry.status === "number" ? entry.status : 0;
      const url = typeof entry.url === "string" ? entry.url : "";
      if (status < 200 || status >= 300) return;
      if (!isBgCommitmentWrite(url)) return;
      if (_commitmentSyncTimer) clearTimeout(_commitmentSyncTimer);
      _commitmentSyncTimer = setTimeout(async () => {
        _commitmentSyncTimer = null;
        try {
          const { trackerUrl, apiKey, extensionSecret, userId } = await Promise.resolve().then(() => (init_storage(), storage_exports)).then((m) => m.getSettings());
          if (!trackerUrl || !userId) return;
          const headers = { "X-Extension-User-Id": userId };
          if (apiKey) headers["X-API-Key"] = apiKey;
          if (extensionSecret) headers["X-Extension-Secret"] = extensionSecret;
          headers["X-Extension-Browser"] = isFirefox ? "firefox" : "chrome";
          console.log("[spy] auto-firing /api/buyinggroup/sync-commitments after edit_commitment");
          await fetch(`${trackerUrl.replace(/\/$/, "")}/api/buyinggroup/sync-commitments`, {
            method: "POST",
            headers
          }).catch(() => {
          });
        } catch {
        }
      }, 5e3);
    } catch {
    }
  }
  var _recentForwards = /* @__PURE__ */ new Map();
  async function forwardErrorIfRelevant(entry) {
    try {
      const status = typeof entry.status === "number" ? entry.status : 0;
      const url = typeof entry.url === "string" ? entry.url : "";
      const method = typeof entry.method === "string" ? entry.method : "";
      if (!url || status >= 200 && status < 300) return;
      if (status === 0) return;
      const group = classifyGroup(url);
      if (!group) return;
      const dedupeKey = `${group}:${method}:${url}:${status}`;
      const last2 = _recentForwards.get(dedupeKey) ?? 0;
      if (Date.now() - last2 < 6e4) return;
      _recentForwards.set(dedupeKey, Date.now());
      const { trackerUrl, apiKey, extensionSecret, userId } = await Promise.resolve().then(() => (init_storage(), storage_exports)).then((m) => m.getSettings());
      if (!trackerUrl || !userId) return;
      const headers = { "Content-Type": "application/json", "X-Extension-User-Id": userId };
      if (apiKey) headers["X-API-Key"] = apiKey;
      if (extensionSecret) headers["X-Extension-Secret"] = extensionSecret;
      headers["X-Extension-Browser"] = isFirefox ? "firefox" : "chrome";
      await fetch(`${trackerUrl.replace(/\/$/, "")}/api/api-errors`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          group,
          endpoint: url.replace(/^https?:\/\/[^/]+/, ""),
          method,
          status,
          body: typeof entry.resBody === "string" ? entry.resBody.slice(0, 1500) : void 0,
          context: "extension API spy"
        })
      }).catch(() => {
      });
    } catch {
    }
  }
  async function injectSpy(tabId) {
    await chrome.scripting.executeScript({ target: { tabId }, files: ["content/api-spy-bridge.js"] });
    await chrome.scripting.executeScript({ target: { tabId }, world: "MAIN", files: ["content/api-spy-main.js"] });
  }
  function urlMatchesPattern(tabUrl, pattern) {
    if (!pattern) return false;
    try {
      const tabHost = new URL(tabUrl).hostname;
      const pat = pattern.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      return tabHost === pat || tabHost.endsWith(`.${pat}`);
    } catch {
      return false;
    }
  }
  var handOverBg = createSessionHandover("refresh");
  var handOverBigSky = createSessionHandover("cookie");
  async function offerSession(site, handOver, readToken) {
    const { trackerUrl, apiKey, extensionSecret, userId } = await Promise.resolve().then(() => (init_storage(), storage_exports)).then((m) => m.getSettings());
    const outcome = await handOver({
      readToken,
      call: async (method, body) => {
        if (!trackerUrl || !userId) return null;
        const headers = { "X-Extension-User-Id": userId, "X-Extension-Browser": isFirefox ? "firefox" : "chrome" };
        if (apiKey) headers["X-API-Key"] = apiKey;
        if (extensionSecret) headers["X-Extension-Secret"] = extensionSecret;
        if (body) headers["Content-Type"] = "application/json";
        return fetch(`${trackerUrl.replace(/\/$/, "")}/api/${site}/session`, { method, headers, body: body && JSON.stringify(body) });
      }
    });
    if (outcome !== "skipped") console.log(`[bg] ${site} sign-in ${outcome === "sent" ? "handed to the tracker" : "refused by the tracker"}`);
  }
  function offerTabSession(tabId, url) {
    if (isSite(url, "buyinggroup.com")) {
      return offerSession("buyinggroup", handOverBg, async () => (await chrome.scripting.executeScript({
        target: { tabId },
        func: () => localStorage.getItem("refresh_token")
      }))[0]?.result ?? null);
    }
    if (isSite(url, BIGSKY_DOMAIN)) return offerSession("bigsky", handOverBigSky, async () => sessionCookie(await chrome.cookies.getAll({ url })));
  }
  chrome.tabs.onUpdated.addListener(async (tabId, info, tab) => {
    maybeShowPicker(tabId, info.status, tab.url).catch(() => {
    });
    if (info.status === "complete") offerTabSession(tabId, tab.url)?.catch(() => {
    });
    if (!tab.url) return;
    if (info.status !== "loading" && info.status !== "complete") return;
    const stored = await chrome.storage.local.get(["devMode", "devModeUrl"]);
    if (!stored.devMode) return;
    const pattern = stored.devModeUrl ?? "";
    if (!urlMatchesPattern(tab.url, pattern)) return;
    injectSpy(tabId).catch(() => {
    });
  });
  var commandsStarted = 0;
  var pollUntilIdle = createPollLoop(async () => {
    const before = commandsStarted;
    await pollAndExecuteCommands();
    return commandsStarted - before;
  });
  async function pollAndExecuteCommands() {
    await chrome.storage.local.set({ lastPoll: Date.now() });
    const { trackerUrl, apiKey, extensionSecret, userId } = await Promise.resolve().then(() => (init_storage(), storage_exports)).then((m) => m.getSettings());
    if (!trackerUrl) return;
    const base = upgradeUrl2(trackerUrl);
    const headers = {};
    if (apiKey) headers["X-API-Key"] = apiKey;
    if (extensionSecret) headers["X-Extension-Secret"] = extensionSecret;
    if (userId) headers["X-Extension-User-Id"] = userId;
    headers["X-Extension-Browser"] = isFirefox ? "firefox" : "chrome";
    let commands = [];
    try {
      const res = await fetch(`${base}/api/extension/commands`, { headers });
      if (!res.ok) return;
      if (scrapeConfigIsStale(res.headers.get("X-Scrape-Config-Version"))) refreshScrapeConfig().catch(() => {
      });
      commands = await res.json();
    } catch {
      return;
    }
    for (const cmd of commands) {
      if (cmd.type === "TRACK_AMAZON") {
        const plan = trackCommandPlan(cmd.payload, userId, amazonRunActive());
        if (plan.action === "wait") continue;
        await patchCommand(base, cmd.id, "running", headers);
        if (plan.action === "fail") {
          await patchCommand(base, cmd.id, "failed", headers, { error: plan.error });
          continue;
        }
        try {
          const out = await startTrackingRun(plan.orders);
          const status = out.status;
          if (out.started === false) await patchCommand(base, cmd.id, "failed", headers, { error: String(out.reason) });
          else if (status === "blocked") await patchCommand(base, cmd.id, "failed", headers, { blocked: true, error: "sign-in, CAPTCHA or block page", text: out.text });
          else if (status === "error") await patchCommand(base, cmd.id, "failed", headers, { error: String(out.message || "run failed"), text: out.text });
          else await patchCommand(base, cmd.id, "done", headers, out);
        } catch (e) {
          await patchCommand(base, cmd.id, "failed", headers, { error: String(e) });
        }
        continue;
      }
      if (cmd.type === "VISIT_AMAZON") {
        const plan = visitCommandPlan(cmd.payload, userId, amazonRunActive());
        if (plan.action === "wait") continue;
        await patchCommand(base, cmd.id, "running", headers);
        if (plan.action === "fail") {
          await patchCommand(base, cmd.id, "failed", headers, { error: plan.error });
          continue;
        }
        try {
          const out = await startVisitRun(plan.visits);
          const status = out.status;
          if (out.started === false) await patchCommand(base, cmd.id, "failed", headers, { notStarted: true, error: String(out.reason) });
          else if (status === "blocked") await patchCommand(base, cmd.id, "failed", headers, { blocked: true, error: "sign-in, CAPTCHA or block page", text: out.text, pages: out.pages });
          else if (status === "error") await patchCommand(base, cmd.id, "failed", headers, { error: String(out.message || "run failed"), text: out.text, pages: out.pages });
          else await patchCommand(base, cmd.id, "done", headers, out);
        } catch (e) {
          await patchCommand(base, cmd.id, "failed", headers, { error: String(e) });
        }
        continue;
      }
      if (cmd.type === "SYNC_COSTCO" || cmd.type === "SYNC_COSTCO_ORDER") {
        if (takenCostcoIds.has(cmd.id)) continue;
        if (!claimCostcoRun(cmd.id)) continue;
        takenCostcoIds.add(cmd.id);
        try {
          const orderPlan = cmd.type === "SYNC_COSTCO_ORDER" ? orderCommandPlan(cmd.payload, userId) : null;
          await patchCommand(base, cmd.id, "running", headers);
          if (orderPlan?.action === "fail") {
            await patchCommand(base, cmd.id, "failed", headers, { error: orderPlan.error });
            continue;
          }
          let report;
          try {
            report = orderPlan?.action === "run" ? await runCostcoOrderCommand(trackerUrl, apiKey ?? "", userId ?? "", orderPlan.orderNumbers) : costcoReport(await runCostcoSync());
          } catch (e) {
            report = costcoReport({ kind: "error", message: String(e) });
          }
          await patchCommand(base, cmd.id, report.status, headers, report.result);
        } finally {
          releaseCostcoRun();
        }
        continue;
      }
      if (cmd.type === "TRACK_CARRIER") {
        if (carrierRunActive()) continue;
        await patchCommand(base, cmd.id, "running", headers);
        const plan = parseCarrierPayload(cmd.payload, userId);
        if ("error" in plan) {
          await patchCommand(base, cmd.id, "failed", headers, { error: plan.error });
          continue;
        }
        try {
          const post2 = async (body) => {
            const r = await fetch(`${base}/api/extension/carrier-page`, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
            return { ok: r.ok, status: r.status };
          };
          const out = await runCarrierItems(plan.items, post2, plan.statusWords);
          await patchCommand(base, cmd.id, out.ok ? "done" : "failed", headers, out.ok ? out.failed ? withDiag(out) : out : { ...out, error: `no page could be read (${out.failed}/${out.done + out.failed}): ${out.lastNote}`.slice(0, 200) });
        } catch (e) {
          await patchCommand(base, cmd.id, "failed", headers, { error: String(e) });
        }
        continue;
      }
      const mappedPlan = cmd.type === "RUN_PLAN" ? null : await mappedPlanFor(cmd.type, cmd.payload).catch(() => null);
      if (cmd.type === "RUN_PLAN" || mappedPlan) {
        if (!claimPlan2Run()) continue;
        try {
          let name2 = "";
          let inputs = {};
          try {
            const p = cmd.payload ? JSON.parse(cmd.payload) : {};
            if (cmd.type === "RUN_PLAN") {
              name2 = String(p?.plan ?? "");
              inputs = p?.inputs ?? {};
            } else {
              name2 = mappedPlan ?? "";
              inputs = p;
            }
          } catch {
          }
          await patchCommand(base, cmd.id, "running", headers);
          const out = await runPlanCommand(base, headers, name2, inputs, cmd.id, fetch, true);
          await patchCommand(base, cmd.id, out.status, headers, out.result);
        } finally {
          releasePlan2Run();
        }
        continue;
      }
      if (cmd.type === "FETCH_RETURN_LABEL") {
        if (returnLabelRunActive()) continue;
        await patchCommand(base, cmd.id, "running", headers);
        const plan = parseReturnLabelPayload(cmd.payload);
        if ("error" in plan) {
          await patchCommand(base, cmd.id, "failed", headers, { error: plan.error });
          continue;
        }
        try {
          const report = await runReturnLabel(base, headers, plan);
          await patchCommand(base, cmd.id, report.status, headers, report.status === "done" ? report.result : { error: report.error });
        } catch {
          await patchCommand(base, cmd.id, "failed", headers, { error: "error" });
        }
        continue;
      }
      if (cmd.type === "SCRAPE_EGIFT") {
        if (egiftRunActive()) continue;
        await patchCommand(base, cmd.id, "running", headers);
        const plan = parseEgiftPayload(cmd.payload, userId);
        if ("error" in plan) {
          await patchCommand(base, cmd.id, "failed", headers, { error: plan.error });
          continue;
        }
        try {
          const report = plan.runner === "plan" ? await runEgiftPlan(base, headers, plan.orderId, { dryRun: plan.dryRun }) : await runEgiftOrder(base, headers, plan.orderId);
          await patchCommand(base, cmd.id, report.status, headers, report.result);
        } catch {
          await patchCommand(base, cmd.id, "failed", headers, { error: "error" });
        }
        continue;
      }
      await patchCommand(base, cmd.id, "running", headers);
      try {
        let result;
        if (cmd.type === "SYNC_AMAZON" || cmd.type === "SYNC_AMAZON_ORDER") {
          throw new Error("Amazon sync is disabled; use Sync Amazon (visible tab) or just browse your orders.");
        } else if (cmd.type === "SYNC_AMAZON_PAGES") {
          const out = await startAmazonRun();
          if (out.status === "error") {
            await patchCommand(base, cmd.id, "failed", headers, { error: String(out.message || "run failed"), text: out.text });
            continue;
          }
          if (out.status === "blocked") {
            await patchCommand(base, cmd.id, "failed", headers, { blocked: true, error: "sign-in, CAPTCHA or block page", text: out.text });
            continue;
          }
          result = out;
        } else if (cmd.type === "SYNC_WALMART") result = await runSyncCommand("Walmart");
        else if (cmd.type === "SYNC_BIGSKY") result = await runSyncCommand("BigSkyBuyers");
        else if (cmd.type === "SCRAPE_CBM") result = await runScrapeCbm(base, headers, cmd.payload);
        else if (cmd.type === "REFRESH_PORTAL_RATES") {
          const merchants = parseRefreshPayload(cmd.payload);
          if (!merchants) {
            await patchCommand(base, cmd.id, "failed", headers, { error: "bad payload" });
            continue;
          }
          const report = await runRefreshPortalRates(merchants);
          const status = report.refreshed > 0 || report.failed === 0 ? "done" : "failed";
          await patchCommand(base, cmd.id, status, headers, status === "failed" ? { ...report, error: "no store page could be read" } : report);
          continue;
        } else {
          await patchCommand(base, cmd.id, "failed", headers, { error: `unknown command ${String(cmd.type).slice(0, 40)}: reload or update the extension` });
          continue;
        }
        await patchCommand(base, cmd.id, "done", headers, result);
      } catch (e) {
        await patchCommand(base, cmd.id, "failed", headers, String(e));
      }
    }
  }
  var takenCostcoIds = /* @__PURE__ */ new Set();
  async function patchCommand(base, id, status, headers, result) {
    if (status === "running") {
      commandsStarted++;
      clearDiag();
    } else if (status === "failed") result = withDiag(result);
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(`${base}/api/extension/commands/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", ...headers },
          body: JSON.stringify({ status, result })
        });
        if (res.ok) return;
      } catch {
      }
      if (attempt < 2) await new Promise((r) => setTimeout(r, 2e3 * (attempt + 1)));
    }
  }
  async function runCostcoOrderCommand(trackerUrl, apiKey, userId, orderNumbers) {
    const read2 = await readCostcoOrders(orderNumbers);
    if (read2.kind === "error") return costcoReport(read2);
    const counts = { platform: "Costco", requested: orderNumbers.length, scraped: read2.rows.length, timedOut: read2.timedOut, skipped: read2.skipped, deferred: read2.deferred };
    if (!read2.rows.length) return costcoReport({ kind: "done", result: counts });
    try {
      const res = await handlePushOrders(trackerUrl, apiKey, userId, read2.rows);
      return costcoReport({ kind: "done", result: { ...counts, ...res && typeof res === "object" ? res : {} } });
    } catch (e) {
      return costcoReport({ kind: "error", message: String(e).slice(0, 200) });
    }
  }
  async function runSyncCommand(platform) {
    return new Promise((resolve, reject) => {
      triggerSyncInBackground(platform).then(() => resolve({ ok: true })).catch(reject);
    });
  }
  var cbm = createCbmScraper();
  async function runRefreshPortalRates(merchants) {
    await initScrapeConfig();
    const S3 = getScrape("cashbackmonitor");
    return refreshPortalRates(merchants, {
      storeUrl: (m) => cbmStoreUrl(m, S3),
      scrape: (m, url) => cbm.scrape(m, url, S3.timeoutsMs.scrapeMs),
      sleep: (ms) => new Promise((r) => setTimeout(r, ms))
    });
  }
  async function runScrapeCbm(trackerBase2, headers, rawPayload) {
    let merchants = [];
    if (rawPayload) {
      try {
        merchants = JSON.parse(rawPayload);
      } catch {
      }
    }
    if (!merchants.length) {
      const res = await fetch(`${trackerBase2}/api/bfmr/vendors`, { headers });
      if (res.ok) merchants = await res.json();
    }
    if (!merchants.length) return { skipped: true, reason: "no merchants" };
    const results = [];
    await initScrapeConfig();
    const S3 = getScrape("cashbackmonitor");
    for (const merchant of merchants) {
      const url = cbmStoreUrl(merchant, S3);
      if (!url) {
        results.push({ merchant, ok: false, rateCount: 0 });
        continue;
      }
      const r = await cbm.scrape(merchant, url, S3.timeoutsMs.scrapeMs);
      results.push({ merchant, ok: r.ok, rateCount: r.rateCount });
    }
    return { merchants: results };
  }
  async function handlePushBigskyOrders(trackerUrl, apiKey, userId, groups, notCheckedInTracking) {
    const url = `${upgradeUrl2(trackerUrl)}/api/bigsky/sync-orders`;
    const { extensionSecret } = await Promise.resolve().then(() => (init_storage(), storage_exports)).then((m) => m.getSettings());
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...userId ? { "X-Extension-User-Id": userId } : {},
        ...apiKey ? { "X-API-Key": apiKey } : {},
        ...extensionSecret ? { "X-Extension-Secret": extensionSecret } : {}
      },
      body: JSON.stringify({ groups, notCheckedInTracking: notCheckedInTracking ?? [] })
    });
    if (!res.ok) {
      const text = await res.text().catch(() => res.statusText);
      throw new Error(`Tracker API error ${res.status} (${url}): ${text}`);
    }
    return res.json();
  }
  function upgradeUrl2(trackerUrl) {
    const stripped = trackerUrl.replace(/\/$/, "");
    if (/^http:\/\/(localhost|\d)/i.test(stripped)) return stripped;
    return stripped.replace(/^http:\/\//i, "https://");
  }
  async function handleFetchUsers(trackerUrl) {
    const url = `${upgradeUrl2(trackerUrl)}/api/users`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status}: ${res.statusText}`);
    return res.json();
  }
  async function handlePushCostcoReceipts(trackerUrl, apiKey, userId, receipts, receiptHtml) {
    const url = `${upgradeUrl2(trackerUrl)}/api/costco/receipts`;
    console.log("[RECEIPTS] pushing", receipts.length, "receipts, userId=", userId, "url=", url);
    const { extensionSecret } = await Promise.resolve().then(() => (init_storage(), storage_exports)).then((m) => m.getSettings());
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...apiKey ? { "X-API-Key": apiKey } : {},
        ...userId != null ? { "X-Extension-User-Id": String(userId) } : {},
        ...extensionSecret ? { "X-Extension-Secret": extensionSecret } : {}
      },
      body: JSON.stringify({ receipts, receiptHtml: receiptHtml ?? {} })
    });
    const text = await res.text();
    console.log("[RECEIPTS] response", res.status, text.slice(0, 200));
    if (!res.ok) throw new Error(`Tracker API error ${res.status} (${url}): ${text}`);
    return JSON.parse(text);
  }
  async function handlePushOrders(trackerUrl, apiKey, userId, orders) {
    const url = `${upgradeUrl2(trackerUrl)}/api/import`;
    const { extensionSecret } = await Promise.resolve().then(() => (init_storage(), storage_exports)).then((m) => m.getSettings());
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...userId ? { "X-Extension-User-Id": userId } : {},
        ...apiKey ? { "X-API-Key": apiKey } : {},
        ...extensionSecret ? { "X-Extension-Secret": extensionSecret } : {}
      },
      body: JSON.stringify(orders.map((o) => ({
        platform: o.platform,
        orderNumber: o.orderNumber,
        orderDate: o.orderDate,
        itemDescription: o.itemDescription,
        cost: o.cost,
        shippingCost: o.shippingCost,
        shippingAddress: o.shippingAddress,
        trackingNumbers: o.trackingNumbers,
        sourceUrl: o.sourceUrl || null,
        // Forward paymentLast4 so the server can auto-assign a saved card
        // when exactly one card matches. The content scripts scrape this
        // from Amazon/Walmart payment-method markup; the previous projection
        // here silently dropped it, which is why card auto-assign never fired
        // even when last4 was visible in extension logs.
        ...o.paymentLast4 ? { paymentLast4: o.paymentLast4 } : {},
        ...o.merchandiseSubtotal != null ? { merchandiseSubtotal: o.merchandiseSubtotal } : {},
        // Scraped total "Earns X% back[, extra Y%]" rate — disambiguates
        // last4 matches against multiple saved cards sharing one physical
        // card at different bonus-rate tiers (e.g. Amazon Store Card).
        ...o.paymentRatePercent != null ? { paymentRatePercent: o.paymentRatePercent } : {},
        // Amazon No-Rush delivery bonus, when detected on detail page.
        ...o.noRushBonusPercent != null ? { noRushBonusPercent: o.noRushBonusPercent } : {},
        // Carrier proof-of-delivery photo URL. Server downloads + attaches.
        ...o.deliveryPhotoUrl ? { deliveryPhotoUrl: o.deliveryPhotoUrl } : {},
        // For Walmart (and any other host whose photo URL needs the user's
        // session cookies), we ship the bytes inline so the server doesn't
        // try to fetch and 401.
        ...o.deliveryPhotoBase64 ? { deliveryPhotoBase64: o.deliveryPhotoBase64 } : {},
        ...o.deliveryPhotoMime ? { deliveryPhotoMime: o.deliveryPhotoMime } : {}
      })))
    });
    if (!res.ok) {
      const text = await res.text().catch(() => res.statusText);
      throw new Error(`Tracker API error ${res.status} (${url}): ${text}`);
    }
    return res.json();
  }
  closeOrphanRunTab();
  closeOrphanCarrierPage();
  closeOrphanPlanPages();
  closeOrphanCostcoTab().then(async (commandId) => {
    if (commandId == null) return;
    const { trackerUrl, apiKey, extensionSecret, userId } = await Promise.resolve().then(() => (init_storage(), storage_exports)).then((m) => m.getSettings());
    if (!trackerUrl) return;
    const headers = {};
    if (apiKey) headers["X-API-Key"] = apiKey;
    if (extensionSecret) headers["X-Extension-Secret"] = extensionSecret;
    if (userId) headers["X-Extension-User-Id"] = userId;
    headers["X-Extension-Browser"] = isFirefox ? "firefox" : "chrome";
    await patchCommand(upgradeUrl2(trackerUrl), commandId, "failed", headers, { error: "browser restarted during the sync" });
  }).catch(() => {
  });
  async function fetchAsinPrices(asin) {
    const { trackerUrl, apiKey, extensionSecret, userId } = await Promise.resolve().then(() => (init_storage(), storage_exports)).then((m) => m.getSettings());
    if (!trackerUrl || !/^[A-Z0-9]{10}$/.test(asin)) return [];
    const headers = {};
    if (apiKey) headers["X-API-Key"] = apiKey;
    if (extensionSecret) headers["X-Extension-Secret"] = extensionSecret;
    if (userId) headers["X-Extension-User-Id"] = userId;
    headers["X-Extension-Browser"] = isFirefox ? "firefox" : "chrome";
    const res = await fetch(`${upgradeUrl2(trackerUrl)}/api/extension/asin-prices?asin=${asin}`, { headers });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.prices) ? data.prices : [];
  }
})();
