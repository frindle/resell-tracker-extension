// The format-2 page functions against synthetic pages (made-up values), with linkedom.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import * as P from '../src/lib/plan2Page.ts';
import { clickDenySource, denySource } from '../src/lib/plan2.ts';

const DENY = denySource();
const H = ['shop.example.com'];
const p2Probe = (c: Parameters<typeof P.p2Probe>[0], h: readonly string[] = H) => P.p2Probe(c, h);
const p2Click = (s: Parameters<typeof P.p2Click>[0], d: string, c = false, h: readonly string[] = H) => P.p2Click(s, d, c, h);
const p2Fill = (sel: string, v: string, sub: boolean, d: string, h: readonly string[] = H) => P.p2Fill(sel, v, sub, d, h);
const p2Select = (sel: string, v: string, h: readonly string[] = H) => P.p2Select(sel, v, h);
const p2Key = (k: string, sel?: string, h: readonly string[] = H) => P.p2Key(k, sel, h);
const p2Scroll = (t: string, h: readonly string[] = H) => P.p2Scroll(t, h);
const p2Read = (s: Parameters<typeof P.p2Read>[0], h: readonly string[] = H) => P.p2Read(s, h);
const p2FindImage = (s: Parameters<typeof P.p2FindImage>[0], h: readonly string[] = H) => P.p2FindImage(s, h);

function page(html: string, href = 'https://shop.example.com/page') {
  const w = parseHTML(`<!doctype html><html><body>${html}</body></html>`) as unknown as Record<string, any>;
  const g = globalThis as Record<string, unknown>;
  for (const k of ['document', 'HTMLInputElement', 'HTMLTextAreaElement', 'HTMLElement', 'Event']) g[k] = w[k];
  g.location = { href, hostname: new URL(href).hostname };
  g.KeyboardEvent = class extends (w.Event as typeof Event) { key: string; constructor(type: string, init: { key?: string; bubbles?: boolean; cancelable?: boolean } = {}) { super(type, init); this.key = init.key ?? ''; } };
  g.window = { scrollTo: (x: number, y: number) => { (g as any).__scrolled = [x, y]; } };
  const proto = (w.HTMLElement as { prototype: object }).prototype as Record<string, unknown>;
  if (!Object.getOwnPropertyDescriptor(proto, 'innerText')) Object.defineProperty(proto, 'innerText', { get(this: { textContent: string }) { return this.textContent; }, configurable: true });
  if (!proto.scrollIntoView) proto.scrollIntoView = function () {};
  proto.getBoundingClientRect = function () { return { left: 10, top: 20, width: 30, height: 40, right: 0, bottom: 0, x: 0, y: 0 }; };
  return w.document as Document;
}

test('probe: exists, count, text, url, clickable; bad selectors and regexes are skipped', () => {
  page(`<ul><li>a</li><li>b</li></ul><p>Return label ready</p><button>Download label</button>`, 'https://shop.example.com/label/9');
  assert.equal(p2Probe({ exists: 'ul li' }), true);
  assert.equal(p2Probe({ exists: '#none' }), false);
  assert.equal(p2Probe({ count: { selector: 'li', min: 2 } }), true);
  assert.equal(p2Probe({ count: { selector: 'li', min: 3 } }), false);
  assert.equal(p2Probe({ count: { selector: 'li', max: 1 } }), false);
  assert.equal(p2Probe({ text: 'label ready' }), true);
  assert.equal(p2Probe({ url: '/label/\\d+$' }), true);
  assert.equal(p2Probe({ url: '/signin' }), false);
  assert.equal(p2Probe({ clickable: 'download LABEL' }), true);
  assert.equal(p2Probe({ exists: '((' }), false);
  assert.equal(p2Probe({ text: '(' }), false);
  assert.equal(p2Probe({ url: '(' }), false);
});

