// Format-2 step plans, page side: the scripts chrome.scripting.executeScript runs inside a tab. Each is
// self-contained (serialised: no imports are used at runtime, helpers are repeated), takes selectors and
// patterns as arguments, and returns only flags and values to the background. Selectors and regexes are
// data: a bad one is skipped, never run as code. The hard-deny rules live here too: a password or
// payment-card input is never filled or read, and an element whose full accessible name matches the deny regex
// (or is empty) is never clicked. Every function takes the plan's hosts and does nothing in a frame or page whose
// hostname is not one of them (a plan runs with allFrames, and a page can redirect or embed another site).
import type { ClickSpec2, ImageSpec, PageCond, ReadSpec2 } from './plan2.ts';

export function p2Probe(cond: PageCond, hosts: readonly string[]): boolean {
  if (!hosts.includes((location.hostname ?? '').toLowerCase())) return false;
  const rx = (src: string) => { try { return new RegExp(src, 'i'); } catch { return null; } };
  const qa = (sel: string): Element[] => { try { return Array.from(document.querySelectorAll(sel)); } catch { return []; } };
  if (cond.exists !== undefined) return qa(cond.exists).length > 0;
  if (cond.count) {
    const n = qa(cond.count.selector).length;
    return (cond.count.min == null || n >= cond.count.min) && (cond.count.max == null || n <= cond.count.max);
  }
  if (cond.text !== undefined) { const re = rx(cond.text); return !!re && re.test((document.body?.innerText ?? '').slice(0, 100_000)); }
  if (cond.url !== undefined) { const re = rx(cond.url); return !!re && re.test(location.href); }
  if (cond.title !== undefined) { const re = rx(cond.title); return !!re && re.test(document.title ?? ''); }
  if (cond.clickable !== undefined) {
    const want = cond.clickable.toLowerCase();
    return qa('button, a, [role="button"], input[type="button"], input[type="submit"], summary')
      .some(e => (((e as HTMLInputElement).value || e.textContent || '').trim()).toLowerCase().includes(want));
  }
  return false;
}

/** `tag` and `hrefHost` describe the element that was found (never a full URL), for failure diagnostics. */
export type P2ClickRes = { status: 'ok' | 'none' | 'denied'; x?: number; y?: number; tag?: string; hrefHost?: string };
/**
 * Locates (click=false: returns the centre for a trusted click) or synthetically clicks an element. Refuses a denied or
 * unnamed control. When locating, what is actually at the centre point (and its nearest clickable ancestor) must pass
 * the same deny test and must be the target or inside it, so an overlay or a covering element cannot take the click.
 */
