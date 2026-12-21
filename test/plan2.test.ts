// Format-2 plans: the validator, the hard-deny rules, typed inputs and capability negotiation. Values are made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_DENY_WORDS, CAPABILITIES, CLICK_DENY_WORDS, INTERPRETER_VERSION, clickDenySource, STEP_NAMES, checkInputs, clickDenied2, denySource, fillDenied, mergeReads, sniffFile, unavailableReason,
  urlOnHosts, validatePlan2, sameSite, endpointPath, hostDenied, onTrackerSite, ENDPOINT_DENY, HOST_DENY_SUFFIXES, type Plan2,
} from '../src/lib/plan2.ts';
import { BUNDLED_PLANS, validatePlanFile } from '../src/lib/stepPlan.ts';
import { NEGOTIATION_QUERY } from '../src/lib/planRemote.ts';

const base = (over: Record<string, unknown> = {}, steps: unknown[] = [{ id: 'o', do: 'open', url: 'https://shop.example.com/a' }]) =>
  ({ format: 2, hosts: ['shop.example.com'], inputs: {}, steps, ...over });
const ok = (p: unknown) => validatePlan2(p);
const bad = (p: unknown, rx: RegExp) => { const r = validatePlan2(p); assert.equal(r.ok, false); assert.match((r as { reason: string }).reason, rx); };

test('the bundled amazonReturnLabel plan validates and maps FETCH_RETURN_LABEL', () => {
  assert.ok(BUNDLED_PLANS);
  assert.ok(BUNDLED_PLANS!.plans2.amazonReturnLabel, JSON.stringify(BUNDLED_PLANS!.unavailable));
  assert.equal(BUNDLED_PLANS!.commands?.FETCH_RETURN_LABEL, 'amazonReturnLabel');
  assert.deepEqual(BUNDLED_PLANS!.unavailable, {});
});

test('every step type validates in a minimal plan', () => {
  const steps = [
    { id: 'a', do: 'open', url: 'https://shop.example.com/a' },
    { id: 'b', do: 'navigate', url: 'https://shop.example.com/b' },
    { id: 'c', do: 'wait', optional: true, until: { any: [{ exists: '#x' }, { count: { selector: 'li', min: 2 } }, { url: 'done' }, { title: 'consent' }, { text: 'ok' }, { clickable: 'go' }, { not: { exists: '#y' } }] }, timeoutMs: 1000 },
    { id: 'd', do: 'click', clickable: 'Download label', allFrames: true, optional: true },
    { id: 'e', do: 'fill', selector: '#q', value: 'hello', submit: false },
    { id: 'f', do: 'select', selector: '#s', value: 'one' },
    { id: 'g', do: 'key', key: 'Enter' },
    { id: 'h', do: 'scroll', to: 'bottom' },
    { id: 'i', do: 'read', fields: { a: { selector: 'h1', attr: 'text' }, b: { regex: 'x(\\d+)', group: 1 } }, into: 'r1' },
    { id: 'j', do: 'read', list: { selector: 'li', max: 5, fields: { n: { attr: 'data-id' } } }, into: 'r2' },
    { id: 'k', do: 'read', url: true, into: 'u' },
    { id: 'l', do: 'image', selector: 'img', into: 'im', optional: true },
    { id: 'm', do: 'pdf', optional: true, into: 'pd' },
    { id: 'n', do: 'fetch', url: 'https://shop.example.com/api', method: 'POST', body: { q: '{r1.a}' }, headers: { accept: 'application/json' }, pick: { x: 'data.x' }, into: 'fx' },
    { id: 'o2', do: 'download', clickable: 'Download', into: 'dl', optional: true },
    { id: 'p', do: 'set', into: 'flag', value: true },
    { id: 'q', do: 'if', when: { var: 'flag' }, then: [{ id: 'q1', do: 'stop' }], else: [{ id: 'q2', do: 'set', into: 'z', value: 'n' }] },
    { id: 'r', do: 'each', in: 'r2', as: 'row', max: 5, steps: [{ id: 'r1b', do: 'break' }] },
    { id: 's', do: 'post', to: 'result', data: { a: '{r1.a}' }, files: [{ role: 'label', from: 'im' }] },
    { id: 't', do: 'fail', code: 'nope-here' },
    { id: 'u', do: 'pause', minMs: 1000, maxMs: 2000 },
    { id: 'v', do: 'shoot', to: [{ selector: '#pin' }], into: 'sh' },
  ];
  const r = ok(base({ minInterpreter: 5 }, steps));
  assert.deepEqual(r, { ok: true });
  const seen = new Set<string>();
  const walk = (list: any[]) => { for (const s of list) { seen.add(s.do); walk(s.then ?? []); walk(Array.isArray(s.else) ? s.else : []); walk(s.steps ?? []); } };
  walk(steps as any[]);
  assert.deepEqual([...seen].sort(), [...STEP_NAMES].sort());
});