test('click: locate returns the centre; denied controls are never clicked; return is clickable', () => {
  const d = page(`<button id="dl">Download label</button><button id="ret">Return items</button><button id="pay">Place your order</button><button id="so">Sign out</button><a id="n" href="#">Next page</a>`);
  const seen: string[] = [];
  for (const id of ['dl', 'ret', 'pay', 'so', 'n']) d.getElementById(id)!.addEventListener('click', () => seen.push(id));
  assert.deepEqual(p2Click({ clickable: 'download label' }, DENY), { status: 'ok', x: 25, y: 40, tag: 'button' });
  assert.equal(p2Click({ clickable: 'return items' }, DENY).status, 'ok');
  assert.equal(p2Click({ selector: '#pay' }, DENY).status, 'denied');
  assert.equal(p2Click({ clickable: 'sign out' }, DENY).status, 'denied');
  assert.equal(p2Click({ clickable: 'missing' }, DENY).status, 'none');
  assert.equal(p2Click({ orText: '^next\\b' }, DENY).status, 'ok');
  assert.equal(p2Click({ orText: '(' }, DENY).status, 'none');
  assert.deepEqual(seen, []);
  assert.equal(p2Click({ clickable: 'download label' }, DENY, true).status, 'ok');
  assert.equal(p2Click({ selector: '#pay' }, DENY, true).status, 'denied');
  assert.equal(p2Click({ clickable: 'sign out' }, DENY, true).status, 'denied');
  assert.deepEqual(seen, ['dl']);
  // A control that is denied only by a plan-added word is refused too.
  assert.equal(p2Click({ clickable: 'return items' }, denySource(['return items'])).status, 'denied');
  // An empty or broken deny source refuses everything (fail closed).
  assert.equal(p2Click({ clickable: 'download label' }, '(').status, 'denied');
});

test('fill: never password or payment-card fields; sets text inputs; denies a denied submit button', () => {
  const d = page(`<form><input id="t" type="text"><input id="pw" type="password"><input id="cc" type="text" autocomplete="cc-number"><input id="cn" name="cardNumber"><button type="submit">Pay now</button></form><input id="e" type="email">`);
  assert.equal(p2Fill('#pw', 'x', false, DENY), 'denied');
  assert.equal(p2Fill('#cc', 'x', false, DENY), 'denied');
  assert.equal(p2Fill('#cn', 'x', false, DENY), 'denied');
  assert.equal((d.getElementById('pw') as HTMLInputElement).value, '');
  assert.equal(p2Fill('#nothing', 'x', false, DENY), 'none');
  assert.equal(p2Fill('#e', 'fake@example.com', false, DENY), 'ok');
  assert.equal((d.getElementById('e') as HTMLInputElement).value, 'fake@example.com');
  // The form's submit button is "Pay now": submitting is refused.
  assert.equal(p2Fill('#t', 'hi', true, DENY), 'denied');
});

test('select and key and scroll', () => {
  const d = page(`<select id="s"><option value="a">Alpha</option><option value="b">Beta</option></select><input id="i">`);
  assert.equal(p2Select('#s', 'beta'), true);
  assert.equal((d.getElementById('s') as HTMLSelectElement).value, 'b');
  assert.equal(p2Select('#s', 'nope'), false);
  assert.equal(p2Select('#i', 'a'), false);
  assert.equal(p2Select('#missing', 'a'), false);
  const keys: string[] = [];
  d.getElementById('i')!.addEventListener('keydown', e => keys.push((e as KeyboardEvent).key));
  assert.equal(p2Key('Enter', '#i'), true);
  assert.deepEqual(keys, ['Enter']);
  assert.equal(p2Key('Enter', '#missing'), false);
  assert.equal(p2Scroll('#i'), true);
  assert.equal(p2Scroll('#missing'), false);
  assert.equal(p2Scroll('top'), true);
});