export function p2Click(spec: Pick<ClickSpec2, 'selector' | 'clickable' | 'orText' | 'text'>, deny: string, click: boolean, hosts: readonly string[]): P2ClickRes {
  if (!hosts.includes((location.hostname ?? '').toLowerCase())) return { status: 'none' };
  const rx = (src: string) => { try { return src ? new RegExp(src, 'i') : null; } catch { return null; } };
  const qa = (sel: string | undefined): HTMLElement[] => { try { return sel ? Array.from(document.querySelectorAll(sel)) as HTMLElement[] : []; } catch { return []; } };
  const label = (e: Element) => ((e as HTMLInputElement).value || e.textContent || '').trim();
  /** The full accessible name: own text, aria-label/title/alt/value, aria-labelledby targets, descendants and open shadow roots. */
  const nameOf = (e: Element): string => {
    const parts: string[] = [];
    let n = 0;
    const add = (t: string | null | undefined) => { if (t) { parts.push(t); n += t.length; } };
    const walk = (x: Node, depth: number): void => {
      if (depth > 25 || n > 4000) return;
      if (x.nodeType === 3) { add(x.textContent); return; }
      if (x.nodeType !== 1) return;
      const el = x as HTMLElement;
      for (const a of ['aria-label', 'title', 'alt', 'value']) add(el.getAttribute(a));
      const iv = (el as HTMLInputElement).value;
      if (typeof iv === 'string') add(iv);
      const sr = (el as HTMLElement & { shadowRoot?: ShadowRoot | null }).shadowRoot;
      if (sr) for (const c of Array.from(sr.childNodes)) walk(c, depth + 1);
      for (const c of Array.from(el.childNodes)) walk(c, depth + 1);
    };
    walk(e, 0);
    for (const id of (e.getAttribute('aria-labelledby') ?? '').split(/\s+/)) { const t = id ? document.getElementById(id) : null; if (t) walk(t, 0); }
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  };
  const CLICKABLE = 'button, a[href], [role="button"], input[type="button"], input[type="submit"], input[type="image"], input[type="reset"], summary, [onclick]';
  const denyRe = rx(deny);
  const all = qa('button, a, [role="button"], input[type="button"], input[type="submit"], summary');
  let el: HTMLElement | null = qa(spec.selector)[0] ?? null;
  if (!el && spec.clickable) { const want = spec.clickable.toLowerCase(); el = all.find(e => label(e).toLowerCase().includes(want)) ?? null; }
  if (!el && spec.orText) { const re = rx(spec.orText); if (re) el = all.find(e => re.test(label(e))) ?? null; }
  // A control that is not a button or link (a styled div or span): a leaf element whose own text matches. The deny rules below still apply.
  if (!el && spec.text) { const re = rx(spec.text); if (re) el = qa('button, a, [role="button"], div, span').find(e => e.children.length === 0 && re.test((e.textContent || '').trim())) ?? null; }
  if (!el || (el as HTMLInputElement).disabled) return { status: 'none' };
  if (!denyRe) return { status: 'denied' };
  /** True when the element has no name at all or its name hits the deny words. */
  const bad = (e: Element | null): boolean => { if (!e) return false; const t = nameOf(e); return !t || denyRe.test(t); };
  if (bad(el) || bad(el.closest(CLICKABLE))) return { status: 'denied' };
  const target: HTMLElement = el;
  const about = (): { tag: string; hrefHost?: string } => {
    let hrefHost: string | undefined;
    try { const a = target.closest('a[href]') as HTMLAnchorElement | null; if (a) hrefHost = new URL(a.href, location.href).hostname.toLowerCase(); } catch { /* no usable href */ }
    return { tag: (target.tagName ?? '').toLowerCase(), ...(hrefHost ? { hrefHost } : {}) };
  };
  if (click) { el.click(); return { status: 'ok', ...about() }; }
  el.scrollIntoView({ block: 'center', inline: 'center' });
  const r = el.getBoundingClientRect();
  const x = Math.round(r.left + r.width / 2);
  const y = Math.round(r.top + r.height / 2);
  if (typeof document.elementFromPoint === 'function') {
    let hit: Element | null = document.elementFromPoint(x, y);
    for (let i = 0; hit && i < 10; i++) {
      const sr = (hit as Element & { shadowRoot?: { elementFromPoint?: (a: number, b: number) => Element | null } | null }).shadowRoot;
      const inner = sr && typeof sr.elementFromPoint === 'function' ? sr.elementFromPoint(x, y) : null;
      if (!inner || inner === hit) break;
      hit = inner;
    }
    if (!hit) return { status: 'none' };
    const hitClick = hit.closest(CLICKABLE);
    if (bad(hit) || bad(hitClick)) return { status: 'denied' };
    const inside = (outer: Node, inner: Node | null): boolean => {
      let n: Node | null = inner;
      for (let i = 0; n && i < 200; i++) { if (n === outer) return true; n = n.parentNode ?? (n as unknown as { host?: Node }).host ?? null; }
      return false;
    };
    if (!inside(el, hit) && !(hitClick && inside(el, hitClick))) return { status: 'none' };
  }
  return { status: 'ok', x, y, ...about() };
}