test('pause, wait optional and the title condition validate; bad forms are refused', () => {
  const wait = (extra: Record<string, unknown>) => base({}, [{ id: 'o', do: 'open', url: 'https://shop.example.com/a' }, { id: 'w', do: 'wait', until: { exists: '#x' }, ...extra }]);
  assert.deepEqual(ok(wait({ optional: true })), { ok: true });
  bad(wait({ optional: 'yes' }), /true or false/);
  const pause = (extra: Record<string, unknown>) => base({}, [{ id: 'p', do: 'pause', ...extra }]);
  assert.deepEqual(ok(pause({ minMs: 0, maxMs: 500 })), { ok: true });
  bad(pause({ minMs: 500, maxMs: 100 }), /below minMs/);
  bad(pause({ minMs: 0, maxMs: 600_000 }), /integer/);
  bad(pause({ minMs: 0 }), /maxMs/);
  bad(pause({ minMs: 0, maxMs: 5, extra: 1 }), /unknown key/);
  const title = (t: unknown) => base({}, [{ id: 'o', do: 'open', url: 'https://shop.example.com/a' }, { id: 'i', do: 'if', when: { title: t }, then: [{ id: 'f', do: 'fail', code: 'walled' }] }]);
  assert.deepEqual(ok(title('blocked|consent')), { ok: true });
  bad(title('('), /not a valid regex/);
});

test('the plans a tracker can name by capability: pageWindow is advertised', () => {
  assert.ok((CAPABILITIES as readonly string[]).includes('pageWindow'));
  assert.ok(STEP_NAMES.includes('pause'));
  assert.ok(INTERPRETER_VERSION >= 3);
  assert.ok(NEGOTIATION_QUERY.endsWith(`&caps=${CAPABILITIES.join(',')}`));
  assert.match(NEGOTIATION_QUERY, /caps=[^&]*pageWindow/);
  assert.equal(unavailableReason(base({ needs: ['pageWindow', 'pause'], minInterpreter: 3 })), null);
  assert.match(unavailableReason(base({ needs: ['teleportWindow'] })) ?? '', /needs teleportWindow/);
});

test('hosts: public https only, steps cannot leave the plan hosts', () => {
  bad(base({ hosts: ['localhost'] }), /public hostname/);
  bad(base({ hosts: ['10.0.0.1'] }), /public hostname/);
  bad(base({ hosts: ['nas.local'] }), /public hostname/);
  bad(base({}, [{ id: 'o', do: 'open', url: 'https://evil.example.org/a' }]), /plan host/);
  bad(base({}, [{ id: 'o', do: 'open', url: 'http://shop.example.com/a' }]), /https/);
  bad(base({}, [{ id: 'o', do: 'image', selector: 'img', hosts: ['evil.example.org'], into: 'x' }]), /plan lists/);
  assert.equal(urlOnHosts('https://shop.example.com/a', ['shop.example.com']), true);
  assert.equal(urlOnHosts('https://shop.example.com:8443/a', ['shop.example.com']), false);
  assert.equal(urlOnHosts('https://u:p@shop.example.com/a', ['shop.example.com']), false);
  assert.equal(urlOnHosts('https://shop.example.com/a', ['shop.example.com'], 'shop.example.com'), false);
  assert.equal(sameSite('a.example.com', 'b.example.com'), true);
  assert.equal(sameSite('a.example.com', 'a.example.org'), false);
});