test('read: fields with attributes and regex groups, lists of rows, the current url', () => {
  page(`<h1>Order 12345</h1><a id="l" href="https://shop.example.com/x" data-ref="r9">link</a><ul><li data-id="1"><span class="t">One</span></li><li data-id="2"><span class="t">Two</span></li></ul><p>Tracking 1Z0000000000000000 here</p>`, 'https://shop.example.com/now');
  const f = p2Read({ fields: {
    title: { selector: 'h1' }, num: { selector: 'h1', regex: 'Order (\\d+)', group: 1 }, href: { selector: '#l', attr: 'href' }, ref: { selector: '#l', attr: 'data-ref' },
    track: { regex: '\\b(1Z[0-9A-Z]{16})\\b', group: 1 }, none: { selector: '#nothing' }, nomatch: { selector: 'h1', regex: 'zzz' },
  } }) as Record<string, string | null>;
  assert.equal(f.title, 'Order 12345');
  assert.equal(f.num, '12345');
  assert.equal(f.href, 'https://shop.example.com/x');
  assert.equal(f.ref, 'r9');
  assert.equal(f.track, '1Z0000000000000000');
  assert.equal(f.none, null);
  assert.equal(f.nomatch, null);
  const rows = p2Read({ list: { selector: 'li', max: 5, fields: { id: { attr: 'data-id' }, t: { selector: '.t' } } } }) as Array<Record<string, string>>;
  assert.deepEqual(rows, [{ id: '1', t: 'One' }, { id: '2', t: 'Two' }]);
  assert.equal((p2Read({ list: { selector: 'li', max: 1, fields: { t: { selector: '.t' } } } }) as unknown[]).length, 1);
  assert.equal(p2Read({ url: true }), 'https://shop.example.com/now');
  assert.deepEqual(p2Read({ list: { selector: '((', max: 3, fields: { t: { selector: '.t' } } } }), []);
});

test('findImage: by alt regex, selector and src; data images come back as base64; non-https is refused', () => {
  page(`<img alt="Return Mailing Label" src="https://shop.example.com/a.png"><img alt="QR Code Label" src="https://cdn.example.org/q.png"><img alt="inline" src="data:image/png;base64,AAAA"><img alt="plain" src="http://shop.example.com/p.png"><img alt="" src="https://shop.example.com/z.png" id="z">`);
  assert.deepEqual(p2FindImage({ altRx: '^\\s*return\\s+mailing\\s+label\\s*$' }), { url: 'https://shop.example.com/a.png' });
  assert.deepEqual(p2FindImage({ alt: 'qr code label' }), { url: 'https://cdn.example.org/q.png' });
  assert.deepEqual(p2FindImage({ alt: 'inline' }), { b64: 'AAAA' });
  assert.equal(p2FindImage({ alt: 'plain' }), null);
  assert.deepEqual(p2FindImage({ selector: '#z' }), { url: 'https://shop.example.com/z.png' });
  assert.equal(p2FindImage({ altRx: 'nothing here' }), null);
  assert.equal(p2FindImage({ altRx: '(' }) !== undefined, true);
  assert.equal(p2FindImage({ altRx: 'return', srcRx: 'zzz' }), null);
});

test('hosts: every page function does nothing on a hostname the plan does not list (frames, redirects)', () => {
  page(`<button id="b">Download label</button><input id="i"><p>hello</p>`, 'https://evil.example.net/x');
  assert.equal(p2Probe({ text: 'hello' }), false);
  assert.equal(p2Click({ clickable: 'download label' }, DENY).status, 'none');
  assert.equal(p2Fill('#i', 'x', false, DENY), 'none');
  assert.equal(p2Select('#i', 'a'), false);
  assert.equal(p2Key('Enter', '#i'), false);
  assert.equal(p2Scroll('top'), false);
  assert.equal(p2Read({ url: true }), null);
  assert.equal(p2FindImage({ alt: 'x' }), null);
});

test('click: reports the found element tag and its link host only', () => {
  page(`<a id="l" href="https://pay.example.com/claim?t=secret">Get card</a><span id="s">Get card too</span>`);
  assert.deepEqual(p2Click({ selector: '#l' }, DENY), { status: 'ok', x: 25, y: 40, tag: 'a', hrefHost: 'pay.example.com' });
  assert.deepEqual(p2Click({ selector: '#s' }, DENY), { status: 'ok', x: 25, y: 40, tag: 'span' });
});

