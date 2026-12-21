// Format-2 step plans: the interpreter. Walks a validated Plan2 over a Driver2 (the real one is
// src/background/plan2Driver.ts; tests use a fake). It enforces what no plan can override: the plan's
// hosts for every URL, the typed inputs, the hard-deny word list, file magic/size checks, the taint rule
// (a value read from one site is never put in a URL or body sent to another) and the step/time caps.
// Values read from pages live only in memory here: failure reports carry fixed words, never values.
import {
  PLAN2_CAPS, DEFAULT_IMAGE_BYTES, INTERPRETER_VERSION, clickDenySource, endpointPath, effectiveLimits2, lookupPath, sameSite, sniffFile, textDenied, urlDenied, urlOnHosts, wholeRef,
  type ClickSpec2, type Cond2, type ImageSpec, type PageCond, type Plan2, type ReadSpec2, type ShootSpec, type Step2,
} from './plan2.ts';

export interface FileVal { role?: string; mime: string; b64: string; format: string }

/** Everything the interpreter does to the outside world. Clock and sleep are injected for tests. */
export interface Driver2 {
  open(url: string): Promise<number>;
  navigate(tab: number, url: string): Promise<void>;
  /** The tab's current host (lowercase), for the taint rule and same-site checks. */
  host(tab: number): Promise<string>;
  probe(tab: number, cond: PageCond, allFrames: boolean): Promise<boolean>;
  click(tab: number, spec: ClickSpec2, deny: string): Promise<'ok' | 'none' | 'denied'>;
  fill(tab: number, selector: string, value: string, submit: boolean, deny: string): Promise<'ok' | 'none' | 'denied'>;
  select(tab: number, selector: string, value: string): Promise<boolean>;
  key(tab: number, key: string, selector?: string): Promise<boolean>;
  scroll(tab: number, to: string): Promise<boolean>;
  read(tab: number, spec: Pick<ReadSpec2, 'fields' | 'list' | 'url'>, allFrames: boolean): Promise<unknown>;
  findImage(tab: number, spec: ImageSpec): Promise<{ url: string } | { b64: string } | null>;
  /** Fetches bytes (base64); `credentials` only when the caller found the host same-site with the tab. A redirect off `hosts` fails; the size is capped while reading. */
  fetchBytes(tab: number, url: string, credentials: boolean, maxBytes: number, hosts: readonly string[]): Promise<string | null>;
  /** Prints the tab to PDF (base64), or null when it cannot. */
  pdf(tab: number): Promise<string | null>;
  /** Clicks, intercepts the download the page starts, cancels it and returns its URL. */
  captureDownload(tab: number, spec: ClickSpec2, deny: string, timeoutMs: number): Promise<'none' | 'denied' | 'nodownload' | { url: string }>;
  fetchData(tab: number | null, url: string, method: 'GET' | 'POST', headers: Record<string, string>, body: string | undefined, maxBytes: number, hosts: readonly string[]): Promise<{ status: number; text: string; tooBig?: boolean } | null>;
  /** POSTs JSON to a tracker path resolved from a bundled endpoint name; true when saved. */
  post(path: string, body: unknown): Promise<boolean>;
  /** Brings the tab's window to the front, normal and focused, and tells the owner something needs them. Absent: the wait just goes on. */
  show?(tab: number): Promise<void>;
  /** Puts the window back the way `show` found it (minimized again) and clears the notice. */
  hide?(tab: number): Promise<void>;
  /** One short line for a failure detail: extension version, the clicked element, the tabs created or updated since (hosts only). */
  notes?(): string;
  /** The tab a click opened from `opener` since `since` (driver clock), waiting up to `waitMs`; null when the click opened none. */
  followTab?(opener: number, since: number, waitMs: number): Promise<number | null>;
  /** A JPEG (base64) from the top of the page's `selector` down to the lowest `to` element; 'no-end' when no end was found, null when it failed. */
  shoot?(tab: number, spec: ShootSpec): Promise<{ b64: string } | 'no-end' | null>;
  /** Hook for src/lib/pageDiag.ts (sanitized page snapshot on failure). Not wired yet; see plan2Command.ts. */
  diag?(tab: number): Promise<unknown>;
  closeAll(): Promise<void>;
  /** Tabs this run has open, including ones a page opened itself. Absent: the interpreter counts its own `open` steps. */
  tabCount?(): number;
  sleep(ms: number): Promise<void>;
  now(): number;
}