test('host denylist: bundled, a signed plan cannot name or reach a host on it', () => {
  for (const h of [
    'github.com', 'raw.githubusercontent.com', 'chromewebstore.google.com', 'addons.mozilla.org',
    'accounts.google.com', 'mail.google.com', 'login.live.com', 'appleid.apple.com', 'outlook.com', 'mail.proton.me',
    'vault.bitwarden.com', 'my.1password.com', 'www.paypal.com', 'secure.chase.com', 'www.americanexpress.com',
    'online.examplebank.com', 'www.bankofexample.com', 'my.example.bank', 'www.examplecreditunion.org',
    'login.example.com', 'signin.example.com', 'sso.example.com', 'auth.example.com', 'accounts.example.com',
    'webmail.example.com', 'pay.example.com', 'checkout.example.com', 'wallet.example.com', 'www.example.gov',
  ]) {
    assert.equal(hostDenied(h), true, h);
    bad(base({ hosts: ['shop.example.com', h] }), /bundled denylist/);
    assert.equal(urlOnHosts(`https://${h}/a`, [h]), false, h);
  }
  for (const h of ['shop.example.com', 'www.amazon.com', 'www.fedex.com', 'www.ups.com', 'tools.usps.com', 'www.memberedelivery.com', 'secure.example.com', 'store.google.com', 'www.apple.com', 'www.microsoft.com']) {
    assert.equal(hostDenied(h), false, h);
  }
  assert.equal(hostDenied('ACCOUNTS.GOOGLE.COM'), true);
  assert.equal(hostDenied('notgithub.com'), false);
  assert.ok(HOST_DENY_SUFFIXES.length > 50);
});

test('the tracker and its site are never a plan target (a run-time rule: only the run knows the tracker)', () => {
  assert.equal(onTrackerSite('tracker.example.net', 'tracker.example.net'), true);
  assert.equal(onTrackerSite('files.example.net', 'tracker.example.net'), true);
  assert.equal(onTrackerSite('shop.example.com', 'tracker.example.net'), false);
  assert.equal(onTrackerSite('shop.example.com', ''), false);
  assert.equal(onTrackerSite('shop.example.com', '192.168.1.20'), false);
  assert.equal(onTrackerSite('shop.example.com', 'localhost'), false);
  assert.equal(urlOnHosts('https://files.example.net/a', ['files.example.net'], 'tracker.example.net'), false);
  assert.equal(urlOnHosts('https://files.example.net/a', ['files.example.net'], 'tracker.example.org'), true);
  const plan = { hosts: ['files.example.net'], inputs: { page: { type: 'url' } } } as unknown as Pick<Plan2, 'hosts' | 'inputs'>;
  assert.equal(checkInputs(plan, { page: 'https://files.example.net/a' }, 'tracker.example.net').ok, false);
  assert.equal(checkInputs(plan, { page: 'https://files.example.net/a' }, 'tracker.example.org').ok, true);
});

test('endpoints: a post names an endpoint, the path is always one segment under /api/extension/', () => {
  assert.equal(endpointPath('result'), '/api/extension/plan-result');
  assert.equal(endpointPath('egift'), '/api/extension/egift');
  assert.equal(endpointPath('carrier-page'), '/api/extension/carrier-page');
  for (const n of ['', 'a/b', '/x', '../x', 'a..b', 'a.b', 'A', 'a_b', '-a', 'a-', 'a--b', '1a', 'a b', 'a?x=1', 'a#b', 'a%2fb', 'https://evil.example.org/x', 'x'.repeat(41), null, 7, ['a']]) {
    assert.equal(endpointPath(n), null, String(n));
  }
  for (const n of ENDPOINT_DENY) assert.equal(endpointPath(n), null, n);
  const post = (to: string, over: Record<string, unknown> = {}) => base(over, [{ id: 'o', do: 'post', to, data: { a: 1 } }]);
  assert.deepEqual(ok(post('result')), { ok: true });
  assert.deepEqual(ok(post('egift')), { ok: true });
  // A name older extensions do not know needs minInterpreter 4, so they report "too old" instead of "invalid".
  bad(post('carrier-page'), /needs minInterpreter 4/);
  bad(post('carrier-page', { minInterpreter: 3 }), /needs minInterpreter 4/);
  assert.deepEqual(ok(post('carrier-page', { minInterpreter: 4 })), { ok: true });
  for (const to of ['pair', 'commands', 'plans', 'scrape-config', 'plan-result', 'a/b', '../admin']) bad(post(to, { minInterpreter: 4 }), /not an endpoint name/);
  assert.ok(INTERPRETER_VERSION >= 4);
});

