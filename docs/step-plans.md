# Step plans: the tracker tells the extension what to do

Status: design, 2026-11-26. Pilot: `SCRAPE_EGIFT`.

## Why

Every flow change needs an extension build, a merge, a Brave clone update and a manual reload. On
11-26, diagnosing one eGift failure took three releases (1.3.9 → 1.4.0 → 1.4.1). Scrape config (1.4.0)
already moved selectors, labels, regexes, URLs and timeouts to the tracker. What is still compiled in is
the flow: which page to wait for, what to click, in what order, what to read and where to send it.

Goal: a page change or a reordered flow ships as a tracker deploy. A release is needed only for a new
host, a new step type, a new permission, or an interpreter bug.

## Constraint

MV3 forbids remote code. `chrome.scripting.executeScript` can only run functions bundled in the
extension; it can pass them data. So the tracker sends a **plan** (JSON), and the extension
**interprets** it with a fixed step vocabulary. Each step type is extension code. There is no eval, no
`Function`, no script strings, and no remote script.

## Shape

The tracker serves `GET /api/extension/plans`, the same way it serves scrape config: a version, an ETag,
a validator that is identical on both sides, and a bundled default copy in the extension. A command
names its plan (`SCRAPE_EGIFT` → plan `costcoEgift`). When the plan is missing, fails validation, or is
older than the bundled copy, the built-in runner (today's code) runs instead. The report says which
one ran: `runner: "plan v7"` or `"builtin"`.

```jsonc
{
  "version": 1,
  "plans": {
    "costcoEgift": {
      "hosts": ["www.memberedelivery.com"],        // the plan's own; never a host on the bundled denylist
      "inputs": ["link", "email"],                  // what the command payload provides
      "limits": { "steps": 400, "runMs": 300000 },  // capped again by the extension
      "steps": [
        { "id": "open",  "do": "open", "url": "$link" },
        { "id": "first", "do": "wait", "any": [
            { "when": { "exists": "#p2, input[type=email]" }, "go": "email" },
            { "when": { "clickable": "Access eGift" },        "go": "list" },
            { "when": { "label": "Code:" },                   "go": "cards" } ],
          "timeout": "page-timeout" },
        { "id": "email", "do": "fill", "selector": "#p2", "value": "$email", "submit": true },
        { "id": "list",  "do": "wait", "any": [ { "when": { "clickable": "Access eGift" }, "go": "titles" } ],
          "timeout": "email-no-response", "alert": "email-rejected" },
        { "id": "titles", "do": "read", "into": "titles", "all": "section.order-item .order-item-title" },
        { "id": "access", "do": "click", "clickable": "Access eGift", "follow": "new-tab-or-same", "retryKeepInTab": true },
        { "id": "cards", "do": "repeat", "max": 60, "steps": [
            { "do": "wait", "until": { "label": "Code:", "changed": true }, "timeout": "ended-early" },
            { "do": "read", "into": "card", "secret": ["code", "pin"],
              "fields": { "code": { "label": "Code:" }, "pin": { "label": "PIN:" }, "counter": { "selector": "#wdt-page-counter" } } },
            { "do": "shoot", "selector": "#print-content-section, #body-canvas", "into": "image" },
            { "do": "post", "to": "egift", "body": { "card": "$card", "titles": "$titles", "image": "$image" } },
            { "do": "stopIf", "when": { "counterAtEnd": "$card.counter" } },
            { "do": "click", "selector": "input[id$=wdt-nav-next]", "orText": "^next\\b", "else": "ended-early" } ] }
      ]
    }
  }
}
```

The `costcoEgift` scrape-config site moves into the plan, so a plan is self-contained.

## Step vocabulary (v1)

| Step | Does | Notes |
|---|---|---|
| `open` | Opens a background tab on `url` | URL from an input only; its host must be one the plan lists |
| `wait` | Polls until one of `any[].when` holds, then jumps to `go` | `timeout` and `alert` name the failure code; a bot check always fails as `bot-check` |
| `click` | Clicks by `selector`, by `clickable` label, or by `orText` regex | `follow` adopts a tab the portal opens (the opener rule from today) |
| `fill` | Sets an input's value and optionally submits | `value` comes from **inputs only**, never from a page read |
| `read` | Reads fields (by label, selector or regex) into a run variable | `secret` fields are never logged or reported |
| `shoot` | Photographs an element (debugger) | As in egiftShot today |
| `post` | Sends a body to a **named** tracker endpoint | The name is one segment under `/api/extension/`; a plan never gives a path |
| `repeat`, `stopIf`, `go`, `fail` | Control flow | Loop and step counts are capped |

Conditions: `exists` (selector), `clickable` (label), `label` (labelled value present), `text` (body
regex), `changed` (differs from the last read), `counterAtEnd`. All run through one bundled page
function, like `pageText` today.

## Safety rules (enforced by the extension, not trusted from the plan)

1. **Hosts.** A plan may open and act only on the hosts it lists, and the list is part of the signed
   file. A host must be a public https hostname and must not be on the bundled **denylist**
   (`hostDenied` in `src/lib/plan2.ts`): the source of the plans and of extensions (GitHub, the browser
   extension stores), account and sign-in hosts, email, password managers, payment providers, card
   issuers, brokers, and any host with a label such as `login`, `signin`, `sso`, `auth`, `accounts`,
   `mail`, `pay`, `checkout`, `wallet`, `gov`, or a label containing `bank`. The tracker's own host, and
   any host on the same site as it, is refused when the plan runs (only the run knows the tracker). The
   denylist is code: a plan cannot lift it, and only a release changes it. Browser and extension pages
   are out of reach because only `https` is accepted. Tabs the user opened are never read, clicked or
   closed.
2. **Data flow.** Page reads can go only to the tracker, and only to `/api/extension/<name>`: a `post`
   gives an endpoint name (lowercase letters, digits and single dashes, one path segment), the prefix is
   code, and the extension's own control endpoints (`pair`, `commands`, `plans`, `scrape-config`) are
   never a target. `fill` and `open` take values only from the command inputs. A plan cannot copy text
   from one site into another site or into a URL.
3. **No code.** Selectors and regexes are data, compiled in try/catch. The only main-world script is the
   bundled `keepInTab`.
4. **Secrets.** Card codes, PINs, emails and links are never logged or reported. The report is counts,
   the step id that failed, and a failure code (as today), plus a step trace of ids and timings, with no
   values.
5. **Budgets.** Bundled caps on steps, loop iterations, run time and open tabs. The plan's own limits
   can only be lower.
6. **Versions.** Plans are monotonic and validated like scrape config. An invalid or older plan is
   never applied; the built-in runner runs instead.
7. **Who can send one.** The plan endpoint sits behind the shared secret (pairing, 1.4.4).

### Open risk: an action on a plan host

Within a host it lists, a plan can click any button. A bad plan, or someone on the LAN tampering
with plain-HTTP traffic to the tracker, could click Cancel on an Amazon order. Two mitigations:

- **Action denylist (v1, cheap).** `click` refuses elements whose text matches a bundled pattern
  (cancel, delete, remove, place order, buy, pay, return, sign out). It is coarse but stops the
  costly mistakes.
- **Signed plans (built).** Plans are signed with Ed25519 (WebCrypto), and the extension bundles the
  public key (`src/lib/planKey.ts`; an empty key means remote plans are never accepted). Someone tampering
  with LAN traffic cannot forge a signature. The signing key is a GitHub Actions secret in the tracker
  repo, in an environment only the `main` branch can use. Plans are **signed on merge** (see below):
  nobody signs by hand. The tracker serves
  `GET /api/extension/plans` as `{ plans: "<exact text>", sig: "<base64>" | null }` (ETag, 304).
  The extension (`src/lib/planRemote.ts`) fetches it with the scrape-config refresh and stores
  `{plans, sig}` only when the signature verifies, the plan file validates, and its version is not
  older than the stored or bundled one. Any failure keeps the previous plans and records a status
  (no-key, no-sig, bad-sig, invalid, older, fetch-error, no-webcrypto, http-N), shown next to the
  scrape-config status. The stored copy is re-verified before each run; if it fails, or is older than
  the bundled plan, the bundled plan runs. Ed25519 needs a browser with WebCrypto Ed25519; without
  it the status is no-webcrypto and bundled plans are used.

### Signed on merge (2.0.0)

The trust anchor is the merge to the tracker's `main`. A plan change is a pull request that edits
`config/plans.json` and bumps `version`; CI checks its structure with the mirrored validator. On the
push to `main`, the tracker's `Sign plans` workflow signs that exact file and publishes `plans.json`
and `plans.json.sig` together on the bot-owned `signed-plans` branch. It refuses to run for any other
branch, and the signing key's environment accepts `main` only, so a pull request cannot reach the key.

The running tracker fetches the pair from that branch every few minutes, verifies the signature
against its bundled public key (`config/plans.pub`), validates the file, refuses an older version, and
only then serves it. It keeps the last good pair on its data volume for restarts and falls back to the
copy built into its image. A pair that is missing, unsigned, tampered with or invalid is logged and
never served. The extension then verifies the same signature again with its own bundled key, so
neither the tracker nor the network is trusted with plan content.

So a merchant change needs no manual signing, no tracker deploy and no extension release. What a
merged plan can do is bounded by the rules above, which are extension code: the host denylist, the
endpoint prefix, the click and fill deny rules and the caps.

## Diagnosis without a release

- Each run posts its step trace (ids, which condition matched, timings; no values) with the result,
  so a failure names the exact step and the page state flags it saw.
- `dryRun: true` on a command runs `open`, `wait`, `read` (non-secret fields) and `click` on
  navigation only. It skips `fill`, `post` and `shoot`, and reports the trace. This replaces
  "add logging, release, reload, retry".

## Testing

- The interpreter takes a tab driver interface. Node tests run plans against a fake driver that
  serves page states, the same way `egiftRun` could be tested but is not today.
- The validator and its fixtures are shared between the repos, as scrape config is.
- The pilot passes when the `costcoEgift` plan gives the same report as the built-in runner on a
  real order (counts, images, named, mismatched). Penn triggers that run; nobody edits cards.

## Rollout

1. Interpreter, validator, bundled `costcoEgift` plan, fake-driver tests. The built-in runner stays
   as the fallback. Extension 1.5.0.
2. Tracker: `config/plans.json`, `GET /api/extension/plans`, the same validator, trace storage and a
   trace view on the command log.
3. Pilot `SCRAPE_EGIFT` on one order, then make the plan the default. Keep the built-in runner for
   two releases.
4. Move `TRACK_CARRIER` and `VISIT_AMAZON`. Costco sync (GraphQL) needs a `fetchJson` step on an
   allowed host and is out of scope for v1.
5. v2: signed plans (extension side built; public key in `planKey.ts`).

## Format 2: generic plans (1.8.0)

A format-2 plan (`"format": 2`) names its own `hosts`, typed `inputs` and `steps`. Hosts come from the
signed file (manifest `host_permissions` is `https://*/*`), so a new merchant needs no release; the
bundled host denylist (Safety rule 1) still applies. The
steps are `open navigate wait click fill select key scroll read image pdf fetch download set if each
break stop post fail pause shoot`. `post` with `to: "result"` sends `{commandId, plan, planVersion, data, files}`
to the tracker's `/api/extension/plan-result`, where a handler keyed by plan name takes over. Any other
`to` is an endpoint name: the data is posted as the body to `/api/extension/<name>` (Safety rule 2). A plan
file may map a command type to a plan (`commands: {FETCH_RETURN_LABEL: "amazonReturnLabel"}`); a
command that cannot run its plan falls back to the built-in runner. `RUN_PLAN` `{plan, inputs}` runs
any plan by name.

Hard rules no plan can override: password and payment-card inputs are never filled; controls labelled
place order, buy, pay, checkout, transfer, withdraw, send money, delete, cancel order, sign out, redeem or apply to balance are
never clicked (a plan may add words, never remove any); no cookie or storage reads; a value read from
one site is never put in a URL or body for another site; files are checked by magic bytes and size.

Interpreter 3 (1.9.0) adds the `pause {minMs, maxMs}` step (a random delay), `optional: true` on `wait` (a timeout
moves on, so a plan can branch with `if`), the `title` condition (a regex on the tab title) and the `pageWindow`
capability: every page a plan opens is in a minimized, unfocused window (a background tab where that fails),
closed with the run and closed on worker start if a run was cut short.

Interpreter 4 (2.0.0) takes hosts and endpoint names from the signed file for both formats: the bundled host
allowlist and endpoint tables are gone, replaced by the bundled denylist and the fixed `/api/extension/` prefix.
A plan that posts to a name other than `result` or `egift` must say `minInterpreter: 4` (the validator insists),
so an older extension reports "too old" instead of calling the plan invalid.

Interpreter 5 (general plan features; a plan that uses any of them says `minInterpreter: 5`, which the validator insists on, so an older
extension marks the plan unavailable and falls back to the built-in runner or "unknown command" instead of misrunning it):

- `wait` with `show: true` brings the page to the front (its window made normal and focused, a `!` badge on the toolbar icon) after
  `showAfterMs` (default 20000) while the condition still does not hold, so a person can clear a bot check or click through by hand.
  `timeoutMs` may then be up to 600000 (ten minutes; 300000 without `show`). The window is minimized again when the wait ends, on a
  match or a timeout. Nothing in a plan solves or clicks inside a check.
- `click` with `follow: true`: when the click opens a new tab (a portal link), the run carries on in that tab (it counts against the tab
  cap and is closed with the run); when none opens within six seconds it stays in the same tab.
- `click` with `text`: a regex over the text of leaf elements of any tag, for controls that are styled divs or spans. The click deny
  rules apply as for any click.
- `shoot`: `{selector?, to: [{selector} | {label} | {text}], into}` takes a JPEG from the top of `selector` (default the page) down to the
  bottom of the lowest `to` element: a `selector`, a `label` (an element whose text starts with it, with the value beside it) or an
  exact `text` (usually a template such as `{card.number}`, matched with spaces removed). No end found fails as `shoot-end-not-found`
  (a photo is never taken at the wrong height). The photo is a file like an `image`, and rides on a `post` to `result`.
- The click deny words now also include `redeem` and `apply to (your) balance`. They apply to clicks and fills only: a URL may still
  contain `/redeem` (an eGift link does).

Interpreter 6 (a plan that uses it says `minInterpreter: 6`, which the validator insists on):

- `click` with `front: true` brings the page to the front (as `wait.show` does) before the control is found, so it is found and
  clicked where it sits in a shown window. `delayMs` is then the time the page gets to settle after coming forward. The page stays
  in front after the click; the run's window closes with the run as usual.

A mapped command's payload is the plan's inputs, so one command runs one plan on one set of typed values. A payload that holds a list
(several links) cannot map; queue one command per link (or `RUN_PLAN` with the plan name and the link as an input). A plan cannot fetch a work list from the tracker (its own host is refused), so the tracker puts the values in the command.

Negotiation: the plan fetch carries `interp`, `steps` and `caps`. A plan with `minInterpreter` or `needs` the
extension lacks is marked unavailable, not rejected.

### Add a merchant or flow (no extension release)

1. Write the plan in `config/plans.json` (tracker): `hosts`, `inputs`, `steps`, ending in a `post` to
   `result` (or to another endpoint by name, with `minInterpreter: 4`). Bump `version`. Open a pull
   request; CI validates the file.
2. Merge. The `Sign plans` workflow signs the file and publishes it; nobody signs by hand. The tracker
   picks the signed pair up within a few minutes and extensions get it on their next plan fetch. No
   tracker deploy and no extension release.
3. Queue it with `RUN_PLAN {plan, inputs}`, or map an existing command type under `commands`.

A tracker deploy is needed only when the tracker's own code changes: a new handler in the plan-result
registry, a new `/api/extension/<name>` route, or a validator change.

Format 1 is the eGift shape and runs only as `costcoEgift`. Write new plans in format 2. While 1.x
extensions are in use, a format-1 plan must keep to the host and endpoint 1.x accepts, because 1.x
rejects the whole file otherwise (the tracker's tests check this).

## Still a release

A bug in the interpreter, a new step or condition type, a new permission, and changes to the hard
rules or safety caps (the host denylist, the endpoint prefix, the click and fill deny rules). Not a
release: a new host, merchant, flow, page format or tracker endpoint.