test('click: an icon-only control named by aria-label, title or value is denied by that name', () => {
  page(`<button id="a" aria-label="Place your order"><svg></svg></button><input id="v" type="submit" value="Pay now"><button id="t" title="Sign out"></button>`);
  assert.equal(p2Click({ selector: '#a' }, DENY).status, 'denied');
  assert.equal(p2Click({ selector: '#v' }, DENY).status, 'denied');
  assert.equal(p2Click({ selector: '#t' }, DENY).status, 'denied');
});

test('fill: a submit is refused when the form has an icon-only deny submit control, and secret fields cannot be read as values', () => {
  const d = page(`<form><input id="t" type="text"><button type="submit" aria-label="Place order"></button></form><input id="pw" type="password" value="made-up-secret"><input id="cn" name="cvv" value="123"><a id="l" data-x="1" href="#">x</a>`);
  assert.equal(p2Fill('#t', 'hi', true, DENY), 'denied');
  assert.equal((p2Read({ fields: { v: { selector: '#pw', attr: 'value' } } }) as Record<string, string | null>).v, null);
  assert.equal((p2Read({ fields: { v: { selector: '#cn', attr: 'value' } } }) as Record<string, string | null>).v, null);
  assert.ok(d);
});

test('click.text: a leaf div with matching text is clicked; redeem and balance controls are denied', () => {
  const CLICK_DENY = clickDenySource();
  page(`<div class="a"><div id="open">Open gift card</div></div><div id="rd">Redeem</div><span id="bal">Apply to your balance</span><div id="nest"><b>Open gift card</b></div>`);
  assert.equal(p2Click({ text: '^\\s*open gift card\\s*$' }, CLICK_DENY).status, 'ok');
  assert.equal(p2Click({ text: '^redeem$' }, CLICK_DENY).status, 'denied');
  assert.equal(p2Click({ text: 'apply to your balance' }, CLICK_DENY).status, 'denied');
  assert.equal(p2Click({ text: '^nothing here$' }, CLICK_DENY).status, 'none');
  assert.equal(p2Click({ text: '(' }, CLICK_DENY).status, 'none');
  assert.equal(P.p2Click({ text: '^open gift card$' }, CLICK_DENY, false, ['other.example.com']).status, 'none');
});

test('markEnd: tags the lowest end by selector, label, or exact text; reports a missing start or end', () => {
  const doc = page(`<main><p>Card</p><div id="row"><span id="k">Card number</span><span id="v">0000 1111</span></div><div id="pin">1234</div></main>`);
  const tagged = () => doc.querySelector('[data-rt-end]')?.id ?? doc.querySelector('[data-rt-end]')?.tagName;
  assert.equal(P.p2MarkEnd('body', [{ selector: '#pin' }], H), 'ok');
  assert.equal(tagged(), 'pin');
  assert.equal(P.p2MarkEnd('body', [{ text: '00001111' }], H), 'ok');
  assert.equal(tagged(), 'v');
  assert.equal(P.p2MarkEnd('body', [{ label: 'card number' }], H), 'ok');
  assert.equal(tagged(), 'row');
  assert.equal(doc.querySelectorAll('[data-rt-end]').length, 1);
  assert.equal(P.p2MarkEnd('body', [{ text: 'nope' }, { label: 'missing' }, { selector: '#gone' }, { selector: '(' }], H), 'no-end');
  assert.equal(doc.querySelectorAll('[data-rt-end]').length, 0);
  assert.equal(P.p2MarkEnd('#nostart', [{ selector: '#pin' }], H), 'no-start');
  assert.equal(P.p2MarkEnd('body', [{ selector: '#pin' }], ['other.example.com']), 'no-start');
  assert.equal(P.p2MarkEnd('body', [], H), 'ok');
  assert.equal(doc.querySelectorAll('[data-rt-end]').length, 0);
});