/** Types a value into an input and optionally submits its form. Never touches a password or payment-card field. A submit needs every submit control (or, with none, the form itself) to pass the deny test and have a name. */
export function p2Fill(selector: string, value: string, submit: boolean, deny: string, hosts: readonly string[]): 'ok' | 'none' | 'denied' {
  if (!hosts.includes((location.hostname ?? '').toLowerCase())) return 'none';
  let input: HTMLInputElement | null = null;
  try { input = document.querySelector(selector) as HTMLInputElement | null; } catch { input = null; }
  if (!input) return 'none';
  const type = (input.getAttribute('type') ?? '').toLowerCase();
  const ac = (input.getAttribute('autocomplete') ?? '').toLowerCase();
  const nm = `${input.getAttribute('name') ?? ''} ${input.id ?? ''}`.toLowerCase();
  if (type === 'password' || /(^|\s)cc-/.test(ac) || /(card.?n(um|o)|cc.?num|cvv|cvc|cvn|security.?code|verification.?(num|code)|credit.?card|card.?(ver|code|exp|holder))/.test(nm)) return 'denied';
  let denyRe: RegExp | null = null;
  try { denyRe = new RegExp(deny, 'i'); } catch { denyRe = null; }
  const form = input.closest('form');
  /** The full accessible name: own text, aria-label/title/alt/value, aria-labelledby targets, descendants and open shadow roots. */
  const nameOf = (e: Element): string => {
    const parts: string[] = [];
    let n = 0;
    const add = (t: string | null | undefined) => { if (t) { parts.push(t); n += t.length; } };
    const walk = (x: Node, depth: number): void => {
      if (depth > 25 || n > 4000) return;
      if (x.nodeType === 3) { add(x.textContent); return; }
      if (x.nodeType !== 1) return;
      const el = x as HTMLElement;
      for (const a of ['aria-label', 'title', 'alt', 'value']) add(el.getAttribute(a));
      const iv = (el as HTMLInputElement).value;
      if (typeof iv === 'string') add(iv);
      const sr = (el as HTMLElement & { shadowRoot?: ShadowRoot | null }).shadowRoot;
      if (sr) for (const c of Array.from(sr.childNodes)) walk(c, depth + 1);
      for (const c of Array.from(el.childNodes)) walk(c, depth + 1);
    };
    walk(e, 0);
    for (const id of (e.getAttribute('aria-labelledby') ?? '').split(/\s+/)) { const t = id ? document.getElementById(id) : null; if (t) walk(t, 0); }
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  };
  if (submit && form) {
    if (!denyRe) return 'denied';
    const subs = (Array.from(form.querySelectorAll('button, input[type="submit"], input[type="image"]')) as HTMLElement[])
      .filter(b => b.tagName === 'INPUT' || ['', 'submit'].includes((b.getAttribute('type') ?? '').toLowerCase()));
    for (const b of subs) { const t = nameOf(b); if (!t || denyRe.test(t)) return 'denied'; }
    if (!subs.length) {
      // No button: the form itself is judged by its name, id and action (read as words).
      let action = form.getAttribute('action') ?? '';
      try { action = decodeURIComponent(action); } catch { /* raw */ }
      const t = `${nameOf(form)} ${form.id ?? ''} ${form.getAttribute('name') ?? ''} ${action}`.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_/.=&?:+%]+/g, ' ');
      if (denyRe.test(t)) return 'denied';
    }
  }
  const proto = input.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  input.focus();
  if (setter) setter.call(input, value); else input.value = value;
  for (const t of ['input', 'keyup', 'change']) input.dispatchEvent(new Event(t, { bubbles: true }));
  input.blur();
  if (!submit) return 'ok';
  const btn = form?.querySelector('button[type="submit"], input[type="submit"], button:not([type])') as HTMLElement | null;
  if (btn) btn.click(); else form?.requestSubmit();
  return 'ok';
}

export function p2Select(selector: string, value: string, hosts: readonly string[]): boolean {
  if (!hosts.includes((location.hostname ?? '').toLowerCase())) return false;
  let el: HTMLSelectElement | null = null;
  try { el = document.querySelector(selector) as HTMLSelectElement | null; } catch { el = null; }
  if (!el || el.tagName !== 'SELECT') return false;
  const want = value.trim().toLowerCase();
  const opt = Array.from(el.options).find(o => o.value.toLowerCase() === want || (o.textContent ?? '').trim().toLowerCase() === want);
  if (!opt) return false;
  for (const o of Array.from(el.options)) o.selected = o === opt;
  try { el.value = opt.value; } catch { /* the selected flag above is enough */ }
  for (const t of ['input', 'change']) el.dispatchEvent(new Event(t, { bubbles: true }));
  return true;
}