export interface Failure2 { plan: string; planVersion: number; stepId: string; stepType: string; code: string; detail: string }
export interface Report2 {
  status: 'done' | 'failed';
  result: { runner: 'plan2'; plan: string; planVersion: number; interpreter: number; steps: number; trace: string[]; posted: number; failure?: Failure2; diag?: unknown };
}
export interface RunOpts { commandId?: number; trackerHost?: string }

type Vars = Record<string, unknown>;
type Flow = 'next' | 'break' | 'stop' | { fail: string; detail: string; step: Step2 };

const truthy = (v: unknown): boolean => v != null && v !== '' && v !== false && v !== 0 && !(Array.isArray(v) && v.length === 0);
const b64Bytes = (b: string): number => Math.floor((b.length * 3) / 4) - (b.endsWith('==') ? 2 : b.endsWith('=') ? 1 : 0);
function sniffB64(b: string): ReturnType<typeof sniffFile> {
  try {
    const bin = atob(b.slice(0, 32).replace(/[^A-Za-z0-9+/]/g, '').slice(0, 24));
    return sniffFile(Uint8Array.from(bin, c => c.charCodeAt(0)));
  } catch { return null; }
}

export async function runPlan2(name: string, plan: Plan2, version: number, driver: Driver2, rawInputs: Record<string, unknown>, opts: RunOpts = {}): Promise<Report2> {
  const lim = effectiveLimits2(plan);
  const deny = clickDenySource(plan.deny);
  const vars: Vars = { ...rawInputs };
  /** The hosts a variable's value was read from (inputs have none). A value built from several variables keeps every origin. */
  const origin: Record<string, string[]> = {};
  const inputNames = new Set(Object.keys(plan.inputs));
  const files: Record<string, FileVal> = {};
  const trace: string[] = [];
  const start = driver.now();
  let tab: number | null = null;
  let tabs = 0;
  let executed = 0;
  let posted = 0;
  let failure: Failure2 | null = null;
  let diag: unknown;
  // A click that followed no tab: the next wait looks again each poll, since the issuer tab can finish loading late.
  let late: { from: number; since: number } | null = null;

  const fail = (step: Step2, code: string, detail = ''): Flow => ({ fail: code, detail, step });
  // An eGift button can claim the card before it opens the issuer's tab: give that tab time to appear.
  const FOLLOW_MS = 30_000;
  const elseCode = (s: Step2, dflt: string): string => (typeof s.else === 'string' ? s.else : dflt);
  const need = (): number => { if (tab == null) throw new Error('no tab'); return tab; };

  /** Resolves a template. A whole-reference keeps its type; otherwise values are joined as text. Returns the origins touched. */
  function resolve(s: string): { value: unknown; origins: string[] } | null {
    const origins: string[] = [];
    const touch = (ref: string) => { const o = origin[ref.split('.')[0]]; if (o) origins.push(...o); };
    const whole = wholeRef(s);
    if (whole) { const v = lookupPath(vars, whole); touch(whole); return v === undefined ? null : { value: v, origins }; }
    let bad = false;
    const out = s.replace(/\{([A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)*)\}/g, (_m, ref: string) => {
      const v = lookupPath(vars, ref);
      touch(ref);
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return String(v);
      bad = true;
      return '';
    });
    return bad ? null : { value: out, origins };
  }
  const text = (s: string): string | null => { const r = resolve(s); return r && typeof r.value === 'string' ? r.value : r && (typeof r.value === 'number' || typeof r.value === 'boolean') ? String(r.value) : null; };

  /** A URL for a step: on the plan's hosts, and nothing read from another site inside it. */
  function urlFor(s: string, extraHosts?: readonly string[]): { url: string; host: string } | null {
    const r = resolve(s);
    if (!r || typeof r.value !== 'string') return null;
    const hosts = extraHosts ?? plan.hosts;
    if (!urlOnHosts(r.value, hosts, opts.trackerHost)) return null;
    const host = new URL(r.value).hostname.toLowerCase();
    if (r.origins.some(o => !sameSite(o, host))) return null;
    return { url: r.value, host };
  }

  async function evalCond(c: Cond2, allFrames = false): Promise<boolean> {
    if (c.any) { for (const x of c.any) if (await evalCond(x, allFrames)) return true; return false; }
    if (c.all) { for (const x of c.all) if (!(await evalCond(x, allFrames))) return false; return true; }
    if (c.not) return !(await evalCond(c.not, allFrames));
    if (c.var !== undefined) return truthy(lookupPath(vars, c.var));
    return driver.probe(need(), c as PageCond, allFrames);
  }

  async function fileFrom(step: Step2, b64: string | null, maxBytes: number): Promise<FileVal | 'missing' | 'bad'> {
    if (!b64) return 'missing';
    if (b64Bytes(b64) > maxBytes) return 'bad';
    const sn = sniffB64(b64);
    const formats = (step.formats as string[] | undefined) ?? ['png', 'jpg', 'gif', 'webp', 'pdf'];
    if (!sn || !formats.includes(sn.format)) return 'bad';
    return { mime: sn.mime, b64, format: sn.format };
  }

  async function exec(step: Step2): Promise<Flow> {
    if (++executed > lim.steps) return fail(step, 'too-many-steps');
    if (driver.now() - start > lim.runMs) return fail(step, 'run-timeout');
    if (driver.tabCount && driver.tabCount() > lim.tabs) return fail(step, 'too-many-tabs');
    trace.push(step.id);
    const optional = step.optional === true;
    const miss = (dflt: string, detail: string): Flow => (optional ? 'next' : fail(step, elseCode(step, dflt), detail));
    switch (step.do) {
      case 'open': {
        if ((driver.tabCount ? driver.tabCount() : tabs) >= lim.tabs) return fail(step, 'too-many-tabs');
        const u = urlFor(step.url);
        if (!u) return fail(step, 'url-not-allowed', 'url is not on a plan host');
        if (urlDenied(u.url, plan.deny)) return fail(step, 'url-denied', 'the url is on the deny list');
        tab = await driver.open(u.url);
        tabs++;
        return 'next';
      }
      case 'navigate': {
        const u = urlFor(step.url);
        if (!u) return fail(step, 'url-not-allowed', 'url is not on a plan host');
        if (urlDenied(u.url, plan.deny)) return fail(step, 'url-denied', 'the url is on the deny list');
        await driver.navigate(need(), u.url);
        return 'next';
      }
      case 'wait': {
        const timeout = step.timeoutMs ?? 40_000;
        const poll = step.pollMs ?? 1500;
        const t0 = driver.now();
        const until = t0 + timeout;
        const showAt = t0 + (step.showAfterMs ?? 20_000);
        let shown = false;
        try {
          while (true) {
            await driver.sleep(poll);
            if (late && driver.followTab) {
              const n = await driver.followTab(late.from, late.since, 0).catch(() => null);
              if (n != null) { tab = n; tabs++; late = null; }
            }
            try { if (await evalCond(step.until)) return 'next'; } catch { /* still loading or navigating */ }
            // The host only (never the path or query): which site the page was on says what went wrong.
            if (driver.now() >= until) return step.optional === true ? 'next' : fail(step, elseCode(step, 'wait-timeout'), tab != null ? `on ${await driver.host(tab).catch(() => '')}` : '');
            // A person clears a check by hand: the page comes to the front once, after showAfterMs.
            if (step.show === true && !shown && driver.now() >= showAt && tab != null) {
              shown = true;
              await driver.show?.(tab).catch(() => {});
            }
          }
        } finally {
          late = null;
          if (shown && tab != null) await driver.hide?.(tab).catch(() => {});
        }
      }
      case 'pause': {
        await driver.sleep(Math.round(step.minMs + Math.random() * (step.maxMs - step.minMs)));
        return 'next';
      }
      case 'click': {
        const from = need();
        // front: the page comes forward first, so the control is found where it sits in a shown window; delayMs is the settle time.
        if (step.front === true) await driver.show?.(from).catch(() => {});
        if (step.delayMs) await driver.sleep(step.delayMs);
        const since = driver.now();
        late = null;
        const r = await driver.click(from, { selector: step.selector, clickable: step.clickable, orText: step.orText, text: step.text, allFrames: step.allFrames, follow: step.follow }, deny);
        if (r === 'ok') {
          // The click may have opened a tab (a portal link): carry on there. None opened: the same tab.
          if (step.follow === true && driver.followTab) { const next = await driver.followTab(from, since, FOLLOW_MS).catch(() => null); if (next != null) { tab = next; tabs++; } else late = { from, since }; }
          return 'next';
        }
        if (r === 'denied') return fail(step, 'click-denied', 'the control is on the deny list');
        return miss('click-not-found', 'no matching control');
      }
      case 'fill': {
        const v = text(step.value);
        if (v == null) return fail(step, 'bad-value', 'value did not resolve');
        const r = await driver.fill(need(), step.selector, v, step.submit === true, deny);
        if (r === 'ok') return 'next';
        if (r === 'denied') return fail(step, 'fill-denied', 'password and payment fields are never filled');
        return fail(step, elseCode(step, 'field-not-found'), 'no matching field');
      }
      case 'select': {
        const v = text(step.value);
        if (v == null) return fail(step, 'bad-value', 'value did not resolve');
        return (await driver.select(need(), step.selector, v)) ? 'next' : fail(step, elseCode(step, 'option-not-found'), 'no matching option');
      }
      case 'key':
        return (await driver.key(need(), step.key, step.selector)) ? 'next' : fail(step, elseCode(step, 'field-not-found'), 'no element for the key');
      case 'scroll':
        await driver.scroll(need(), step.to);
        return 'next';
      case 'read': {
        const spec: Pick<ReadSpec2, 'fields' | 'list' | 'url'> = { fields: step.fields, list: step.list, url: step.url };
        const got = await driver.read(need(), spec, step.allFrames === true);
        const value = got ?? (step.list ? [] : null);
        const empty = value == null || (Array.isArray(value) && !value.length)
          || (typeof value === 'object' && !Array.isArray(value) && Object.values(value as object).every(x => x == null));
        if (empty && step.required === true) return fail(step, elseCode(step, 'read-empty'), 'nothing matched');
        if (inputNames.has(step.into)) return fail(step, 'name-clash', 'a step may not write an input name');
        vars[step.into] = value;
        origin[step.into] = [await driver.host(need())];
        return 'next';
      }
      case 'image': {
        const hosts = (step.hosts as string[] | undefined)?.map(h => h.toLowerCase()) ?? plan.hosts;
        const max = Math.min(step.maxBytes ?? DEFAULT_IMAGE_BYTES, PLAN2_CAPS.fileBytes);
        const found = await driver.findImage(need(), { selector: step.selector, alt: step.alt, altRx: step.altRx, srcRx: step.srcRx });
        if (!found) return miss('image-not-found', 'no matching image');
        let b64: string | null;
        if ('b64' in found) b64 = found.b64;
        else {
          if (!urlOnHosts(found.url, hosts, opts.trackerHost)) return miss('image-host', 'image is not on an allowed host');
          const ih = new URL(found.url).hostname.toLowerCase();
          b64 = await driver.fetchBytes(need(), found.url, sameSite(ih, await driver.host(need())), max, hosts);
        }
        const f = await fileFrom(step, b64, max);
        if (f === 'missing') return miss('image-not-found', 'image could not be fetched');
        if (f === 'bad') return miss('image-invalid', 'image failed the type or size check');
        if (inputNames.has(step.into)) return fail(step, 'name-clash', 'a step may not write an input name');
        files[step.into] = f; vars[step.into] = { file: step.into, format: f.format, bytes: b64Bytes(f.b64) };
        return 'next';
      }
      case 'shoot': {
        const max = Math.min(step.maxBytes ?? DEFAULT_IMAGE_BYTES, PLAN2_CAPS.fileBytes);
        // `text` ends are values read earlier: they only pick an element on the same page and go nowhere else.
        const to: ShootSpec['to'] = [];
        for (const e of (step.to as ShootSpec['to'] | undefined) ?? []) {
          if (e.text === undefined) { to.push(e); continue; }
          const t = text(e.text);
          if (t == null) return fail(step, 'bad-value', 'an end value did not resolve');
          to.push({ text: t });
        }
        if (!driver.shoot) return miss('shoot-unavailable', 'this driver cannot take a photo');
        const got = await driver.shoot(need(), { selector: step.selector ?? 'body', to });
        if (got === 'no-end') return miss('shoot-end-not-found', 'no element to end the photo at');
        if (!got) return miss('shoot-failed', 'the photo could not be taken');
        const f = await fileFrom({ ...step, formats: ['jpg'] } as Step2, got.b64, max);
        if (typeof f === 'string') return miss('shoot-invalid', 'the photo failed the type or size check');
        if (inputNames.has(step.into)) return fail(step, 'name-clash', 'a step may not write an input name');
        files[step.into] = f; vars[step.into] = { file: step.into, format: f.format, bytes: b64Bytes(f.b64) };
        return 'next';
      }
      case 'pdf': {
        const max = Math.min(step.maxBytes ?? PLAN2_CAPS.fileBytes, PLAN2_CAPS.fileBytes);
        const b64 = await driver.pdf(need());
        const f = await fileFrom({ ...step, formats: ['pdf'] } as Step2, b64, max);
        if (typeof f === 'string') return miss(f === 'bad' ? 'pdf-invalid' : 'pdf-unavailable', 'the page could not be printed to a valid PDF');
        if (inputNames.has(step.into)) return fail(step, 'name-clash', 'a step may not write an input name');
        files[step.into] = f; vars[step.into] = { file: step.into, format: 'pdf', bytes: b64Bytes(f.b64) };
        return 'next';
      }
      case 'download': {
        const max = Math.min(step.maxBytes ?? PLAN2_CAPS.fileBytes, PLAN2_CAPS.fileBytes);
        const hosts = (step.hosts as string[] | undefined)?.map(h => h.toLowerCase()) ?? plan.hosts;
        const r = await driver.captureDownload(need(), { selector: step.selector, clickable: step.clickable, orText: step.orText }, deny, step.timeoutMs ?? 20_000);
        if (r === 'denied') return fail(step, 'click-denied', 'the control is on the deny list');
        if (r === 'none') return miss('click-not-found', 'no matching control');
        if (r === 'nodownload') return miss('download-not-started', 'the page started no download');
        if (!urlOnHosts(r.url, hosts, opts.trackerHost)) return miss('download-host', 'download is not on an allowed host');
        const dh = new URL(r.url).hostname.toLowerCase();
        const b64 = await driver.fetchBytes(need(), r.url, sameSite(dh, await driver.host(need())), max, hosts);
        const f = await fileFrom(step, b64, max);
        if (f === 'missing') return miss('download-failed', 'the file could not be fetched');
        if (f === 'bad') return miss('download-invalid', 'the file failed the type or size check');
        if (inputNames.has(step.into)) return fail(step, 'name-clash', 'a step may not write an input name');
        files[step.into] = f; vars[step.into] = { file: step.into, format: f.format, bytes: b64Bytes(f.b64) };
        return 'next';
      }
      case 'fetch': {
        const u = urlFor(step.url);
        if (!u) return fail(step, 'url-not-allowed', 'url is not on a plan host, or carries a value from another site');
        let body: string | undefined;
        if (step.body !== undefined) {
          const subst = (v: unknown): unknown => {
            if (typeof v === 'string') {
              const r = resolve(v);
              if (!r) throw new Error('unresolved');
              if (r.origins.some(o => !sameSite(o, u.host))) throw new Error('taint');
              return r.value;
            }
            if (Array.isArray(v)) return v.map(subst);
            if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, subst(x)]));
            return v;
          };
          try { body = JSON.stringify(subst(step.body)); } catch (e) { return fail(step, (e as Error).message === 'taint' ? 'taint' : 'bad-value', 'body did not resolve or carried a value from another site'); }
        }
        const method: 'GET' | 'POST' = step.method === 'POST' ? 'POST' : 'GET';
        const headers = { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(step.headers ?? {}) } as Record<string, string>;
        if (urlDenied(u.url, plan.deny)) return fail(step, 'url-denied', 'the url is on the deny list');
        if (body !== undefined && (body.length > PLAN2_CAPS.fetchBody || textDenied(body, plan.deny))) return fail(step, 'body-denied', 'the body is too big or on the deny list');
        const res = await driver.fetchData(tab, u.url, method, headers, body, PLAN2_CAPS.fetchBytes, plan.hosts);
        if (!res) return fail(step, elseCode(step, 'fetch-failed'), 'request failed');
        if (res.status < 200 || res.status >= 300) return fail(step, elseCode(step, 'fetch-failed'), `status ${res.status}`);
        if (res.tooBig || res.text.length > PLAN2_CAPS.fetchBytes) return fail(step, 'fetch-too-big');
        let out: unknown = res.text;
        if (step.as !== 'text') {
          let parsed: unknown;
          try { parsed = JSON.parse(res.text); } catch { return fail(step, elseCode(step, 'fetch-not-json'), 'response is not JSON'); }
          out = parsed;
          if (step.pick) {
            const picked: Record<string, unknown> = {};
            for (const [k, p] of Object.entries(step.pick as Record<string, string>)) picked[k] = lookupPath({ r: parsed } as Vars, `r.${p}`) ?? null;
            out = picked;
          }
        }
        if (inputNames.has(step.into)) return fail(step, 'name-clash', 'a step may not write an input name');
        vars[step.into] = out;
        origin[step.into] = [u.host];
        return 'next';
      }
      case 'set': {
        const v = step.value;
        if (typeof v === 'string') {
          const r = resolve(v);
          if (!r) return fail(step, 'bad-value', 'value did not resolve');
          if (inputNames.has(step.into)) return fail(step, 'name-clash', 'a step may not write an input name');
          vars[step.into] = r.value;
          if (r.origins.length) origin[step.into] = [...new Set(r.origins)]; else delete origin[step.into];
        } else {
          if (inputNames.has(step.into)) return fail(step, 'name-clash', 'a step may not write an input name');
          vars[step.into] = v;
          delete origin[step.into];
        }
        return 'next';
      }
      case 'if': {
        const hit = await evalCond(step.when);
        return runBlock(hit ? step.then : (step.else ?? []));
      }
      case 'each': {
        const src = lookupPath(vars, step.in);
        const list = Array.isArray(src) ? src.slice(0, Math.min(step.max, PLAN2_CAPS.each)) : [];
        const o = origin[(step.in as string).split('.')[0]];
        if (inputNames.has(step.as)) return fail(step, 'name-clash', 'a step may not write an input name');
        for (const item of list) {
          vars[step.as] = item;
          if (o) origin[step.as] = o; else delete origin[step.as];
          const f = await runBlock(step.steps);
          if (f === 'break') break;
          if (f !== 'next') return f;
        }
        return 'next';
      }
      case 'break': return 'break';
      case 'stop': return 'stop';
      case 'post': {
        const to = step.to as string;
        const path = endpointPath(to);
        if (!path) return fail(step, 'bad-endpoint', 'the post target is not an endpoint name');
        let data: unknown = {};
        if (step.data !== undefined) {
          const subst = (v: unknown): unknown => {
            if (typeof v === 'string') { const r = resolve(v); if (!r) throw new Error('unresolved'); return r.value; }
            if (Array.isArray(v)) return v.map(subst);
            if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, subst(x)]));
            return v;
          };
          try { data = subst(step.data); } catch { return fail(step, 'bad-value', 'data did not resolve'); }
          if (JSON.stringify(data).length > PLAN2_CAPS.postData) return fail(step, 'post-too-big', 'data is too big');
        }
        let body: unknown = data;
        if (to === 'result') {
          const out: Array<{ role: string; mime: string; b64: string }> = [];
          let total = 0;
          for (const f of (step.files as Array<{ role: string; from: string }> | undefined) ?? []) {
            const file = files[f.from];
            if (!file) continue;
            total += file.b64.length;
            out.push({ role: f.role, mime: file.mime, b64: file.b64 });
          }
          if (total > PLAN2_CAPS.postBytes) return fail(step, 'post-too-big');
          body = { commandId: opts.commandId ?? null, plan: name, planVersion: version, data, files: out };
        }
        const ok = await driver.post(path, body).catch(() => false);
        if (!ok) return fail(step, elseCode(step, 'post-failed'), 'the tracker did not accept the result');
        posted++;
        return 'next';
      }
      case 'fail':
        return fail(step, step.code, 'the plan ended with a failure');
    }
    return fail(step, 'unknown-step');
  }

  async function runBlock(steps: Step2[]): Promise<Flow> {
    for (const s of steps) {
      let f: Flow;
      try { f = await exec(s); } catch { f = fail(s, 'plan-error', 'the step threw'); }
      if (f !== 'next') return f;
    }
    return 'next';
  }

  const flow = await runBlock(plan.steps);
  if (typeof flow === 'object') {
    failure = { plan: name, planVersion: version, stepId: flow.step.id, stepType: String(flow.step.do), code: flow.fail, detail: [flow.detail, driver.notes?.()].filter(Boolean).join(' | ') };
    // HOOK: src/lib/pageDiag.ts (a sanitized page snapshot on failure) is being written elsewhere. When it
    // lands, call it here, with the tab, and put the snapshot in `diag`. Until then the driver's optional diag is used.
    if (tab != null && driver.diag) { try { diag = await driver.diag(tab); } catch { /* best-effort */ } }
  }
  await driver.closeAll().catch(() => {});
  const result = { runner: 'plan2' as const, plan: name, planVersion: version, interpreter: INTERPRETER_VERSION, steps: executed, trace: trace.slice(-200), posted, ...(failure ? { failure } : {}), ...(diag !== undefined ? { diag } : {}) };
  return { status: failure ? 'failed' : 'done', result };
}