test('strict: unknown keys, unknown steps, duplicate ids, unset refs, break outside each', () => {
  bad(base({ extra: 1 }), /unknown key/);
  bad(base({}, [{ id: 'o', do: 'eval', code: 'x' }]), /unknown step/);
  bad(base({}, [{ id: 'o', do: 'open', url: 'https://shop.example.com/a', onload: 'x' }]), /unknown key/);
  bad(base({}, [{ id: 'o', do: 'stop' }, { id: 'o', do: 'stop' }]), /duplicate/);
  bad(base({}, [{ id: 'o', do: 'set', into: 'a', value: '{nothing}' }]), /not set before/);
  bad(base({}, [{ id: 'o', do: 'break' }]), /only inside each/);
  bad(base({}, [{ id: 'o', do: 'click', selector: '#a', else: 'Bad Code' }]), /failure code/);
  bad(base({}, [{ id: 'o', do: 'wait', until: { exists: '#a', text: 'b' } }]), /exactly one/);
  bad(base({}, [{ id: 'o', do: 'read', fields: { a: { selector: 'h1', regex: '(' } }, into: 'r' }]), /regex/);
  bad(base({}, [{ id: 'o', do: 'post', to: 'https://evil.example.org/x' }]), /not an endpoint name/);
  bad(base({}, [{ id: 'o', do: 'fetch', url: 'https://shop.example.com/a', headers: { cookie: 'x' }, into: 'f' }]), /not allowed/);
  bad(base({}, [{ id: 'o', do: 'post', to: 'egift', files: [{ role: 'a', from: 'x' }] }]), /only go to result/);
});

test('fill and select values come only from inputs or literals, never from a page read', () => {
  const inputs = { code: { type: 'text', max: 20 } };
  ok(base({ inputs }, [{ id: 'f', do: 'fill', selector: '#c', value: '{code}' }]));
  bad(base({ inputs }, [
    { id: 'r', do: 'read', fields: { a: { selector: 'h1' } }, into: 'got' },
    { id: 'f', do: 'fill', selector: '#c', value: '{got.a}' },
  ]), /not a declared input/);
  bad(base({ inputs }, [
    { id: 'r', do: 'read', fields: { a: { selector: 'h1' } }, into: 'got' },
    { id: 's', do: 'select', selector: '#c', value: '{got.a}' },
  ]), /not a declared input/);
});

test('caps: step count, each depth, list size, url inputs', () => {
  bad(base({}, Array.from({ length: 801 }, (_, i) => ({ id: `s${i}`, do: 'stop' }))), /more than/);
  const leaf = { id: 'z', do: 'stop' };
  const lvl = (id: string, inner: unknown) => ({ id, do: 'each', in: 'rows', as: `r_${id}`, max: 2, steps: [inner] });
  const rows = { id: 'rd', do: 'read', list: { selector: 'li', max: 3, fields: { n: { attr: 'text' } } }, into: 'rows' };
  ok(base({}, [rows, lvl('a', lvl('b', leaf))]));
  bad(base({}, [rows, lvl('a', lvl('b', lvl('c', leaf)))]), /nests at most twice/);
  bad(base({}, [{ id: 'rd', do: 'read', list: { selector: 'li', max: 500, fields: { n: { attr: 'text' } } }, into: 'rows' }]), /1\.\.200/);
  bad(base({ inputs: { u: { type: 'url', bogus: 1 } } }), /unknown key/);
  bad(base({ inputs: { u: { type: 'secret' } } }), /type must be/);
  bad(base({ limits: { steps: 99999 } }), /1\.\.800/);
});