export function p2Key(key: string, selector: string | undefined, hosts: readonly string[]): boolean {
  if (!hosts.includes((location.hostname ?? '').toLowerCase())) return false;
  let el: HTMLElement | null = null;
  try { el = selector ? document.querySelector(selector) as HTMLElement | null : (document.activeElement as HTMLElement | null) ?? document.body; } catch { el = null; }
  if (!el) return false;
  const k = key === 'Space' ? ' ' : key;
  for (const type of ['keydown', 'keypress', 'keyup']) el.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true }));
  return true;
}

export function p2Scroll(to: string, hosts: readonly string[]): boolean {
  if (!hosts.includes((location.hostname ?? '').toLowerCase())) return false;
  if (to === 'top') { window.scrollTo(0, 0); return true; }
  if (to === 'bottom') { window.scrollTo(0, document.documentElement.scrollHeight); return true; }
  let el: Element | null = null;
  try { el = document.querySelector(to); } catch { el = null; }
  if (!el) return false;
  el.scrollIntoView({ block: 'center' });
  return true;
}

/** Fields, a list of rows, or the current url. A field is null when nothing matched. */
export function p2Read(spec: Pick<ReadSpec2, 'fields' | 'list' | 'url'>, hosts: readonly string[]): unknown {
  if (!hosts.includes((location.hostname ?? '').toLowerCase())) return null;
  const qa = (root: ParentNode, sel: string): Element[] => { try { return Array.from(root.querySelectorAll(sel)); } catch { return []; } };
  if (spec.url) return location.href;
  const pageText = (document.body?.innerText ?? '').slice(0, 100_000);
  /** A password, payment-card or CVV field: its value is never read. */
  const secret = (e: Element): boolean => {
    const t = (e.getAttribute('type') ?? '').toLowerCase();
    const ac = (e.getAttribute('autocomplete') ?? '').toLowerCase();
    const nm = `${e.getAttribute('name') ?? ''} ${e.id ?? ''}`.toLowerCase();
    return t === 'password' || /(^|\s)cc-/.test(ac) || /(card.?n(um|o)|cc.?num|cvv|cvc|cvn|security.?code|verification.?(num|code)|credit.?card|card.?(ver|code|exp|holder))/.test(nm);
  };
  const one = (f: { selector?: string; attr?: string; regex?: string; group?: number }, root: Element | null): string | null => {
    let base: string | null;
    if (f.selector !== undefined) {
      const el = qa(root ?? document, f.selector)[0] ?? (root && root.matches?.(f.selector) ? root : undefined);
      if (!el) return null;
      const a = f.attr ?? 'text';
      if (a === 'text') base = (((el as HTMLElement).innerText ?? el.textContent) ?? '').trim();
      else if (a === 'href' || a === 'src') base = ((el as unknown as Record<string, string>)[a] || el.getAttribute(a)) ?? null;
      else if (a === 'value') base = secret(el) ? null : (el as HTMLInputElement).value ?? el.getAttribute('value');
      else base = el.getAttribute(a);
    } else if (root) {
      const a = f.attr;
      if (a === 'value' && secret(root)) return null;
      base = a && a !== 'text' ? (a === 'href' || a === 'src' ? ((root as unknown as Record<string, string>)[a] || root.getAttribute(a)) : root.getAttribute(a)) : ((root as HTMLElement).innerText ?? root.textContent ?? '').trim();
    } else base = pageText;
    if (base == null) return null;
    if (f.regex !== undefined) {
      let re: RegExp | null = null;
      try { re = new RegExp(f.regex, 'i'); } catch { re = null; }
      const m = re ? re.exec(base) : null;
      base = m ? (m[f.group ?? (m.length > 1 ? 1 : 0)] ?? null) : null;
      if (base == null) return null;
    }
    base = base.trim().slice(0, 100_000);
    return base || null;
  };
  const fieldsOf = (fields: Record<string, { selector?: string; attr?: string; regex?: string; group?: number }>, root: Element | null) => {
    const out: Record<string, string | null> = {};
    for (const [k, f] of Object.entries(fields)) out[k] = one(f, root);
    return out;
  };
  if (spec.list) {
    return qa(document, spec.list.selector).slice(0, spec.list.max).map(row => fieldsOf(spec.list!.fields, row));
  }
  return fieldsOf(spec.fields ?? {}, null);
}

