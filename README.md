# Resell Tracker Sync Extension

Browser extension (Chrome and Brave) that automatically syncs Amazon and Walmart orders to your self-hosted [Resell Tracker](https://github.com/frindle/resell-tracker) instance whenever you visit your orders pages.

## Features

- Auto-syncs when you navigate to Amazon or Walmart orders
- Captures order number, date, items, shipping address, and tracking numbers
- Deduplicates against existing orders in your tracker
- Configurable "since" date so you control how far back it goes

## Setup

### 1. Build

```bash
npm install
npm run build
```

### 2. Load in browser

**Chrome / Edge**
1. Go to `chrome://extensions`
2. Enable Developer Mode
3. Click "Load unpacked" → select the `dist/` folder

### 3. Configure

Click the extension icon → Settings, enter your tracker URL (e.g. `http://10.0.12.39:3000`) and click Connect. If the tracker does not accept this browser yet, a tracker tab opens: sign in if asked and click Approve. The extension then receives the tracker's shared secret and the approving user by itself.

## Development

```bash
npm run watch   # rebuilds on file changes
```

## Tracker-side requirement

The `/api/import` endpoint needs to accept a `trackingNumbers` array on each order. This is tracked in the main repo's TODO.

## Changelog

### 2.3.11

- **BigSky sign-ins reach the tracker by themselves.** BigSky now wants a CAPTCHA before it emails a sign-in code. When the tracker's BigSky session is about to run out, opening bigskybuyers.com while signed in hands that session over, as BuyingGroup's already is. Needs the new `cookies` permission.

### 2.3.10

- **BuyingGroup sign-ins reach the tracker by themselves.** When the tracker's own BuyingGroup session has stopped working, open buyinggroup.com and sign in as usual: the extension passes that session on. It does nothing while the tracker's session still works.

### 2.3.9

- The portal rates box on a store page now shows the five best portals (the rest behind "Show more"), every row opens its portal in a new tab, and zero rates are gone. Portals without a saved link use Cashback Monitor's own link; the box also links to the store's page there.

### 2.3.8

- **The "Group payouts" box on Amazon product pages is easier to see.** Larger text on a dark box with a green border, and the group that pays most comes first, in green.

### 2.3.7

- **Amazon check pages wait for you, in front.** When Amazon shows a sign-in, CAPTCHA or "continue" page (`/checkpoint/`, `/ap/`, `/errors/`), the run brings that page to the front and waits up to 10 minutes. Click through it and the run carries on by itself. It used to stop at once and leave the page in a minimized window, or close it (#95).
- **The tracker's daily portal-rate refresh works.** The extension now knows `REFRESH_PORTAL_RATES`: it reads each named merchant's Cashback Monitor page, a few seconds apart. The tracker has been sending the command, and every run failed with "unknown command".

### 2.3.6

- **Plans decide when the page comes forward before a click.** A plan's click step can say `front: true`: the page is brought to the front before the button is found, and the step's `delayMs` gives it time to settle. The button is then found and clicked where it sits in a shown window. Interpreter version 6; a plan using it says `minInterpreter: 6`, so an older extension reports "too old" for that plan.

### 2.3.5

- **Gift card captures click like a person.** Before clicking a button that opens the gift card in a new tab, the capture brings its tab to the front and retries the real click once, so the new tab is no longer blocked.
- **Failure notes show how the click was made.** A failed capture now says whether the click was real or a fallback, and why the real click failed (error text only).

### 2.3.4

- **Gift card captures keep looking for the issuer tab.** A gift card page that opens late, or starts blank, is now picked up while the capture waits for the card instead of being dropped after the first 30 seconds.
- **Clearer capture failures.** A failed capture now notes the extension version, what was clicked and which sites the new tabs opened on (site names only).

### 2.3.3

- **Group payouts on Amazon product pages.** A small box at the top right lists what each buying group (BFMR, BG) pays per unit for the item, from the tracker's cached deal lists. Nothing shows when no deal matches; dismiss it with the x.

### 2.3.2

- **Gift card captures find the issuer tab in any window.** When the gift card page opens in a different Chrome window from the run, the capture now adopts it instead of timing out.

### 2.3.1

- **Gift card captures follow the issuer tab.** After "Get your gift card", the capture waits up to 30 seconds for the new tab and also matches it by site when Chrome does not link it to the Amazon tab. vcdelivery cards were timing out on the Amazon page.
- **A capture that times out says which site the page was on** (the site name only).

### 2.3.0

- **Group links go straight to the clean merchant page.** Deal links clicked on BFMR, BuyingGroup, Big Sky Buyers and Cash Out Kings are scrubbed locally and opened directly, no longer through the tracker's /go page. Shortened links (ftc.cash and similar) are resolved by the tracker when paired, and fall back to the original link if that fails.
- **Tracking links are left alone.** AfterShip, carrier and tracking-site links are never scrubbed or sent to the tracker. An AfterShip link whose tracking number matches a UPS, USPS, FedEx or Amazon format opens that carrier's tracking page; any other is not touched.
- **Portal picker on the merchant tab.** The tab opened from a group deal click shows a small overlay listing the tracker's portal rates for that merchant (best first, your ignored portals left out, with each rate's age). A portal with a saved store link opens it in the same tab; one without is shown as "no saved link". Dismiss with the close button. It never appears on tracking pages or on ordinary browsing. Needs the tracker's `rates` list on `/api/portal-rates/for-host`.

### 2.2.0

- **Bot-check notice for Clamshell.** When a run pauses at a bot check and brings the tab forward, it tells the local Clamshell app (`POST http://127.0.0.1:5931/attention`, hostname only, plus the challenge area's screen rect when a known captcha element is on the page) so the owner gets a phone notice and solves it by hand, and clears it (`/attention/clear`) when the hold ends. Fire-and-forget with a 2-second timeout; no Clamshell, no effect. Nothing solves or gets around a check. The address is an optional host permission, requested together with tracker access on Connect (existing installs are not disabled; click Connect again to grant it).

### 2.1.1

- **Next command runs at once.** After a poll that ran a command, the extension polls again right away until one runs nothing, instead of waiting for the 1-minute alarm. Skipped commands do not trigger a repoll; one poll at a time.

### 2.1.0

- **Signed plans can follow a click into a new tab** (interpreter 5). The Amazon eGift plan clicks "Get your gift card", which opens the card in a new tab; the run now carries on there and closes the tab afterwards.
- New plan steps: `wait` can bring the page to the person for a hand-cleared check, `click` can match leaf text, and `shoot` photographs the page down to an element. Redeem and apply-to-balance are refused on clicks.
- The built-in Uber eGift capture (SCRAPE_MGCP) is removed; gift cards are read by signed plans.

### 2.0.2

- **Fix: Sync Amazon failed with "No current window".** A sync clicked in the tracker while the browser had no window open now opens its page in a new window instead of failing at once.

### 2.0.1

- **Fix: Costco sync failed with "No current window".** A browser left running with no window open (a Mac overnight) has nowhere to put a plain tab, so the Costco sync and order-detail runs failed the moment they started. They now open their page in a minimized, unfocused window of their own, like the carrier and plan runs, and close it when the run ends (a browser restart mid-run is swept on the next start, only for a costco.com page).
- The same change for the other unattended runs that opened a plain tab: the eGift run, the return-label run, the older plan driver and the Cashback Monitor scrape. A bot-check page that needs a person is brought forward and restored from minimized.

### 2.0.0

- **All site data comes from the tracker.** The scrape config (`/api/extension/scrape-config`, version 5) now holds every site address, selector, label, response key and pattern the scripts use: Costco's order-list query, GraphQL address and headers, date filter, sign-in, cancelled and e-mail-carrier patterns and the keys the page interceptor reads; Walmart's order and `__NEXT_DATA__` paths; Amazon's order addresses; and three new sites, `bigsky` (the tRPC procedures and fields), `cashbackmonitor` (the rate tables and store address) and `apiSpy` (which requests belong to which group site). A site change is a tracker config edit, not a release. What stays in the extension is the engine and the safety rules (see the 2.0.0 pull request for the list).
- **Addresses from the config are checked.** A config address must be `https://` on the site's own domain, also after the order number or other value is filled in; anything else falls back to the built-in default. A config cannot point the extension at another site.
- **Costco's page interceptor gets the config too.** It runs in the page (no extension storage there), so a small bridge script hands it the tracker's values; until they arrive it uses the built-in ones.
- New config helpers for scripts: `url()` (checked address templates), `list()` (`|`-separated labels) and dotted paths into page data. Costco's request headers are a template list, sent in order.
- Removed unused Costco sign-in token code (nothing called it).
- **Plan hosts and endpoints come from the signed plan file.** The bundled host allowlist and endpoint tables are gone: a plan's `hosts` and the endpoint names its `post` steps use are plan data, covered by the signature, for both plan formats. A new merchant host or a new tracker endpoint is a tracker pull request, signed automatically when it merges (see `docs/step-plans.md`, "Signed on merge"), not a release.
- **What stays in the extension is the safety code.** A bundled host denylist no plan can lift (GitHub and the extension stores, account and sign-in hosts, email, password managers, payment providers, card issuers, brokers, and any host with a label such as `login`, `mail`, `pay`, or one containing `bank`); the tracker's own host and site are refused when a plan runs; a `post` can only reach `/api/extension/<name>`, one segment, and never the control endpoints (`pair`, `commands`, `plans`, `scrape-config`); the click and fill deny rules and the caps are unchanged.
- Interpreter version 4. A plan that posts to an endpoint other than `result` or `egift` must say `minInterpreter: 4`, so an older extension reports "too old" for that plan and keeps running the rest.
- Needs the tracker with scrape config version 5; with an older tracker the built-in defaults are used, which are the same values as before.

### 1.9.0

- **Track Carrier can run as a signed plan, so site fixes stop needing releases.** Interpreter 3 adds what the FedEx / UPS lookup needs and lets any plan use it: a `pause` step (a random delay between `minMs` and `maxMs`), `optional: true` on `wait` (a timeout moves on instead of failing, so a plan can branch with `if`), and a `title` condition (a regex on the tab title, for consent and bot walls). The words, wait times and page checks now live in the tracker's `config/plans.json`; a wording change on a carrier page is a plan edit. The built-in `TRACK_CARRIER` command still works for a tracker that has not moved to the plan.
- **Every plan opens its pages in a minimized window (`pageWindow`).** What 1.8.1 did for Track Carrier now covers every plan: each page opens in its own minimized, unfocused window (a background tab if the window cannot be made), so a browser with no window open no longer fails with "No current window". The windows are closed with the run, and closed on worker start if the browser cut a run short.
- The plan fetch now also sends `caps` (the capabilities this extension has), next to `interp` and `steps`, so the tracker can pick the plan or the older command per extension.

### 1.8.1

- **Track Carrier works with no browser window open.** A browser left running with every window closed (a Mac overnight) failed every FedEx and UPS page at once: a plain background tab has nowhere to go, so opening it threw "No current window". Each page now opens in its own minimized, unfocused window (a background tab if the window cannot be made), which is closed when the page is read or on any failure, and closed on worker start if the browser cut a run short.
- **Error reasons keep their message.** A failure now reads e.g. `fedex error Error: No current window` instead of `fedex error Error`. URLs, query strings, the tracking number and other long numbers are taken out.
- **FedEx delivered pages are recognised.** FedEx's result page for a delivered package keeps its "Delivered" label hidden, so its visible text had no status word and the run waited 40 seconds and gave up. "Signed for by", "How was your delivery" and "Obtain proof of delivery" now also count as a result shown, whatever words the tracker sends. Needs the tracker that reads that page's delivery date.
- **No-result pages end the wait.** FedEx's "We can't find that tracking number" (also shown when it refuses a lookup) and "Duplicate results found" pages fail at once with that reason and are not posted.
- **No more false bot flags.** Words a normal page carries in its footer or banner (`cookie`, `consent`, `privacy choices`, every FedEx page ends with "Your Privacy Choices") only count in the tab title, not the page text.
- A run where some pages failed and others were read now sends the failed page's diagnostic too.

### 1.8.0

- **Generic signed plans.** A new merchant, flow or page format is now a signed edit to the tracker's `config/plans.json`, not an extension release. A format-2 plan declares its own `hosts`, typed `inputs` (url on the plan's hosts with an optional path regex, id, text, number) and steps: `open`, `navigate`, `wait`, `click`, `fill`, `select`, `key`, `scroll`, `read` (fields, attributes, lists, the current url), `image`, `pdf`, `fetch`, `download`, `set`, `if`/`else`, `each`, `break`, `stop`, `post` and `fail`. The existing eGift plan format keeps working.
- **`RUN_PLAN` command** with `{plan, inputs}`, and a plan file can map an existing command type to a plan (`FETCH_RETURN_LABEL` now runs the `amazonReturnLabel` plan, with the built-in runner as the fallback when the plan cannot run). A plan posts its result to `/api/extension/plan-result`.
- **Permissions.** `host_permissions` is now `https://*/*` so plans can name hosts without a release; adds the `downloads` permission. Hard rules no plan can override: never fill password or payment-card fields, never click place order / buy / pay / checkout / transfer / withdraw / send money / delete / cancel order / sign out, never read cookies or storage. A plan may add deny words, never remove any. Plan runs still stop at the plan's hosts and the tracker is never a target.
- **Capability negotiation.** The plan fetch sends the interpreter version and step list; a plan that needs more is marked unavailable (the command fails "extension too old for plan X", or the built-in runner takes over) instead of the whole file being rejected. Failure reports carry plan, version, step id and type, code and detail.
- **Chrome and Brave only.** The Firefox build and `dist-firefox/` are removed.

### 1.7.0

- **Return labels in the QR drop-off format.** Some Amazon returns no longer have a printed label: the page shows a QR code to scan at a store (for example Whole Foods), and `FETCH_RETURN_LABEL` failed with "label image not found". It now recognises the QR image (alt "QR Code Label", only from `trans-qrcode-images-na.s3.amazonaws.com`, PNG/JPEG/GIF, 5 MB max), prints the return page to PDF through the debugger (Chrome only, 15 MB max) and posts both as parts `qr` and `page`. Without the debugger (Firefox, or the attach fails) the QR is sent alone and the result says the page PDF was skipped. Pages with a printed label work as before; a page with neither still fails as "label image not found". Adds the QR host to `host_permissions`. Needs the tracker that accepts the `qr` and `page` parts.

### 1.6.2

- **Real clicks.** The clicks the extension makes to drive a page — Walmart's "next page" while scraping orders, and "Access eGift" / "Next" / the step-plan clicks in the eGift and plan runners — are now genuine browser input events sent through the debugger (trusted, carrying a user gesture) instead of scripted `.click()` calls. A trusted click is not blocked when it has to open a new tab (the reason the eGift run needed a keep-in-tab fallback) and is not rejected by a page that ignores scripted clicks. Each click still falls back to the old scripted click when the trusted one is unavailable (Firefox, which has no debugger, or any failure), so behavior never regresses below before. No new permissions: the `debugger` permission was already present for the eGift card photos.

### 1.6.1

- **eGift bot check: the run waits for you.** When the Costco eGift portal shows its bot check, the run brings its tab to the front and waits up to 10 minutes for a person to get through it, then carries on (both the built-in and the plan runner). The run never answers the check itself. If nobody gets through it in time, the run fails as `bot-check` as before, but that tab is left open instead of closed.
- **First eGift card photo no longer cut off.** The first capture after the debugger attaches could come back with the card cut off at its code and the top of the page repeated under it (always the first card of an order). That first capture is now thrown away and the card taken again. A Retry adds the photo to a card saved without one.

### 1.6.0

- **`FETCH_RETURN_LABEL` command.** When the tracker queues it (Amazon "Return request confirmed" email), the extension opens the return label page in a background tab, reads the return label, authorization slip and hazmat images by alt text (only from `www.amazon.com` and two Amazon S3 hosts, GIF/PNG/JPEG, 5 MB max each), and posts them to `/api/extension/return-label`. Logs roles and counts only. Adds the two S3 hosts to `host_permissions`.

### 1.5.2

- **Track Carrier says why it failed.** A failed run now reports a short reason per page (carrier, timed out with the tab title and whether it looks like a bot or consent page, tab closed or failed to load, tracker answered with status N, or the error type) in `lastNote` and the command error, e.g. `no page could be read (3/3): fedex timed out, title 'Access Denied'`. Never page text or tracking numbers.

### 1.5.1

- **Step plans come from the tracker.** The extension fetches step plans from your tracker's `/api/extension/plans` and runs one only when its signature checks out against the public key built into the extension. A plan file that is unsigned, fails the check or is older than the one in use is ignored, and the last good plan (or the bundled one) keeps running. Scraper step changes now ship with a tracker update instead of a new extension release.
- **Buying-group links go through the portal page.** Clicking an outbound retailer link on BFMR, BuyingGroup or Big Sky opens your tracker's `/go` page (portal rates, scrubbed link) instead of the group's tagged link; middle-click and ctrl/cmd-click open a background tab. Off by default: switch each site on in Settings, which asks for that site's permission (no new required permission). Cash Out Kings is a separate toggle and only redirects clicks, reading nothing from the page. With no tracker paired, a locally cleaned link opens instead (tracking params stripped, redirector destinations unwrapped, no network).

### 1.5.0

- **Step plans (phase 1).** A bundled `costcoEgift` plan (data: steps, selectors, labels) and an interpreter that runs it, with a validator, a host allowlist, a click denylist and caps on steps, loops, time and tabs. Opt in per command with `runner: "plan"` in the `SCRAPE_EGIFT` payload; the built-in runner stays the default and the fallback. `dryRun: true` (plan runner only) skips typing, saving and photos and reports the step trace. The report says `runner: "plan v1"` and carries a trace of step ids and timings, never values. See `docs/step-plans.md`.

### 1.4.4

- **Pairing replaces pasting the secret.** Connect checks whether the tracker accepts the saved secret; if not, it opens the tracker's approval page (`/extension/pair`). Approve it there, signed in, and the extension receives the tracker's `EXTENSION_SHARED_SECRET` and the approving user, once. The page waits up to about 10 minutes; if you close Settings first, the background finishes the pairing on its next one-minute poll. The secret is no longer generated or shown in Settings. Needs a tracker with the pairing endpoints.

### 1.4.3

- **eGift card photos.** Each card is photographed on the print page and saved to the order with its code (the photo is linked to that card). The photo is taken through Chrome's debugger, so the run's tab stays in the background; Chrome shows its "started debugging this browser" bar while the cards are read. New permission: `debugger`. A rerun adds a photo to a card saved without one.
- **Brand and value from the card titles.** The redemption page names each card ("Brand $25"); the run now sends that brand and value with the card, so cards are no longer all held for review. A card whose title cannot be read is still saved and held for review.
- **Result counts:** `images` (photos sent), `named` (cards sent with brand and value), `mismatched` (title value differs from an amount on the print page).

### 1.4.2

- **eGift reads follow the mapped Costco portal.** The email goes into the portal's own field (`#p2`, a text box, which 1.4.1 did not recognise, so every run timed out on the first page) and "View Digital Code" is clicked. The cards are read on the print page Access eGift opens in a new tab; when the browser blocks that tab (a script's click has no user gesture), the run clicks again and keeps the page in its own tab. The code comes from the "Code:" cell and the position from the pager counter; Next is the pager's button. Every tab the run opened is closed, and no other tab is touched.
- **Selectors come from the tracker.** Every selector, label, regex and timeout the eGift run uses is now in the tracker's scrape config (site `costcoEgift`, config v2), so a page change ships as a tracker deploy.
- **New failure codes:** `bot-check` (the portal's bot check was showing when the run timed out) and `email-no-response` (the address was entered but the page did not move on). The result also says how the card page opened (`opened`: new-tab, same-tab or kept-in-tab).

### 1.4.1

- **A failed eGift read says where it failed.** A run that used to end with a bare `error` now reports `info-http-<status>` when the tracker refuses the order details, or `error-<step>` (tab, page, email, open, next), plus the kind of browser error when it is known (error-page, permission, tab-gone, navigated, network). These are fixed codes: the browser's error text, which can include the delivery link, is never sent.
- **Unknown commands fail visibly.** A command type this build does not know (the tracker is newer than the extension) is now marked failed with "reload or update the extension", instead of done with no result.

### 1.3.9

- **Costco eGift cards are read automatically.** The tracker's SCRAPE_EGIFT command opens the order's delivery link (www.memberedelivery.com only) in a background tab, enters the delivery email, reads each card and saves it to the tracker. The tab is always closed; the result is counts only (never card numbers, PINs, the email or the link).

### 1.3.8

- **Costco sync runs in this browser.** The tracker queues a Costco sync (the order list, and details for single orders) and the extension runs it in a background tab on costco.com, using the page's own requests. The tab is always closed afterwards and nothing steals focus.
- You must be signed in to costco.com in this browser. When Costco asks for a sign-in the run says so and the tracker slows its automatic syncs to once a day until a run works again. A page that is only slow is reported as slow, not as signed out, and an account with no orders counts as a normal run.
- One Costco run at a time; a run the browser cut short (worker stopped or browser restarted) has its tab closed and is reported as failed at the next start.

### 1.3.7

- **Amazon pages in a minimized window are read again.** A hidden page's timers are slowed by the browser, so the page could report itself after the run had already given up on it (every email-triggered visit timed out at 30 seconds). During a run the background worker now asks the page directly every couple of seconds. After 12 seconds a loaded page is read even if it is still changing, and after 22 seconds a page that never finished loading is read as a last resort. Nothing extra is requested from Amazon.
- A page's result carries the page's own id, so a result that arrives after the run moved on is never taken for the next page (which could have opened one order's tracking links under another).
- A page the worker did not receive (it was restarting) is sent again, up to twice.
- A visit command that could not start, or that stopped at a block page, tells the tracker so the orders keep their try; the pages a run really opened are reported for the daily budget.
- A run that opened pages and read none ends as failed, with the reason (still loading, not an order page and which path, or sent but not confirmed), instead of a quiet "done". The tracker puts those orders back in line.
- Pages that were not read are counted in the summary; a run with nothing to do says "nothing needed a visit".
- Order pages with a trailing `/ref=...` segment, and `/gp/css/order-details`, are recognised.

### 1.3.6

- Email-triggered Amazon visits (`VISIT_AMAZON`), and Sync works the same list.

### 1.3.5

- Close the Amazon sync tab when a run is cut short.

### 1.3.1

- Fix "Grant access" not working in Brave: the grant now requests only the missing origins as explicit http/https patterns, decides success with `permissions.contains` instead of the request result, calls `permissions.request` before any await (also on the options Connect button), re-checks when the popup regains focus, offers "Grant in a tab" as a fallback, and shows Brave Site access instructions when denied.

### 1.3.0
- **Amazon tracking lookups in a minimized window.** When the tracker's
  sidecar can't read an Amazon order's tracking (Amazon blocked it or it is
  signed out), the tracker queues a `TRACK_AMAZON` command for this browser.
  The extension opens that order's detail page and up to 3 Track package
  pages in one minimized window, closes it when done, and the tracker saves
  a tracking number on orders that have none (even in compare mode). Penn's
  call, 2026-11-15.
- It still never gets past a sign-in, CAPTCHA or block page: the run stops,
  the minimized window stays open for you, and the tracker sends one Pushover
  note. Orders for another tracker user are refused.
- Waits (leaves the command queued) while another Amazon run is going.

### 1.2.0
- **Amazon is now passive-only.** The extension reads the Amazon order pages
  you open yourself (Your Orders, order details, package tracking), sends a
  cleaned copy to your tracker's `/api/extension/amazon-page`, and the tracker
  parses and compares it. The extension never fetches, opens, navigates to or
  clicks anything on Amazon. Sign-in, CAPTCHA and block pages are ignored.
- Removed the automated Amazon sync (list/detail/tracking fetches, the
  SYNC_AMAZON and SYNC_AMAZON_ORDER commands, and the Amazon branch of the
  options-page backfill). Walmart, Costco and BigSky are unchanged.
- Identical pages are not resent within 10 minutes. Failed sends are queued
  (max 20 pages, persisted) and retried on the existing one-minute tracker poll.
- **Sync now** (popup button, or the tracker's Sync Amazon button via the
  command queue): opens ONE visible tab on Your Orders, walks the order-list
  pages back about 14 days (or to orders the tracker already has complete),
  then visits detail/tracking pages only for orders the tracker says need
  them, a few seconds apart, max 40 pages. Every page goes through the same
  passive capture path. Only a click starts it; no timers or alarms. If a page
  is a sign-in, CAPTCHA or block page the run stops and leaves the tab open.
- Toolbar badge shows pages sent today (amber with a count when pages are
  queued); the popup shows the last result.

### 1.1.78
- **Amazon card auto-assign still missed some orders after 1.1.77.** The
  rewards-rate regex only matched "Earns X% back[, extra Y%]" phrasing,
  but Amazon's payment box also uses "Get X% back, and additional
  reward on selected items..." on some orders (same physical card,
  different generic-promo copy — confirmed live against a real order).
  Broadened to match either verb.

### 1.1.77
- **Amazon card auto-assign never fired for orders where the same physical
  card has multiple saved bonus-rate tiers** (e.g. one Amazon Store Card at
  5%/6%/7% for base/Amazon Day/stacked promos) — the server correctly
  refuses to guess among same-last4 duplicates, but the extension never
  scraped the payment box's own "Earns X% back[, extra Y%]" text needed to
  disambiguate. Also scoped `paymentLast4` extraction to the actual
  payment-method box(es) instead of the whole page, matching a fix already
  shipped server-side in the sidecar — other "ending in ####" text
  elsewhere on the order page (gift card balance, promo upsells) could
  otherwise win the old whole-page regex search.

### 1.1.76
- **Fix: Amazon sync re-scraped the full 60-day window on every routine sync.** `startSync()` always used `min(lastSyncDate, 60 days ago)` as the scan floor, so once `lastSyncDate` was more recent than 60 days ago (the normal case after the first sync), the 60-day floor won every time instead of `lastSyncDate` — re-walking the whole window each sync. Now: no `lastSyncDate` (first sync) falls back to the 60-day floor; a `lastSyncDate` older than 60 days keeps scanning back to it for full catch-up; otherwise scans from `lastSyncDate` minus a 1-day overlap buffer.
- `noRushBonusPercent` was being extracted from the Amazon order page but dropped before it reached the returned order object — card sync never saw it. Now included.

### 1.1.75
- **BigSky: sync now confirms tracking submissions, not just requests them.** New `fetchNotCheckedInTracking()` calls `tracking.getNotCheckedInTracking` (real field shape confirmed via the spy panel: `tracking`/`trackingCreated`/`trackingId`/`carrier` — note `tracking`, not `trackingNumber`, unlike every other BigSky endpoint) and passes the list through `PUSH_BIGSKY_ORDERS` to `/api/bigsky/sync-orders`, which now flips `trackingSubmittedToBg` true for any matching order once BigSky itself confirms receipt — previously that flag was only ever set locally at submit time, with no verification it actually landed.

### 1.1.74
- **Fix: API_LOG messages crashed the background handler.** `appendApiLog()` returned nothing but the message handler called `.catch()` on it — a TypeError on every spy-panel API log entry. It now returns the write-queue promise.
- Popup sync summaries: `SyncResult`/`ImportResult` types now include the `verified` (Walmart) and `receiptsLinked`/`receiptsUnlinked` (Costco) counts the content scripts were already sending; `npx tsc --noEmit` is clean again.

### 1.1.73
- **Amazon: single-order rescrapes now respect the locked list too.** 1.1.70 added the skip to the main sync loop, but `scrapeAmazonOrders()` — the manual-rescrape entry point — never got the same filter, so re-triggering a scrape on a locked order still cost a full detail fetch. Now filters the incoming order-number list against `GET /api/orders/locked-order-numbers?platform=amazon` before the detail-fetch loop.

### 1.1.72
- **Amazon: sync no longer hijacks other open Amazon tabs.** `loadState()` was falling back to `chrome.storage.local` (a browser-wide shared store) when sessionStorage was empty, so every other open Amazon tab picked up the fresh pending-sync state on its next page load and started running the sync too. Fixed by removing the fallback — sessionStorage is per-tab, so only the initiating tab (which set the state via `saveState()`) auto-resumes across the pagination navigations. New-tab-from-popup flow still works because the background SW sends `START_SYNC` to the specific tab it opened, which then writes to that tab's sessionStorage.

### 1.1.71
- **Amazon + Walmart: skip store-pickup orders during scrape.** Pickup orders never ship to a group, so they don't belong in the tracker. Amazon triggers on "Ready for pickup / Pick up at / Amazon Locker / Fresh Pickup / Whole Foods Market" phrasing on the order card; Walmart triggers on "Free store pickup / Curbside pickup / Pickup at / Ready for pickup / Store Pickup". Skips run before the per-order detail fetch, so it's a real cost win too.

### 1.1.70
- **Amazon: skip locked orders during rescrape.** Fetches `GET /api/orders/locked-order-numbers?platform=amazon` from the tracker at scrape start and drops those order numbers from `allOrders` before the per-order detail-fetch loop. Locked orders reject writes server-side anyway, so the per-order detail fetch (which is where the rescrape cost lives) is pure waste. Graceful degradation: if the endpoint is unavailable, the sync proceeds without a skip (same behavior as before).

### 1.1.69
- **Amazon current-year: walk pages via live-tab navigation.** v1.1.68's same-origin fetch still came back as a SPA shell — Amazon's current-year orders page is fully React-rendered regardless of `Sec-Fetch-Site`. Static fetches just don't populate. New approach: `runSync` now uses the live tab itself for current-year pagination. Scrape the live DOM, get the Next link, save state (orders found so far, sinceDate, nextStartIndex) to `chrome.storage.local` + `sessionStorage`, then `location.href = '/your-orders/orders?startIndex=N&timeFilter=year-YYYY'`. The page reloads, the on-load handler reads the resume state, scrapes the new live DOM, and the loop continues. Past years still use `fetchOrdersPage` (Amazon SSRs old years). Bounded by the existing 500-order safety cap.

### 1.1.68
- **Amazon: same-origin fetch from content script.** v1.1.67 diagnostics showed pagination IS now detected (`startIndex=10`) but `fetchOrdersPage(10, 2026)` returns 0 orders — the page-2 fetch comes back as a SPA shell with no order links rendered. Theory: Amazon serves SSR HTML for same-origin requests and a CSR shell for cross-origin (Sec-Fetch-Site: cross-site) requests. Previously `fetchHtml` routed through the background SW (cross-origin); now it `fetch()`es directly from the content script which runs in amazon.com's origin. Past years worked either way because Amazon SSRs older orders regardless.

### 1.1.67
- **Diagnostic-only: forward Amazon scrape logs to background SW.** Scrape tab auto-closes when sync completes, taking DevTools with it — so we never get to read the new `[AMZ] pagination:` diagnostics added in v1.1.66. Now the Amazon content script mirrors every `console.log`/`console.warn` to the background service worker via `chrome.runtime.sendMessage({ type: 'SCRAPE_LOG' })`, where they persist. Read them via `about:debugging` → This Firefox → Reselling Tracker Sync → Inspect → Console.

### 1.1.66
- **Amazon pagination — wait for lazy injection, brute-force fallback, full diagnostics.** v1.1.65's text-based fallback still returned `null` for the user's Next anchor — either Amazon lazy-injects the pagination block after the order cards render, or the anchor's text doesn't match expectations. Three changes: (1) wait 1.5s on live DOM before reading pagination so lazy markup has a chance, (2) log fallback candidates' text/href for diagnosis, (3) brute-force fallback — when no Next link is detected but page 1 had orders, walk `startIndex += 10` until a page returns 0. Existing `hasOlder` check and 500-order cap still bound the loop.

### 1.1.65
- **Amazon pagination selector — markup-change fallback.** v1.1.64 still stopped at 9 because Amazon changed the "Next page" wrapper. The link is no longer inside `.a-pagination .a-last` — it now ships with a `ref_=ppx_yo2ov_dt_b_pagination_1_2`-style ref attribute and unrelated parent classes. `getNextStartIndex` now falls back to scanning every `<a href*="startIndex=">` whose text starts with "Next" or contains "→", so it survives future markup churn.

### 1.1.64
- **Amazon current-year pagination fixed.** v1.1.62's "live DOM as page 1" hotfix worked for the first 9 orders but stopped there: the live DOM is Amazon's default ~30-day view with no "Next page" link, so `getNextStartIndex(liveDom)` returned `null` and we exited the loop on page 1. Result: out of 57 orders in the year, only 9 got scraped. Switched to: try `fetchOrdersPage(0, year)` first (year-filtered view with full pagination); only fall back to live DOM when the fetched view returns 0 orders. Past years still go through the year-filtered fetch as before.

### 1.1.63
- **Amazon split-shipment tracking from the LIST page.** Real fix for "5 orders shipped overnight, only 1 got tracking." On split-shipment orders, Amazon's detail page often only has preship/cancel URLs because the post-ship state hasn't aggregated yet — but the orders LIST already shows a "Track package" button per shipment (`/gp/your-account/ship-track?itemId=…&packageIndex=N&orderId=…&shipmentId=…`). `scrapeDoc` now captures those URLs into a local-only `_listTrackingUrls` field on each scraped order, and `fetchOrderDetails` merges them with the detail-page URLs before walking through tracking extraction.
- **Skip preship / cancel-items pages.** The selector `a[href*="progress-tracker"]` was matching `/progress-tracker/package/preship/cancel-items?orderID=…` URLs which contain no tracking. They burned through the 8-page budget and (for orders with ONLY preship URLs rendered) caused the whole order to end up with empty tracking. Path-keyword filter added: `preship`, `cancel-items`, `return`, `refund`, `replacement`.
- **Reject empty tracking strings.** An empty `""` was leaking through the final dedupe (the superstring filter let it survive because every non-empty other made `"".startsWith(other)` false). Added a `length >= 8` filter before the dedupe.

### 1.1.62
- **Hotfix: Amazon page-1 read live DOM again.** The 1.1.61 multi-year refactor switched page 1 to `fetchOrdersPage(0, year)` for all years. The fetched current-year page returned zero order links (`[AMZ] scrapeDoc found 0 order links: <empty string>`) and the entire sync stalled before tracking extraction could even start. Restore the live-DOM path for the current calendar year; past years still go through `fetchOrdersPage` with `timeFilter=year-YYYY`.

### 1.1.61
- **Amazon: multi-year scrape via `timeFilter=year-YYYY`.** Without the param, Amazon's `/your-orders/orders` page only returns ~30 days regardless of how far back the user wants to scrape. We now iterate calendar years from the current year back to `sinceDate.getFullYear()` and pass `timeFilter=year-YYYY` on each fetch. The existing `hasOlder` check inside `scrapeDoc` ends the scrape at `sinceDate`. Page-1-from-live-DOM optimization removed (we always fetch now); cap raised 200→500 to give multi-year spans room.
- **Walmart delivery photos: fetch bytes in background SW.** The signed Walmart photo URLs (`receipts-query.edge.walmart.com`) require the user's session cookies — server-side fetch returns HTTP 401. The background SW now fetches with `credentials: 'include'` and forwards base64 + mime back to the content script, which threads them through to `/api/import`. The server prefers the inline bytes when present and decodes directly. Amazon's S3 path is unchanged (its signed URLs are self-contained).

### 1.1.60
- **Delivery photo capture (Amazon + Walmart).** When the order's tracking / detail page exposes a proof-of-delivery image, we forward the URL to the tracker and the server downloads the bytes immediately as an `OrderAttachment` row (the URLs are signed and expire — Amazon's S3 link is good for 3 days, Walmart's proxy similar). Selectors: `img.photo-on-delivery-img-thumb` on the Amazon `/progress-tracker/` page (also reads `data-src` for lazy-loaded variants), and `img[alt="Proof of delivery location"]` on the Walmart order detail page. Server-side: new `lib/deliveryPhoto.ts` + `/api/import` accepting `deliveryPhotoUrl` per row. Idempotent — re-syncs don't double-attach.
- **Extension shared secret (`X-Extension-Secret`).** Counterpart to the new tracker-side `EXTENSION_SHARED_SECRET` env gate. The Options page auto-generates a 32-byte hex value on first load (no buttons — appears in the password field, you paste it into the tracker `.env`). Sent on every fetch alongside `X-Extension-User-Id` / `X-API-Key`. Opt-in: tracker only enforces when the env var is set.
- **API Spy → tracker error forwarding.** When the spy sees a non-2xx response on `cardcenter.cc`, `buyinggroup.com`, `bfmr.com`, or `bigskybuyers.com`, fire a debounced POST to the tracker's `/api/api-errors` ingest endpoint so those failures land in the central `/api-errors` UI alongside server-side errors. 60-second per-endpoint dedupe so retries don't multiply rows.
- **BG `edit_commitment` auto-sync.** When the spy sees a successful POST to `buyinggroup.com/v1/commitment/(edit|create|delete|update|cancel)`, schedule a debounced (5s quiet window) POST to the tracker's `/api/buyinggroup/sync-commitments` so edits on bg.com show up locally without you having to click "Sync from BG".
- **Telemetry on `triggerSyncInBackground`.** Adds `[BG] triggerSync` log lines at every step (entry args, active-tab reuse decision, current window resolution, tab create + result, page-load wait + outcome, content-script ping result, injection result, START_SYNC delivery). Diagnostic aid for the intermittent "scrape didn't open a tab" issue — next time it happens the service worker console will tell us exactly where the chain broke.

### 1.1.59
- **Amazon: catch tracking on the new package-tracker UI.** Amazon rolled out a `pt-delivery-card-wrapper` layout where the tracking number lives in `<div class="pt-delivery-card-trackingId">Tracking ID: …</div>` and "See all updates" is a modal trigger with `href="#"` — there's no ship-track sub-link to follow. We now (a) explicitly target `.pt-delivery-card-trackingId` and any `[class*="trackingId"]`, (b) widen the tracking-page selector to include `/progress-tracker/` and `/package-tracking/` URLs alongside legacy ship-track, and (c) scan the order detail page itself, so an inline pt-card no longer gets missed. Bumped the per-order tracking-page cap from 3 to 8 (split shipments exceeded the old cap), preserved UPS 1Z numbers that legitimately end in a letter (the trailing-letter strip was corrupting valid UPS IDs), widened carrier-link param matching (`tracking_number`, ontrac, lasership), and added a warn log when a fetched tracking page yields zero matches so future misses are diagnosable.

### 1.1.58
- **Amazon Business orders are now skipped at scan time.** The 113- prefixed IDs returned a "we can't find that order" page when we tried to fetch detail. We now detect the not-found markup and drop the row instead of pushing an empty order to the server.
- **Amazon No-Rush delivery detection.** When the order detail page shows the supplemental "Earns extra N% on items using No-Rush delivery" disclosure, capture `noRushBonusPercent` (e.g. 2 for "extra 2%") and forward it to the server. The server flags the order with `delayedShipping=true` and persists the bonus on the new `noRushBonusPercent` column.
- **Sync banner cards stay until manually dismissed.** Removed the 30s auto-dismiss so you can come back and see what happened after walking away.
- **Pop-out window fixed in Firefox.** Path was `popup.html?standalone=1` (which only exists in Chrome's flat build) — now correctly `popup/popup.html?standalone=1`.

### 1.1.57
- **Critical: forward `paymentLast4` to the server.** Content scripts have been scraping last-4 since v1.1.51 and showing it in `[AMZ]` / `[WM] detail` logs, but `handlePushOrders` in the background script projected the order body for `POST /api/import` and silently dropped the field. Server logs confirmed: `[import] no paymentLast4 scraped for Amazon #114-0396526-8799400` even though the extension's content-script log line for that same order said `last4: 1007`. Card auto-assignment has been broken since the feature was added. Now passes through when scraped.

### 1.1.56
- **Scrape tabs open in your current window now.** The old behavior queried for any existing Amazon/Walmart tab (in any window) and hijacked it — a problem when you have product tabs open in other windows you're actively tracking. Now: if your active tab is already on the right host, scrape in place; otherwise open a fresh tab in your current window. Never reuses tabs in other windows.
- **Scrape tab auto-closes when done.** Background tracks tabs it opened and closes them ~2s after `SYNC_DONE` / `SYNC_ERROR` (delay so the toast is briefly visible).
- **Closed-mid-scrape recovery.** If you close a tab the extension opened before the scan finishes, background broadcasts a `SYNC_ERROR` ("tab closed before scan finished") so the tracker banner doesn't hang.
- **Sync banner pinned to bottom-right.** Previously the banner would mount inside an in-page `[data-rt-sync-target]` element when present. Next.js client re-renders could detach/re-create that element, causing the banner to drift (e.g. under the "New Order" button on `/orders` refresh). Now always pinned to `document.body` with `position:fixed` so it can't relocate.
- **"verified" instead of "updated" when nothing changed.** Result summary now distinguishes `N updated` (orders with field changes) from `N verified` (orders re-checked with no changes). Requires tracker 2026-06-23+ which returns the new `verified` count.
- **Popup only flags extension updates.** The popup used to show "update available: app v…" when the tracker dashboard had a newer version. Per separation of concerns, the popup is the extension's surface — it now only flags extension updates. Dashboard updates surface inside the dashboard itself.

### 1.1.55
- **Amazon last-4 actually works now.** v1.1.54 extracted from `detailDoc.body.innerText`, but DOMParser-created docs have no layout — `innerText` is `""`, and `??` only falls through to `textContent` on null/undefined, so the empty string silently won the chain. Switched to scanning `documentElement.outerHTML` (same approach as Walmart). The `<span class="a-color-base">ending in 1007</span>` Amazon emits in the Payment Method section now matches the first pattern cleanly.

### 1.1.54
- **Walmart + Amazon last-4: tighter text regex.** v1.1.53's catch-all `\W{2,}\s*(\d{4})` matched four-digit years (real example: extension captured `2026` from an order placed on `2026-06-22`). Replaced with a fixed list of explicit card patterns (`ending in 1234`, `**1234`, `xxxx1234`, unicode bullets, HTML entities) tried in order.
- **Amazon last-4 from detail page too.** List card often omits the payment method; detail page reliably shows "Visa ending in 1234". Detail extraction added, propagated to ScrapedOrder, logged on `[AMZ] tracking for` line.

### 1.1.53
- **Walmart last-4: pull from NEXT_DATA JSON first.** v1.1.51's visible-text regex never fired because Walmart embeds the card under JSON keys (`lastFour`, `lastFourDigits`, `cardLast4`, `last4`, `cardNumberLast4`, `accountNumberLast4`) in NEXT_DATA, not in user-facing text. Try each of those keys before falling back to a broader text regex. Detail log line now ends with `last4: 1234 [json:lastFour]` or `[text]` so we can verify the path.
- **Amazon last-4 regex broadened** to cover unicode bullets / x-runs (`Visa ••1234`, `xxxx1234`). Adding-order log line now includes `last4: 1234` so we can spot missed captures.

### 1.1.52
- **Side-by-side sync banners.** When Amazon + Walmart finish around the same time the status cards now lay out horizontally (wrap to a second row if there's no room) instead of stacking on top of each other.
- **Clickable sync banners.** Done cards include the import's `eventId`, so clicking the card jumps to `/sync-history?event=<id>` on the tracker — the new history page shows per-order field diffs for that scrape.

### 1.1.51
- **Walmart item descriptions: stop polluting with "Walmart.com".** The detail-page script-tag scan used to match any `"name": "..."` JSON field, which on Walmart pages often landed on a seller/brand/category name rather than the product. Dropped bare `name` from the regex (productInfo.name is still reached via the direct NEXT_DATA path), and added a final sanity check that rejects `Walmart.com` / `Walmart` / `Loading` if they leak through any path.
- **Walmart payment last-4 from detail page.** The order list rarely shows the card; capture the `ending in 1234` / `••1234` / `**1234` line from the detail HTML too. Enables card auto-assign on import to actually work for Walmart.

### 1.1.50
- Diagnostic logging on Walmart sync: `[WM/diag] <orderNumber> status: <status> candidates: <n1>[origin], <n2>[origin], ...` for every order whose detail-fetch ran. Lets us see exactly which tracking-shaped numbers are in Walmart's HTML and where each came from (NEXT_DATA trackingNumber field, a stray 20-22 digit run in some other JSON blob, etc.). Will use this to design a smarter filter.

### 1.1.49
- **Removed Walmart order-number tracking fallback.** v1.1.44 added a fallback that wrote the Walmart order number as the tracking value when only internal `555…` IDs were filtered out. Walmart embeds 555-prefixed IDs in every order's NEXT_DATA — including not-yet-shipped orders — so the fallback fired on every sync and overwrote orders with fake tracking. Real carrier numbers (UPS / FedEx / USPS) still flow through unchanged. If you need the Walmart order number on a specific order, set it manually.

### 1.1.48
- Sync-status banner: when the tracker page provides a `[data-rt-sync-target]` mount point (orders page in v1.1.48+ tracker), render the status inline there instead of floating in the bottom-right corner. Same status content; just lives next to the Sync buttons where it makes contextual sense. Falls back to floating bottom-right on pages without the mount point.

### 1.1.47
- **Faster sync after click.** Chrome MV3 caps `chrome.alarms` at 1-minute periods, so a queued sync could wait up to 60s for the background to wake. The tracker-status content script (already running on tracker pages) now sends a `POLL_COMMANDS_NOW` message to the background every 15s, and on page load. Background rate-limits to one real poll per 10s. Net: clicking Sync in the tracker UI now fires within ~15s.

### 1.1.46
- **Backfill: Walmart support** — the "Backfill missing data" button on the Options page now backfills Walmart orders too (was Amazon-only). Walmart detail page is parsed via `__NEXT_DATA__` for item name + shipping address; Amazon path unchanged.
- Pairs with the tracker-side fix that respects `X-Extension-User-Id` (the previous "Nothing to backfill" message was the tracker returning 0 orders because session auth was missing).

### 1.1.45
- Amazon + Walmart: capture payment-method last 4 digits when present in the order card text (matches `ending in 1234` / `****1234` / `..1234`) and pass as `paymentLast4` on the import payload. Tracker uses this to auto-assign one of the user's saved cards when it matches uniquely.

### 1.1.44
- **Walmart order-number fallback bug fix.** v1.1.43 fell back to the order number whenever the tracking list was empty after filtering — even when Walmart hadn't actually returned any internal `555…` ID. Now only falls back when an internal-ID was specifically filtered. Orders that genuinely have no tracking (haven't shipped yet) are left with no tracking instead of getting the order number fabricated as one.
- **Walmart product name** — prefer `[data-testid="productName"]` (the actual product name Walmart renders for each order row) over the more permissive selectors. Reject "Walmart.com" / "Walmart" / "Loading" generic chrome that occasionally leaked through.
- **Live sync-status banner on the tracker page** — new content script `tracker-status.ts` injects a small floating banner in the bottom-right of the resell-tracker UI showing per-platform sync state (Syncing… / Sync done · N new, M updated / Error: ...). Reads `*SyncStatus` from `chrome.storage.local`. Self-filters to only render on the configured trackerUrl hostname. Auto-dismisses done/error after 30s; can be dismissed manually.

### 1.1.43
- Walmart: when an order has no real carrier tracking number after filtering Walmart's internal `555...` IDs, fall back to using the Walmart order number (digits only, no dashes) as the tracking value. Lets buying groups identify the shipment via Walmart's own system when no UPS/FedEx/USPS tracking is available.

### 1.1.42
- Tighten Amazon promo-card filter. 1.1.41 matched on card names anywhere in the card text, which would have false-positive on real orders paid with an Amazon Visa (payment method string contains the card name). New filter requires either an "Apply now" CTA OR cost=$0 AND a specific promo phrase (Earn X%, Get the Amazon Visa, No annual fee, Card Member, etc.) — none of which appear in the payment-method portion of real orders.

### 1.1.41
- Amazon: skip promotional cards (Amazon Business Card, Prime Visa, Amazon Store Card, etc.) that get injected into the orders DOM with order-detail-style links. They had real-looking order IDs in `113-...` format but didn't resolve in the user's account.
- Amazon: log every added order's cardText snippet so future false positives are easy to diagnose without rebuilding.

### 1.1.40
- Walmart: filter out Walmart's internal tracking IDs (start with `555`, 18+ digits, e.g. `55533883340850446553`) — these aren't real carrier numbers and don't track on UPS/FedEx/USPS. Genuine FedEx numbers starting with 5 (typically 12-15 digits) are kept.
- Walmart: also drop the order number itself if it leaked into the tracking-number list.
- Capture full order placed timestamp (with time) from Walmart's `__NEXT_DATA__` instead of truncating to YYYY-MM-DD. Amazon: added detail-page time-candidate probe that logs ISO/JSON/data-attribute candidates for later refinement.

### 1.1.39
- Walmart scraper: broader cancelled-order detection. Previous regex caught only literal "cancelled/canceled" inside the order DOM block, missing Walmart's separate cancel banner ("we had to cancel these items", "won't be charged", "released the temporary hold"). Now matches all common cancel-banner phrases.
- Log a blockText snippet on every added Walmart order so future cancel-detection failures can be diagnosed from the service worker console without code changes.

### 1.1.37
- Bump dev mode API spy response capture limit from 1000 to 2500 chars to avoid truncating larger API responses (e.g. CardCenter Submissions)

### 1.1.32
- Fix blank receipt: capture .MuiDialog-paper (the card content) instead of role=dialog outer element which has fixed positioning and renders off-screen in a standalone HTML file

### 1.1.31
- Fix Costco receipt capture: detect canvas-rendered receipt (Costco renders receipt as PDF onto canvas); use toDataURL() to capture pixels as PNG data URLs embedded in the saved HTML instead of blank outerHTML

### 1.1.30
- Fix Costco receipt HTML capture: wait for "Print Receipt" button to appear inside the dialog (confirms receipt content is fully rendered) before capturing outerHTML
- Capture page's MUI/emotion style tags and external stylesheets alongside the dialog HTML so the saved receipt renders correctly when opened

### 1.1.29
- Fix Costco receipt HTML capture: replace fixed 2s wait with a poll-based wait (up to 6s) for the dialog to appear; try multiple selectors including `.MuiDialog-paper` and "Print Receipt" text fallback
- Server now saves Costco's rendered receipt modal as an HTML attachment instead of a custom-generated PDF

### 1.1.28
- Costco receipt sync: pass captured modal HTML to server; server saves it as HTML attachment instead of generating a low-quality PDF
- Fix receipt interceptor: detail responses (1 receipt) now overwrite the list entry so full item data is used instead of minimal list data
- Add "Reset all (re-import)" button to /costco debug page to unlink and re-import receipts with corrected HTML

### 1.1.21
- Add Costco warehouse receipt sync: fetches all in-warehouse receipts for the sync date range, generates a thermal-receipt-style PDF for each, and stores it as an attachment on the matching order. Receipts are auto-linked when exactly one order shares the same date; ambiguous matches surface as a link prompt on the order detail page.

### 1.1.20
- Fix Costco sync crash when API returns null status or carrierName on a line item
- Fix Costco getAuth returning empty clientId when /gettoken succeeds but URL lacks the account UUID path
- Fix upgradeUrl() incorrectly upgrading http://localhost to https://
- Fix Amazon clearState() called before detail-fetch loop; moved to after pushOrders succeeds so a tab close mid-fetch no longer silently drops scraped orders
- Fix Spy and Spy+Reload buttons showing success when injection fails on a restricted page
- Fix Walmart year-flip misfiring on near-future delivery date strings (e.g. "Delivering on Jan 5")

### 1.1.19
- Dev mode: move hostname input to its own row, show Spy and Spy+Reload as equal-width buttons below

### 1.1.18
- Fix dev mode spy missing page-load requests: inject at navigation start (loading) instead of after page completes

### 1.1.17
- Add "Spy & Reload" button in dev mode: injects the API spy then immediately reloads the tab, capturing page-load requests in one click

### 1.1.16
- Add pop-out button (↗) to open popup as a persistent standalone window that stays open during syncs and dev mode spying

### 1.1.15
- Fix cancelRequested not reset on page-navigation sync resume (could permanently abort syncs after a cancel)
- Fix onUpdated listener leak when 10s tab-load timeout fires before page completes
- Fix appendApiLog race condition in dev mode (concurrent writes could drop entries)
- Fix fetchUsers crash when background returns non-array response
- Fix BigSkyBuyers tRPC response not null-guarded (auth errors threw confusing TypeError)
- Fix BigSkyBuyers popup status showing "+0 new" on live updates (now consistent with stored display)
- Fix backfill requests missing X-API-Key header (caused 401 on authenticated deployments)
- Fix badge showing "+undefined" when server omits imported count from response
- Remove dead duplicate Walmart address DOM fallback block

### 1.1.14
- Fix Firefox pinned toolbar icon: use SVG instead of PNG for action icon (Firefox supports SVG; PNG toolbar rendering was silently failing)

### 1.1.13
- Add dev mode API spy: toggle in popup, enter any hostname, click "Spy Now" to intercept all fetch/XHR on that tab; logs show live in popup with click-to-expand request/response bodies and Copy JSON export

### 1.1.12
- Fix pinned toolbar icon missing on HiDPI/Retina displays: add 32px icon variant Firefox uses for high-DPI toolbar

### 1.1.11
- Fix blank toolbar icon: source PNG files were empty/transparent; replaced with dark gray background and white $ symbol matching app theme

### 1.1.10
- Fix blank toolbar icon in Firefox: use `browser.action.setIcon()` (Firefox native API) instead of `chrome.action.setIcon()` which is not available in Firefox background pages

### 1.1.9
- Fix blank toolbar icon in Firefox MV3: call `chrome.action.setIcon()` explicitly at startup since Firefox often ignores `default_icon` in the manifest

### 1.1.8
- Fix blank toolbar icon in Firefox: PNG files declared RGB in header but contained RGBA data; Firefox is strict about this while Chrome is not

### 1.1.7
- Fix Walmart order detail scraping: cost, item name, and shipping address now correctly extracted from `__NEXT_DATA__` JSON (versioned groups key, `priceDetails.grandTotal.value` for cost)

### 1.1.6
- Fix Firefox blocking HTTP requests to local IPs — override default CSP that adds upgrade-insecure-requests

### 1.1.5
- Try XHR instead of fetch in background for Firefox local network compatibility

### 1.1.4
- Fix Firefox network error: route user fetch through background to bypass local network access restrictions

### 1.1.3
- Fix Firefox options page user fetch (remove Content-Type header that triggered CORS preflight)

### 1.1.2
- Fix "Could not load users" error in Firefox options page — fetch users directly instead of routing through background

### 1.1.1
- Fix missing toolbar icon in Firefox

### 1.1.0
- Add Firefox support with AMO-signed XPI (requires Firefox 128+)
- Bump minimum Firefox version to 128 for MAIN world content script support

### 1.0.2
- Add Costco online order scraping via GraphQL API
- Bulk backfill button for existing Amazon orders missing item descriptions or shipping addresses
- Fix calendar icon invisible in dark mode on options page
- Add payment due date field support

### 1.0.1
- Fix popup status not updating when opened mid-sync in a new tab — now tracks live status via `chrome.storage.onChanged`

### 1.0.0
- Initial release

### Loading the Amazon passive-capture build (1.2.0)

- Brave / Chrome: `brave://extensions` (or `chrome://extensions`), turn on Developer mode, Load unpacked, pick `dist/`.
- Firefox: `about:debugging` > This Firefox > Load Temporary Add-on, pick `dist-firefox/manifest.json`. Firefox treats host access as opt-in: open the popup and press "Grant access" if it shows.
