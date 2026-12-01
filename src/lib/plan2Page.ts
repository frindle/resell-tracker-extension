// Format-2 step plans, page side: the scripts chrome.scripting.executeScript runs inside a tab. Each is
// self-contained (serialised: no imports are used at runtime, helpers are repeated), takes selectors and
// patterns as arguments, and returns only flags and values to the background. Selectors and regexes are
// data: a bad one is skipped, never run as code. The hard-deny rules live here too: a password or
// payment-card input is never filled, and an element whose label matches the deny regex is never clicked.
import type { ClickSpec2, ImageSpec, PageCond, ReadSpec2 } from './plan2.ts';

export function p2Probe(cond: PageCond): boolean {
  const rx = (src: string) => { try { return new RegExp(src, 'i'); } catch { return null; } };
  const qa = (sel: string): Element[] => { try { return Array.from(document.querySelectorAll(sel)); } catch { return []; } };
  if (cond.exists !== undefined) return qa(cond.exists).length > 0;
  if (cond.count) {
    const n = qa(cond.count.selector).length;
    return (cond.count.min == null || n >= cond.count.min) && (cond.count.max == null || n <= cond.count.max);
  }
  if (cond.text !== undefined) { const re = rx(cond.text); return !!re && re.test((document.body?.innerText ?? '').slice(0, 100_000)); }
  if (cond.url !== undefined) { const re = rx(cond.url); return !!re && re.test(location.href); }
  if (cond.clickable !== undefined) {
    const want = cond.clickable.toLowerCase();
    return qa('button, a, [role="button"], input[type="button"], input[type="submit"], summary')
      .some(e => (((e as HTMLInputElement).value || e.textContent || '').trim()).toLowerCase().includes(want));
  }
  return false;
}

export type P2ClickRes = { status: 'ok' | 'none' | 'denied'; x?: number; y?: number };
/** Locates (click=false: returns the centre for a trusted click) or synthetically clicks an element. Refuses a denied label. */
export function p2Click(spec: Pick<ClickSpec2, 'selector' | 'clickable' | 'orText'>, deny: string, click = false): P2ClickRes {
  const rx = (src: string) => { try { return src ? new RegExp(src, 'i') : null; } catch { return null; } };
  const qa = (sel: string | undefined): HTMLElement[] => { try { return sel ? Array.from(document.querySelectorAll(sel)) as HTMLElement[] : []; } catch { return []; } };
  const label = (e: Element) => ((e as HTMLInputElement).value || e.textContent || '').trim();
  const denyRe = rx(deny);
  const all = qa('button, a, [role="button"], input[type="button"], input[type="submit"], summary');
  let el: HTMLElement | null = qa(spec.selector)[0] ?? null;
  if (!el && spec.clickable) { const want = spec.clickable.toLowerCase(); el = all.find(e => label(e).toLowerCase().includes(want)) ?? null; }
  if (!el && spec.orText) { const re = rx(spec.orText); if (re) el = all.find(e => re.test(label(e))) ?? null; }
  if (!el || (el as HTMLInputElement).disabled) return { status: 'none' };
  const text = `${label(el)} ${el.getAttribute('aria-label') ?? ''} ${el.getAttribute('title') ?? ''}`;
  if (!denyRe || denyRe.test(text)) return { status: 'denied' };
  if (click) { el.click(); return { status: 'ok' }; }
  el.scrollIntoView({ block: 'center', inline: 'center' });
  const r = el.getBoundingClientRect();
  return { status: 'ok', x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
}

/** Types a value into an input and optionally submits its form. Never touches a password or payment-card field. */
export function p2Fill(selector: string, value: string, submit: boolean, deny: string): 'ok' | 'none' | 'denied' {
  let input: HTMLInputElement | null = null;
  try { input = document.querySelector(selector) as HTMLInputElement | null; } catch { input = null; }
  if (!input) return 'none';
  const type = (input.getAttribute('type') ?? '').toLowerCase();
  const ac = (input.getAttribute('autocomplete') ?? '').toLowerCase();
  const nm = `${input.getAttribute('name') ?? ''} ${input.id ?? ''}`.toLowerCase();
  if (type === 'password' || /(^|\s)cc-/.test(ac) || /(card.?n(um|o)|cc.?num|cvv|cvc|security.?code)/.test(nm)) return 'denied';
  const proto = input.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  input.focus();
  if (setter) setter.call(input, value); else input.value = value;
  for (const t of ['input', 'keyup', 'change']) input.dispatchEvent(new Event(t, { bubbles: true }));
  input.blur();
  if (!submit) return 'ok';
  let denyRe: RegExp | null = null;
  try { denyRe = new RegExp(deny, 'i'); } catch { denyRe = null; }
  const form = input.closest('form');
  const btn = form?.querySelector('button[type="submit"], input[type="submit"], button:not([type])') as HTMLElement | null;
  if (btn) {
    if (!denyRe || denyRe.test(((btn as HTMLInputElement).value || btn.textContent || '').trim())) return 'denied';
    btn.click();
  } else form?.requestSubmit();
  return 'ok';
}

export function p2Select(selector: string, value: string): boolean {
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

export function p2Key(key: string, selector?: string): boolean {
  let el: HTMLElement | null = null;
  try { el = selector ? document.querySelector(selector) as HTMLElement | null : (document.activeElement as HTMLElement | null) ?? document.body; } catch { el = null; }
  if (!el) return false;
  const k = key === 'Space' ? ' ' : key;
  for (const type of ['keydown', 'keypress', 'keyup']) el.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true }));
  return true;
}

export function p2Scroll(to: string): boolean {
  if (to === 'top') { window.scrollTo(0, 0); return true; }
  if (to === 'bottom') { window.scrollTo(0, document.documentElement.scrollHeight); return true; }
  let el: Element | null = null;
  try { el = document.querySelector(to); } catch { el = null; }
  if (!el) return false;
  el.scrollIntoView({ block: 'center' });
  return true;
}

/** Fields, a list of rows, or the current url. A field is null when nothing matched. */
export function p2Read(spec: Pick<ReadSpec2, 'fields' | 'list' | 'url'>): unknown {
  const qa = (root: ParentNode, sel: string): Element[] => { try { return Array.from(root.querySelectorAll(sel)); } catch { return []; } };
  if (spec.url) return location.href;
  const pageText = (document.body?.innerText ?? '').slice(0, 100_000);
  const one = (f: { selector?: string; attr?: string; regex?: string; group?: number }, root: Element | null): string | null => {
    let base: string | null;
    if (f.selector !== undefined) {
      const el = qa(root ?? document, f.selector)[0] ?? (root && root.matches?.(f.selector) ? root : undefined);
      if (!el) return null;
      const a = f.attr ?? 'text';
      if (a === 'text') base = (((el as HTMLElement).innerText ?? el.textContent) ?? '').trim();
      else if (a === 'href' || a === 'src') base = ((el as unknown as Record<string, string>)[a] || el.getAttribute(a)) ?? null;
      else if (a === 'value') base = (el as HTMLInputElement).value ?? el.getAttribute('value');
      else base = el.getAttribute(a);
    } else if (root) {
      const a = f.attr;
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
export function p2FindImage(spec: ImageSpec): { url: string } | { b64: string } | null {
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