test('hard deny: money, destructive and auth words are always denied; return is not; a plan can only add', () => {
  for (const w of ['Place your order', 'Buy now', 'Pay now', 'Checkout', 'Transfer funds', 'Withdraw', 'Send money', 'Delete account', 'Cancel order', 'Sign out']) {
    assert.equal(clickDenied2(w), true, w);
  }
  for (const w of ['Download label', 'Print label', 'Return items', 'Return label', 'Next', 'View details']) assert.equal(clickDenied2(w), false, w);
  assert.equal(clickDenied2('Reship item'), false);
  assert.equal(clickDenied2('Reship item', ['reship']), true);
  assert.ok(BASE_DENY_WORDS.every(w => clickDenied2(w, [])));
  // A plan's own list is added to the bundled one: there is no way to remove a word.
  const src = denySource(['reship']);
  for (const w of BASE_DENY_WORDS) assert.match(w, new RegExp(src, 'i'));
  bad(base({ deny: 'none' }), /list of up to 40/);
  assert.ok(!BASE_DENY_WORDS.includes('return'));
});

test('hard deny: password and payment-card inputs are never filled', () => {
  assert.equal(fillDenied({ type: 'password' }), true);
  assert.equal(fillDenied({ type: 'text', autocomplete: 'cc-number' }), true);
  assert.equal(fillDenied({ type: 'text', autocomplete: 'on cc-csc' }), true);
  assert.equal(fillDenied({ type: 'text', name: 'cardNumber' }), true);
  assert.equal(fillDenied({ type: 'text', id: 'cvv' }), true);
  assert.equal(fillDenied({ type: 'email', autocomplete: 'email', name: 'email' }), false);
});

test('typed inputs: url (host and path), id, text, number, optional', () => {
  const plan = {
    hosts: ['shop.example.com'],
    inputs: {
      page: { type: 'url', path: '^/label/\\d+$' }, rma: { type: 'id', pattern: '^[A-Z0-9]{6,10}$' }, note: { type: 'text', max: 5, optional: true }, n: { type: 'number', min: 1, max: 10 },
    },
  } as unknown as Pick<Plan2, 'hosts' | 'inputs'>;
  const good = { page: 'https://shop.example.com/label/12', rma: 'ABC123', n: 3, extra: 'dropped' };
  const r = checkInputs(plan, good);
  assert.equal(r.ok, true);
  assert.deepEqual((r as { values: object }).values, { page: good.page, rma: 'ABC123', n: 3 });
  for (const v of [
    { ...good, page: 'https://evil.example.org/label/12' }, { ...good, page: 'https://shop.example.com/other' }, { ...good, rma: 'bad id' },
    { ...good, note: 'toolong' }, { ...good, n: 11 }, { ...good, n: '3' }, { rma: 'ABC123', n: 3 },
  ]) assert.equal(checkInputs(plan, v).ok, false);
  assert.equal(checkInputs(plan, null).ok, false);
});

test('capability negotiation: newer interpreter or unknown needs mark a plan unavailable, not the file invalid', () => {
  assert.equal(unavailableReason(base()), null);
  assert.match(unavailableReason(base({ minInterpreter: INTERPRETER_VERSION + 1 }))!, /needs interpreter/);
  assert.match(unavailableReason(base({ needs: ['hologram'] }))!, /hologram/);
  assert.equal(unavailableReason(base({ needs: ['downloads', 'pdf'] })), null);
  const file = {
    version: 7,
    plans: {
      newer: { ...base({ minInterpreter: INTERPRETER_VERSION + 1 }), steps: [{ id: 'x', do: 'teleport' }] },
      broken: base({}, [{ id: 'x', do: 'eval' }]),
      fine: base(),
    },
    commands: { FETCH_THING: 'fine' },
  };
  const r = validatePlanFile(file);
  assert.equal(r.ok, true);
  const f = (r as { file: { plans2: object; unavailable: Record<string, string>; commands?: object } }).file;
  assert.deepEqual(Object.keys(f.plans2), ['fine']);
  assert.match(f.unavailable.newer, /needs interpreter/);
  assert.match(f.unavailable.broken, /^invalid:/);
  assert.deepEqual(f.commands, { FETCH_THING: 'fine' });
  assert.equal(validatePlanFile({ version: 1, plans: {}, commands: { lower: 'x' } }).ok, false);
  assert.match(NEGOTIATION_QUERY, new RegExp(`^interp=${INTERPRETER_VERSION}&steps=open,navigate`));
  for (const s of STEP_NAMES) assert.ok(NEGOTIATION_QUERY.includes(s));
});