/** Finds an image by selector, alt text or alt regex. A data: image comes back as base64; any other as its absolute URL. */
export function p2FindImage(spec: ImageSpec, hosts: readonly string[]): { url: string } | { b64: string } | null {
  if (!hosts.includes((location.hostname ?? '').toLowerCase())) return null;
  const rx = (src: string | undefined) => { try { return src ? new RegExp(src, 'i') : null; } catch { return null; } };
  let imgs: HTMLImageElement[] = [];
  try { imgs = spec.selector ? Array.from(document.querySelectorAll(spec.selector)) as HTMLImageElement[] : Array.from(document.querySelectorAll('img')) as HTMLImageElement[]; } catch { imgs = []; }
  const altRe = rx(spec.altRx);
  const srcRe = rx(spec.srcRx);
  const el = imgs.find(i => {
    if (i.tagName !== 'IMG') return false;
    const alt = (i.getAttribute('alt') ?? '').trim();
    if (spec.alt !== undefined && alt.toLowerCase() !== spec.alt.toLowerCase()) return false;
    if (altRe && !altRe.test(alt)) return false;
    const src = i.currentSrc || i.src || i.getAttribute('src') || '';
    if (!src) return false;
    return !srcRe || srcRe.test(src);
  });
  if (!el) return null;
  const src = el.currentSrc || el.src || el.getAttribute('src') || '';
  const m = /^data:image\/(?:png|jpeg|gif|webp);base64,([A-Za-z0-9+/=]+)$/.exec(src);
  if (m) return { b64: m[1] };
  return /^https:\/\//.test(src) ? { url: src } : null;
}

/**
 * Tags the element a `shoot` photo ends at (data-rt-end) and says whether the photo can be taken: 'no-start' when the
 * start element is missing or the page is not on a plan host, 'no-end' when ends were asked for and none matched.
 * Ends: a selector (first match), a `label` (a leaf whose text starts with it; the photo takes in the value beside it),
 * or an exact `text` (a leaf whose text, spaces removed, equals it, such as a card number read earlier). The lowest end wins.
 * With no ends the tag is only cleared.
 */
export function p2MarkEnd(start: string, ends: Array<{ selector?: string; label?: string; text?: string }>, hosts: readonly string[]): 'ok' | 'no-start' | 'no-end' {
  if (!hosts.includes((location.hostname ?? '').toLowerCase())) return 'no-start';
  for (const e of Array.from(document.querySelectorAll('[data-rt-end]'))) e.removeAttribute('data-rt-end');
  try { if (!document.querySelector(start)) return 'no-start'; } catch { return 'no-start'; }
  if (!ends.length) return 'ok';
  const norm = (t: string) => t.replace(/\s+/g, '');
  const leaves = (): Element[] => Array.from(document.body.querySelectorAll('*')).filter(e => !e.children.length);
  let best: Element | null = null;
  const consider = (el: Element | null | undefined) => { if (el && (!best || el.getBoundingClientRect().bottom > best.getBoundingClientRect().bottom)) best = el; };
  for (const e of ends) {
    if (e.selector !== undefined) { try { consider(document.querySelector(e.selector)); } catch { /* bad selector: no end */ } }
    else if (e.text !== undefined) { const want = norm(e.text); if (want) for (const el of leaves()) if (norm(el.textContent || '') === want) consider(el); }
    else if (e.label !== undefined) {
      const want = e.label.trim().toLowerCase();
      for (const el of leaves()) {
        const t = (el.textContent || '').trim();
        if (!want || !t.toLowerCase().startsWith(want)) continue;
        // A bare label: its value sits in the parent beside it.
        const parent = el.parentElement;
        const pt = (parent?.innerText || '').trim();
        consider(t.length <= want.length + 2 && parent && parent !== document.body && pt.length > t.length && pt.length < 400 ? parent : el);
      }
    }
  }
  if (!best) return 'no-end';
  (best as Element).setAttribute('data-rt-end', '1');
  return 'ok';
}