test('file sniffing and frame merging', () => {
  assert.equal(sniffFile(Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d, 1]))?.format, 'pdf');
  assert.equal(sniffFile(Uint8Array.from([0xff, 0xd8, 0xff, 0]))?.mime, 'image/jpeg');
  assert.equal(sniffFile(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.format, 'png');
  assert.equal(sniffFile(Uint8Array.from([0x3c, 0x68, 0x74, 0x6d, 0x6c])), null);
  assert.deepEqual(mergeReads({ fields: { a: {}, b: {} } }, [{ a: null, b: '2' }, null, { a: '1', b: '9' }]), { a: '1', b: '2' });
  assert.deepEqual(mergeReads({ list: { selector: 'li', max: 3, fields: {} } }, [[1, 2], [3, 4]]), [1, 2, 3]);
  assert.equal(mergeReads({ url: true }, [null, 'https://shop.example.com/a']), 'https://shop.example.com/a');
});

test('urlDenied and textDenied read paths, queries and bodies as words', async () => {
  const { urlDenied, textDenied, FILL_DENY_NAME } = await import('../src/lib/plan2.ts');
  assert.equal(urlDenied('https://shop.example.com/account/signOut'), true);
  assert.equal(urlDenied('https://shop.example.com/a?action=cancel-order'), true);
  assert.equal(urlDenied('https://shop.example.com/returns/label'), false);
  assert.equal(urlDenied('not a url'), true);
  assert.equal(textDenied('{"x":"placeOrder"}'), true);
  assert.equal(textDenied('{"x":"hello"}'), false);
  assert.equal(urlDenied('https://shop.example.com/returns/label', ['label']), true);
  for (const n of ['cvn', 'card_expiry', 'verificationCode', 'creditcard'.replace('creditcard', 'credit-card')]) assert.equal(FILL_DENY_NAME.test(n.toLowerCase()), true, n);
  assert.equal(clickDenied2('Log off'), true);
});

// ---- interpreter 5: show, follow, click text, shoot, click-only deny words ----
const v5 = (steps: unknown[], over: Record<string, unknown> = {}) => base({ minInterpreter: 5, ...over }, [{ id: 'o', do: 'open', url: 'https://shop.example.com/a' }, ...steps]);

test('interpreter 5: wait.show, click.follow, click.text and shoot validate with minInterpreter 5', () => {
  assert.ok(INTERPRETER_VERSION >= 5);
  assert.ok(STEP_NAMES.includes('shoot'));
  assert.deepEqual(ok(v5([
    { id: 'w', do: 'wait', until: { exists: '#card' }, show: true, showAfterMs: 5000, timeoutMs: 600_000 },
    { id: 'c', do: 'click', text: '^\\s*open card\\s*$', follow: true },
    { id: 'r', do: 'read', fields: { n: { regex: 'Number\\s*(\\d+)' } }, into: 'card' },
    { id: 's', do: 'shoot', to: [{ selector: '#pin' }, { label: 'PIN' }, { text: '{card.n}' }], into: 'img' },
  ])), { ok: true });
  assert.deepEqual(ok(v5([{ id: 's', do: 'shoot', into: 'img' }])), { ok: true });
});

test('interpreter 6: click.front validates with minInterpreter 6 and is refused below it or in a bad form', () => {
  assert.ok(INTERPRETER_VERSION >= 6);
  const c = { id: 'c', do: 'click', clickable: 'Get card', front: true, follow: true, delayMs: 1500 };
  assert.deepEqual(ok(v5([c], { minInterpreter: 6 })), { ok: true });
  bad(v5([c]), /click\.front need minInterpreter 6/);
  bad(v5([{ ...c, front: 'yes' }], { minInterpreter: 6 }), /true or false/);
});

test('interpreter 5: each new feature without minInterpreter 5 is refused, and bad forms are refused', () => {
  const noMin = (steps: unknown[]) => base({}, [{ id: 'o', do: 'open', url: 'https://shop.example.com/a' }, ...steps]);
  bad(noMin([{ id: 'w', do: 'wait', until: { exists: '#x' }, show: true }]), /wait\.show need minInterpreter 5/);
  bad(noMin([{ id: 'c', do: 'click', text: 'x', follow: true }]), /need minInterpreter 5/);
  bad(base({ minInterpreter: 4 }, [{ id: 's', do: 'shoot', into: 'img' }]), /shoot need minInterpreter 5/);
  bad(v5([{ id: 'w', do: 'wait', until: { exists: '#x' }, timeoutMs: 600_000 }]), /integer 100\.\.300000/);
  bad(v5([{ id: 'w', do: 'wait', until: { exists: '#x' }, show: true, timeoutMs: 600_001 }]), /integer 100\.\.600000/);
  bad(v5([{ id: 'w', do: 'wait', until: { exists: '#x' }, showAfterMs: 10 }]), /needs show: true/);
  bad(v5([{ id: 'w', do: 'wait', until: { exists: '#x' }, show: 'yes' }]), /true or false/);
  bad(v5([{ id: 'c', do: 'click', text: '(' }]), /valid regex/);
  bad(v5([{ id: 's', do: 'shoot', to: [], into: 'i' }]), /1\.\.4 ends/);
  bad(v5([{ id: 's', do: 'shoot', to: [{ selector: 'a', label: 'b' }], into: 'i' }]), /exactly one/);
  bad(v5([{ id: 's', do: 'shoot', to: [{ text: '{nope}' }], into: 'i' }]), /not set before/);
  bad(v5([{ id: 's', do: 'shoot' }]), /\.into must be/);
});

test('interpreter 5: an older extension marks such a plan unavailable, never runs it', () => {
  const p = { ...v5([{ id: 's', do: 'shoot', into: 'img' }]), minInterpreter: INTERPRETER_VERSION + 1 };
  assert.match(unavailableReason(p)!, /needs interpreter/);
  // Without minInterpreter the older validator would call the step unknown: also unavailable, never run.
  const file = validatePlanFile({ version: 1, plans: { p: { ...v5([{ id: 'x', do: 'teleport' }]), minInterpreter: 4 } } });
  assert.equal(file.ok, true);
  assert.match((file as any).file.unavailable.p, /^invalid:.*unknown step/);
  assert.deepEqual(Object.keys((validatePlanFile({ version: 1, plans: { p } }) as any).file.plans2), []);
  assert.ok(CAPABILITIES.includes('showPage') && CAPABILITIES.includes('followTab'));
  assert.equal(unavailableReason(base({ needs: ['shoot', 'showPage'] })), null);
});

test('click deny: redeem and apply-to-balance are refused on a click, but a /redeem URL may still be opened', () => {
  for (const w of ['Redeem', 'Redeem gift card', 'redeem now', 'Apply to your balance', 'Apply to balance']) assert.equal(clickDenied2(w), true, w);
  assert.equal(clickDenied2('Open gift card'), false);
  assert.match('Redeem', new RegExp(clickDenySource(['x']), 'i'));
  assert.deepEqual(ok(base({}, [{ id: 'o', do: 'open', url: 'https://shop.example.com/gifts/redeem?x=1' }])), { ok: true });
  for (const w of CLICK_DENY_WORDS) assert.match(w, new RegExp(clickDenySource(['reship']), 'i'));
});
