// The format-2 interpreter on a fake driver. Every value is made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runPlan2, type Driver2, type Report2 } from '../src/lib/plan2Run.ts';
import { INTERPRETER_VERSION, validatePlan2, type Plan2 } from '../src/lib/plan2.ts';
import { BUNDLED_PLANS } from '../src/lib/stepPlan.ts';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]).toString('base64');
const PDF = Buffer.from('%PDF-1.4 fake').toString('base64');
const HTML = Buffer.from('<html>not an image</html>').toString('base64');

interface FakeOpts {
  host?: string; reads?: Record<string, unknown>; conds?: (c: any) => boolean; clicks?: 'ok' | 'none' | 'denied'; fills?: 'ok' | 'none' | 'denied';
  image?: { url: string } | { b64: string } | null; bytes?: string | null; pdf?: string | null; download?: any; data?: { status: number; text: string } | null;
  postOk?: boolean; select?: boolean; key?: boolean; diag?: unknown; clockStep?: number;
}
class Fake implements Driver2 {
  log: string[] = []; posts: Array<{ path: string; body: any }> = []; fetched: Array<{ url: string; cred: boolean }> = []; datas: any[] = []; fills: string[] = [];
  clock = 0; closed = 0; denyArg = ''; nextTab = 1; hostNow: string;
  o: FakeOpts;
  constructor(o: FakeOpts = {}) { this.o = o; this.hostNow = o.host ?? 'shop.example.com'; }
  async open(url: string) { this.log.push(`open`); this.hostNow = new URL(url).hostname; return this.nextTab++; }
  async navigate(_t: number, url: string) { this.log.push('navigate'); this.hostNow = new URL(url).hostname; }
  async host() { return this.hostNow; }
  async probe(_t: number, c: any) { this.log.push('probe'); return this.o.conds ? this.o.conds(c) : false; }
  async click(_t: number, _s: any, deny: string) { this.log.push('click'); this.denyArg = deny; return this.o.clicks ?? 'ok'; }
  async fill(_t: number, _sel: string, v: string, _s: boolean, deny: string) { this.log.push('fill'); this.fills.push(v); this.denyArg = deny; return this.o.fills ?? 'ok'; }
  async select() { this.log.push('select'); return this.o.select ?? true; }
  async key() { this.log.push('key'); return this.o.key ?? true; }
  async scroll() { this.log.push('scroll'); return true; }
  async read(_t: number, spec: any) { this.log.push('read'); const k = spec.url ? 'url' : spec.list ? 'list' : 'fields'; return this.o.reads?.[k] ?? null; }
  async findImage() { this.log.push('findImage'); return this.o.image === undefined ? null : this.o.image; }
  async fetchBytes(_t: number, url: string, cred: boolean) { this.fetched.push({ url, cred }); return this.o.bytes === undefined ? PNG : this.o.bytes; }
  async pdf() { this.log.push('pdf'); return this.o.pdf === undefined ? PDF : this.o.pdf; }
  async captureDownload() { this.log.push('download'); return this.o.download ?? { url: 'https://shop.example.com/f/1' }; }
  async fetchData(_t: number | null, url: string, method: string, headers: any, body: string | undefined) { this.datas.push({ url, method, headers, body }); return this.o.data === undefined ? { status: 200, text: '{"data":{"a":{"b":7},"rows":[1,2]}}' } : this.o.data; }
  async post(path: string, body: unknown) { this.posts.push({ path, body }); return this.o.postOk ?? true; }
  async diag() { return this.o.diag; }
  async closeAll() { this.closed++; }
  async sleep(ms: number) { this.clock += ms; }
  ticks = 0;
  now() { return this.clock + (this.o.clockStep ?? 0) * this.ticks++; }
}

const plan = (steps: unknown[], over: Record<string, unknown> = {}): Plan2 => {
  const p = { format: 2, hosts: ['shop.example.com', 'cdn.example.org'], inputs: { u: { type: 'url' }, id: { type: 'id', pattern: '^[A-Z0-9]+$' } }, steps, ...over };
  const v = validatePlan2(p);
  assert.equal(v.ok, true, JSON.stringify(v));
  return p as unknown as Plan2;
};
const IN = { u: 'https://shop.example.com/start', id: 'ABC123' };
const IN_SPEC = { u: { type: 'url' }, id: { type: 'id', pattern: '^[A-Z0-9]+$' } };
const run = (p: Plan2, d: Fake, inputs: Record<string, unknown> = IN, name = 'demo'): Promise<Report2> => runPlan2(name, p, 3, d, inputs, { commandId: 9, trackerHost: 'tracker.example.net' });
const OPEN = { id: 'o', do: 'open', url: '{u}' };

test('open, wait, read fields/list/url, if/else, each, set, post result shape', async () => {
  const d = new Fake({
    conds: c => c.exists === '#ready',
    reads: { fields: { title: 'Hello', n: '3' }, list: [{ k: 'a' }, { k: 'b' }, { k: 'c' }], url: 'https://shop.example.com/now' },
  });
  const p = plan([
    OPEN,
    { id: 'w', do: 'wait', until: { exists: '#ready' }, timeoutMs: 5000 },
    { id: 'r', do: 'read', fields: { title: { selector: 'h1' }, n: { regex: '(\\d)' } }, into: 'f' },
    { id: 'l', do: 'read', list: { selector: 'li', max: 2, fields: { k: { attr: 'text' } } }, into: 'rows' },
    { id: 'u2', do: 'read', url: true, into: 'cur' },
    { id: 's', do: 'set', into: 'label', value: 'T-{f.title}' },
    { id: 'i', do: 'if', when: { var: 'f.title' }, then: [{ id: 'i1', do: 'set', into: 'branch', value: 'then' }], else: [{ id: 'i2', do: 'set', into: 'branch', value: 'else' }] },
    { id: 'e', do: 'each', in: 'rows', as: 'row', max: 2, steps: [{ id: 'e1', do: 'set', into: 'last', value: '{row.k}' }] },
    { id: 'p', do: 'post', to: 'result', data: { id: '{id}', title: '{f.title}', label: '{label}', branch: '{branch}', last: '{last}', cur: '{cur}', n: '{f.n}' } },
  ]);
  const r = await run(p, d);
  assert.equal(r.status, 'done');
  assert.equal(d.posts.length, 1);
  assert.equal(d.posts[0].path, '/api/extension/plan-result');
  assert.deepEqual(d.posts[0].body, {
    commandId: 9, plan: 'demo', planVersion: 3, files: [],
    data: { id: 'ABC123', title: 'Hello', label: 'T-Hello', branch: 'then', last: 'b', cur: 'https://shop.example.com/now', n: '3' },
  });
  assert.equal(r.result.posted, 1);
  assert.equal(r.result.interpreter, INTERPRETER_VERSION);
  assert.equal(r.result.runner, 'plan2');
  assert.equal(d.closed, 1);
});

test('the else branch runs when the condition is false, and break leaves each', async () => {
  const d = new Fake({ reads: { list: [{ k: 'a' }, { k: 'b' }] } });
  const p = plan([
    OPEN,
    { id: 'l', do: 'read', list: { selector: 'li', max: 5, fields: { k: { attr: 'text' } } }, into: 'rows' },
    { id: 'c', do: 'set', into: 'count', value: 0 },
    { id: 'i', do: 'if', when: { var: 'count' }, then: [{ id: 't', do: 'fail', code: 'wrong-branch' }], else: [{ id: 'x', do: 'set', into: 'hit', value: 'else' }] },
    { id: 'e', do: 'each', in: 'rows', as: 'row', max: 5, steps: [{ id: 'e1', do: 'set', into: 'seen', value: '{row.k}' }, { id: 'e2', do: 'break' }] },
    { id: 'p', do: 'post', to: 'result', data: { hit: '{hit}', seen: '{seen}' } },
  ]);
  const r = await run(p, d);
  assert.equal(r.status, 'done');
  assert.deepEqual(d.posts[0].body.data, { hit: 'else', seen: 'a' });
});

test('click, fill, select, key, scroll, navigate: the deny list is passed down and a denied control fails', async () => {
  const d = new Fake();
  const p = plan([
    OPEN,
    { id: 'n', do: 'navigate', url: 'https://shop.example.com/two' },
    { id: 'f', do: 'fill', selector: '#c', value: '{id}' },
    { id: 's', do: 'select', selector: '#s', value: 'one' },
    { id: 'k', do: 'key', key: 'Enter' },
    { id: 'sc', do: 'scroll', to: 'bottom' },
    { id: 'c', do: 'click', clickable: 'Download label' },
  ], { deny: ['reship'] });
  const r = await run(p, d);
  assert.equal(r.status, 'done');
  assert.deepEqual(d.fills, ['ABC123']);
  assert.match(d.denyArg, /place\\s\+order/);
  assert.match(d.denyArg, /reship/);
  assert.doesNotMatch(d.denyArg, /return/);
  const denied = await run(p, new Fake({ clicks: 'denied' }));
  assert.equal(denied.result.failure?.code, 'click-denied');
  const fillDenied = await run(p, new Fake({ fills: 'denied' }));
  assert.equal(fillDenied.result.failure?.code, 'fill-denied');
  const noSelect = await run(p, new Fake({ select: false }));
  assert.equal(noSelect.result.failure?.code, 'option-not-found');
  const noKey = await run(plan([OPEN, { id: 'k', do: 'key', key: 'Tab', else: 'no-field' }]), new Fake({ key: false }));
  assert.equal(noKey.result.failure?.code, 'no-field');
  const optionalClick = await run(plan([OPEN, { id: 'c', do: 'click', clickable: 'x', optional: true }]), new Fake({ clicks: 'none' }));
  assert.equal(optionalClick.status, 'done');
  const missing = await run(plan([OPEN, { id: 'c', do: 'click', clickable: 'x' }]), new Fake({ clicks: 'none' }));
  assert.equal(missing.result.failure?.code, 'click-not-found');
});

test('image: bytes are sniffed, hosts and size are checked, optional skips, files ride on the post', async () => {
  const steps = (extra: Record<string, unknown> = {}) => plan([
    OPEN,
    { id: 'im', do: 'image', altRx: 'label', hosts: ['cdn.example.org'], formats: ['png'], maxBytes: 100, into: 'pic', ...extra },
    { id: 'p', do: 'post', to: 'result', data: { id: '{id}' }, files: [{ role: 'label', from: 'pic' }] },
  ]);
  const good = new Fake({ image: { url: 'https://cdn.example.org/a.png' } });
  const r = await run(steps(), good);
  assert.equal(r.status, 'done');
  assert.deepEqual(good.posts[0].body.files, [{ role: 'label', mime: 'image/png', b64: PNG }]);
  assert.equal(good.fetched[0].cred, false, 'a different site is fetched without the session');
  const same = new Fake({ image: { url: 'https://shop.example.com/a.png' } });
  await run(steps({ hosts: ['shop.example.com'] }), same);
  assert.equal(same.fetched[0].cred, true);
  assert.equal((await run(steps(), new Fake({ image: { b64: PNG } }))).status, 'done');
  assert.equal((await run(steps(), new Fake({ image: null }))).result.failure?.code, 'image-not-found');
  assert.equal((await run(steps({ else: 'label-missing' }), new Fake({ image: null }))).result.failure?.code, 'label-missing');
  assert.equal((await run(steps(), new Fake({ image: { url: 'https://evil.example.org/a.png' } }))).result.failure?.code, 'image-host');
  assert.equal((await run(steps(), new Fake({ image: { url: 'https://cdn.example.org/a.png' }, bytes: HTML }))).result.failure?.code, 'image-invalid');
  assert.equal((await run(steps(), new Fake({ image: { url: 'https://cdn.example.org/a.png' }, bytes: PDF }))).result.failure?.code, 'image-invalid');
  assert.equal((await run(steps({ maxBytes: 4 }), new Fake({ image: { url: 'https://cdn.example.org/a.png' } }))).result.failure?.code, 'image-invalid');
  const skipped = new Fake({ image: null });
  const o = await run(steps({ optional: true }), skipped);
  assert.equal(o.status, 'done');
  assert.deepEqual(skipped.posts[0].body.files, []);
});

test('pdf: printed page rides along; optional pdf is skipped when printing is unavailable; a non-pdf is refused', async () => {
  const p = (extra: Record<string, unknown> = {}) => plan([OPEN, { id: 'pd', do: 'pdf', into: 'page', ...extra }, { id: 'p', do: 'post', to: 'result', files: [{ role: 'page', from: 'page' }] }]);
  const d = new Fake();
  assert.equal((await run(p(), d)).status, 'done');
  assert.deepEqual(d.posts[0].body.files, [{ role: 'page', mime: 'application/pdf', b64: PDF }]);
  assert.equal((await run(p(), new Fake({ pdf: null }))).result.failure?.code, 'pdf-unavailable');
  const skip = new Fake({ pdf: null });
  assert.equal((await run(p({ optional: true }), skip)).status, 'done');
  assert.deepEqual(skip.posts[0].body.files, []);
  assert.equal((await run(p(), new Fake({ pdf: PNG }))).result.failure?.code, 'pdf-invalid');
});

test('download: the captured url is host-checked, fetched and sniffed', async () => {
  const p = plan([OPEN, { id: 'dl', do: 'download', clickable: 'Download label', hosts: ['shop.example.com'], formats: ['pdf'], into: 'doc' }, { id: 'p', do: 'post', to: 'result', files: [{ role: 'doc', from: 'doc' }] }]);
  const d = new Fake({ bytes: PDF });
  assert.equal((await run(p, d)).status, 'done');
  assert.equal(d.posts[0].body.files[0].mime, 'application/pdf');
  assert.equal(d.fetched[0].cred, true);
  assert.equal((await run(p, new Fake({ bytes: PNG }))).result.failure?.code, 'download-invalid');
  assert.equal((await run(p, new Fake({ download: 'nodownload' }))).result.failure?.code, 'download-not-started');
  assert.equal((await run(p, new Fake({ download: 'denied' }))).result.failure?.code, 'click-denied');
  assert.equal((await run(p, new Fake({ download: 'none' }))).result.failure?.code, 'click-not-found');
  assert.equal((await run(p, new Fake({ download: { url: 'https://cdn.example.org/x.pdf' } }))).result.failure?.code, 'download-host');
});

test('fetch: json pick, status and shape failures, the body is templated', async () => {
  const p = (extra: Record<string, unknown> = {}) => plan([
    OPEN,
    { id: 'f', do: 'fetch', url: 'https://shop.example.com/graphql', method: 'POST', body: { query: 'q', id: '{id}' }, pick: { b: 'data.a.b', rows: 'data.rows' }, into: 'got', ...extra },
    { id: 'p', do: 'post', to: 'result', data: { b: '{got.b}' } },
  ]);
  const d = new Fake();
  assert.equal((await run(p(), d)).status, 'done');
  assert.deepEqual(JSON.parse(d.datas[0].body), { query: 'q', id: 'ABC123' });
  assert.equal(d.datas[0].method, 'POST');
  assert.equal(d.posts[0].body.data.b, 7);
  assert.equal((await run(p(), new Fake({ data: { status: 500, text: '' } }))).result.failure?.code, 'fetch-failed');
  assert.equal((await run(p(), new Fake({ data: null }))).result.failure?.code, 'fetch-failed');
  assert.equal((await run(p({ else: 'sync-failed' }), new Fake({ data: { status: 404, text: '' } }))).result.failure?.code, 'sync-failed');
  assert.equal((await run(p(), new Fake({ data: { status: 200, text: '<html>' } }))).result.failure?.code, 'fetch-not-json');
});

test('taint: a value read from one site is never put in a url or body for another site', async () => {
  const mk = () => plan([
    OPEN,
    { id: 'r', do: 'read', fields: { tok: { selector: '#t' } }, into: 'page' },
    { id: 'go', do: 'navigate', url: 'https://cdn.example.org/x?t={page.tok}' },
  ]);
  const d = new Fake({ reads: { fields: { tok: 'secret-token' } } });
  const r = await run(mk(), d);
  assert.equal(r.result.failure?.code, 'url-not-allowed');
  assert.equal(d.log.filter(x => x === 'navigate').length, 0);
  // Same site is fine.
  const same = plan([OPEN, { id: 'r', do: 'read', fields: { tok: { selector: '#t' } }, into: 'page' }, { id: 'go', do: 'navigate', url: 'https://shop.example.com/x?t={page.tok}' }]);
  assert.equal((await run(same, new Fake({ reads: { fields: { tok: 'abc' } } }))).status, 'done');
  // A fetch body to another host carrying the read value is refused.
  const body = plan([
    OPEN,
    { id: 'r', do: 'read', fields: { tok: { selector: '#t' } }, into: 'page' },
    { id: 'f', do: 'fetch', url: 'https://cdn.example.org/api', method: 'POST', body: { t: '{page.tok}' }, into: 'x' },
  ]);
  const bd = new Fake({ reads: { fields: { tok: 'abc' } } });
  assert.equal((await run(body, bd)).result.failure?.code, 'taint');
  assert.equal(bd.datas.length, 0);
});

test('urls: an input url off the plan hosts, or the tracker host, is never opened', async () => {
  const d = new Fake();
  const r = await run(plan([OPEN]), d, { u: 'https://evil.example.org/x', id: 'A' });
  assert.equal(r.result.failure?.code, 'url-not-allowed');
  assert.equal(d.log.length, 0);
  const t = await runPlan2('demo', plan([OPEN], { hosts: ['shop.example.com', 'tracker.example.net'] }), 1, new Fake(), { u: 'https://tracker.example.net/x', id: 'A' }, { trackerHost: 'tracker.example.net' });
  assert.equal(t.result.failure?.code, 'url-not-allowed');
});

test('caps: step count, run time and tabs', async () => {
  const many = plan([OPEN, ...Array.from({ length: 5 }, (_, i) => ({ id: `s${i}`, do: 'set', into: `v${i}`, value: 'x' }))], { limits: { steps: 3 } });
  assert.equal((await run(many, new Fake())).result.failure?.code, 'too-many-steps');
  const slow = plan([OPEN, { id: 'a', do: 'set', into: 'x', value: 'y' }, { id: 'b', do: 'set', into: 'z', value: 'y' }], { limits: { runMs: 1000 } });
  assert.equal((await run(slow, new Fake({ clockStep: 600 }))).result.failure?.code, 'run-timeout');
  const tabs = plan([OPEN, { id: 'o2', do: 'open', url: 'https://shop.example.com/b' }], { limits: { tabs: 1 } });
  assert.equal((await run(tabs, new Fake())).result.failure?.code, 'too-many-tabs');
  const wait = plan([OPEN, { id: 'w', do: 'wait', until: { exists: '#never' }, timeoutMs: 3000, pollMs: 1000, else: 'never-ready' }]);
  const w = await run(wait, new Fake());
  assert.equal(w.result.failure?.code, 'never-ready');
});

test('failure report: plan, version, step id and type, code, detail; no page values; diag from the driver', async () => {
  const d = new Fake({ reads: { fields: { a: 'private-value' } }, clicks: 'none', diag: { title: 'shape only' } });
  const p = plan([OPEN, { id: 'r', do: 'read', fields: { a: { selector: 'h1' } }, into: 'got' }, { id: 'c', do: 'click', selector: '#gone' }]);
  const r = await run(p, d, IN, 'amazonThing');
  assert.equal(r.status, 'failed');
  assert.deepEqual(r.result.failure, { plan: 'amazonThing', planVersion: 3, stepId: 'c', stepType: 'click', code: 'click-not-found', detail: 'no matching control' });
  assert.deepEqual(r.result.diag, { title: 'shape only' });
  assert.deepEqual(r.result.trace, ['o', 'r', 'c']);
  const text = JSON.stringify(r);
  assert.ok(!text.includes('private-value'));
  assert.ok(!text.includes('ABC123'));
  assert.equal(d.closed, 1);
  const f = await run(plan([OPEN, { id: 'x', do: 'fail', code: 'plan-says-no' }]), new Fake());
  assert.equal(f.result.failure?.code, 'plan-says-no');
});

test('post: a refusal fails the step; stop ends the run cleanly', async () => {
  const p = plan([OPEN, { id: 'p', do: 'post', to: 'result', data: { id: '{id}' } }]);
  assert.equal((await run(p, new Fake({ postOk: false }))).result.failure?.code, 'post-failed');
  const egift = new Fake();
  await run(plan([OPEN, { id: 'p', do: 'post', to: 'egift', data: { id: '{id}' } }]), egift);
  assert.equal(egift.posts[0].path, '/api/extension/egift');
  assert.deepEqual(egift.posts[0].body, { id: 'ABC123' });
  // Any other endpoint name is a plan's own choice: one segment under /api/extension/, the data as the body.
  const named = new Fake();
  await run(plan([OPEN, { id: 'p', do: 'post', to: 'carrier-page', data: { id: '{id}' } }], { minInterpreter: 4 }), named);
  assert.equal(named.posts[0].path, '/api/extension/carrier-page');
  assert.deepEqual(named.posts[0].body, { id: 'ABC123' });
  // A plan that did not pass the validator still cannot leave the prefix.
  const forged = new Fake();
  const f = await run({ format: 2, hosts: ['shop.example.com'], inputs: IN_SPEC, steps: [OPEN, { id: 'p', do: 'post', to: '../admin', data: {} }] } as unknown as Plan2, forged);
  assert.equal(f.result.failure?.code, 'bad-endpoint');
  assert.equal(forged.posts.length, 0);
  const stop = new Fake();
  const r = await run(plan([OPEN, { id: 's', do: 'stop' }, { id: 'p', do: 'post', to: 'result' }]), stop);
  assert.equal(r.status, 'done');
  assert.equal(stop.posts.length, 0);
});

test('the bundled amazonReturnLabel plan: printed label format and QR format', async () => {
  const p = BUNDLED_PLANS!.plans2.amazonReturnLabel;
  const inputs = { orderId: 12, rmaId: 'RMA12345', labelUrl: 'https://www.amazon.com/spr/returns/label/01234567-89ab-cdef-0123-456789abcdef' };
  // Printed label: label image on www.amazon.com, slip on its s3 host.
  const label = new Fake({ host: 'www.amazon.com', conds: c => c.exists?.includes('Mailing'), reads: { fields: { tracking: '1Z0000000000000000' } } });
  let n = 0;
  const imgs = [{ url: 'https://www.amazon.com/documents/download/x/ShipperLabel' }, { url: 'https://trans-rmabarcode-images-na.s3.amazonaws.com/slip.png' }, null];
  label.findImage = async () => imgs[n++] ?? null;
  const r = await runPlan2('amazonReturnLabel', p, 2, label, inputs, { commandId: 5 });
  assert.equal(r.status, 'done', JSON.stringify(r.result.failure));
  const body = label.posts[0].body;
  assert.deepEqual(body.files.map((f: any) => f.role), ['label', 'slip']);
  assert.deepEqual(body.data, { orderId: 12, rmaId: 'RMA12345', returnTracking: '1Z0000000000000000' });
  // QR: no label image, a QR image, and the page printed.
  const qr = new Fake({ host: 'www.amazon.com', conds: c => c.exists?.includes('QR'), reads: { fields: { tracking: null } } });
  let m = 0;
  const qimgs = [null, { url: 'https://trans-qrcode-images-na.s3.amazonaws.com/q.png' }];
  qr.findImage = async () => qimgs[m++] ?? null;
  const r2 = await runPlan2('amazonReturnLabel', p, 2, qr, inputs, { commandId: 5 });
  assert.equal(r2.status, 'done', JSON.stringify(r2.result.failure));
  assert.deepEqual(qr.posts[0].body.files.map((f: any) => f.role), ['qr', 'page']);
  // QR page where printing is unavailable still posts the QR alone.
  const noPdf = new Fake({ host: 'www.amazon.com', conds: c => c.exists?.includes('QR'), pdf: null, reads: { fields: { tracking: null } } });
  let k = 0;
  noPdf.findImage = async () => [null, { url: 'https://trans-qrcode-images-na.s3.amazonaws.com/q.png' }][k++] ?? null;
  const r3 = await runPlan2('amazonReturnLabel', p, 2, noPdf, inputs, {});
  assert.equal(r3.status, 'done');
  assert.deepEqual(noPdf.posts[0].body.files.map((f: any) => f.role), ['qr']);
  // Neither image: a failure code the tracker can show.
  const none = new Fake({ host: 'www.amazon.com', conds: c => c.exists?.includes('QR'), image: null });
  assert.equal((await runPlan2('amazonReturnLabel', p, 2, none, inputs, {})).result.failure?.code, 'label-image-not-found');
  // Signed out.
  const out = new Fake({ host: 'www.amazon.com', conds: c => c.url !== undefined });
  assert.equal((await runPlan2('amazonReturnLabel', p, 2, out, inputs, {})).result.failure?.code, 'signed-out');
});

test('deny: navigate and fetch urls and fetch bodies on the deny list are refused', async () => {
  const nav = plan([OPEN, { id: 'n', do: 'navigate', url: 'https://shop.example.com/account/signOut' }]);
  const d = new Fake();
  assert.equal((await run(nav, d)).result.failure?.code, 'url-denied');
  assert.equal(d.log.filter(x => x === 'navigate').length, 0);
  const f = plan([OPEN, { id: 'f', do: 'fetch', url: 'https://shop.example.com/api/cancel-order?id=1', method: 'GET', into: 'x' }]);
  const fd = new Fake();
  assert.equal((await run(f, fd)).result.failure?.code, 'url-denied');
  assert.equal(fd.datas.length, 0);
  const b = plan([OPEN, { id: 'f', do: 'fetch', url: 'https://shop.example.com/api', method: 'POST', body: { action: 'placeOrder' }, into: 'x' }]);
  const bd = new Fake();
  assert.equal((await run(b, bd)).result.failure?.code, 'body-denied');
  assert.equal(bd.datas.length, 0);
});

test('taint: a value built from several sites keeps every origin', async () => {
  const p = plan([
    OPEN,
    { id: 'r', do: 'read', fields: { tok: { selector: '#t' } }, into: 'page' },
    { id: 'n', do: 'navigate', url: 'https://cdn.example.org/ok' },
    { id: 'r2', do: 'read', fields: { other: { selector: '#t' } }, into: 'page2' },
    { id: 's', do: 'set', into: 'both', value: '{page.tok}-{page2.other}' },
    { id: 'go', do: 'navigate', url: 'https://cdn.example.org/x?t={both}' },
  ]);
  const d = new Fake({ reads: { fields: { tok: 'abc', other: 'def' } } });
  const r = await run(p, d);
  assert.equal(r.result.failure?.code, 'url-not-allowed');
});

test('names: a step may not write an input name', async () => {
  const p = { format: 2, hosts: ['shop.example.com'], inputs: { u: { type: 'url' }, id: { type: 'id', pattern: '^[A-Z0-9]+$' } }, steps: [OPEN, { id: 'r', do: 'read', fields: { a: { selector: '#t' } }, into: 'id' }] };
  assert.equal(validatePlan2(p).ok, false);
});

test('tabs: tabs the page opens count against the cap', async () => {
  const p = plan([OPEN, { id: 'w', do: 'scroll', to: 'top' }]);
  const d = new Fake() as Fake & { tabCount: () => number };
  d.tabCount = () => 99;
  assert.equal((await run(p, d)).result.failure?.code, 'too-many-tabs');
});

test('fetch: a body the driver reports as over the cap fails', async () => {
  const p = plan([OPEN, { id: 'f', do: 'fetch', url: 'https://shop.example.com/api', method: 'GET', into: 'x' }]);
  const d = new Fake({ data: { status: 200, text: 'x', tooBig: true } as never });
  assert.equal((await run(p, d)).result.failure?.code, 'fetch-too-big');
});

test('pause sleeps a random time inside its bounds; an optional wait that times out lets the plan go on', async () => {
  const d = new Fake({ conds: () => false });
  const p = plan([
    OPEN,
    { id: 'pa', do: 'pause', minMs: 5000, maxMs: 6000 },
    { id: 'w', do: 'wait', until: { exists: '#never' }, timeoutMs: 300, pollMs: 100, optional: true },
    { id: 'i', do: 'if', when: { exists: '#never' }, then: [{ id: 'f1', do: 'fail', code: 'unexpected' }], else: [{ id: 'f2', do: 'fail', code: 'page-timeout' }] },
  ]);
  const r = await run(p, d);
  assert.equal(r.status, 'failed');
  assert.equal(r.result.failure?.code, 'page-timeout');
  assert.ok(d.clock >= 5000 + 300, `slept ${d.clock}`);
  assert.ok(d.clock <= 6000 + 600, `slept ${d.clock}`);
});

test('a wait without optional still fails on timeout', async () => {
  const d = new Fake({ conds: () => false });
  const r = await run(plan([OPEN, { id: 'w', do: 'wait', until: { exists: '#never' }, timeoutMs: 300, pollMs: 100 }]), d);
  assert.equal(r.status, 'failed');
  assert.equal(r.result.failure?.code, 'wait-timeout');
});

test('a wait timeout names the host the page was on, nothing more', async () => {
  const d = new Fake({ conds: () => false });
  const r = await run(plan([OPEN, { id: 'w', do: 'wait', until: { exists: '#never' }, timeoutMs: 300, pollMs: 100 }]), d);
  assert.equal(r.result.failure?.detail, 'on shop.example.com');
});

test('the title condition reaches the driver probe', async () => {
  const seen: any[] = [];
  const d = new Fake({ conds: c => { seen.push(c); return c.title === 'consent|blocked'; } });
  const r = await run(plan([OPEN, { id: 'i', do: 'if', when: { title: 'consent|blocked' }, then: [{ id: 'f', do: 'fail', code: 'bot-check' }] }]), d);
  assert.equal(r.status, 'failed');
  assert.deepEqual(seen, [{ title: 'consent|blocked' }]);
});

// ---- interpreter 5 ----
class Fake5 extends Fake {
  events: string[] = []; shots: any[] = []; followFor: number | null = null; shotResult: any = { b64: JPG }; followArgs: any[] = []; clickSpecs: any[] = [];
  seen: any[] = []; tabs: number[] = [];
  async click(t: number, s: any, deny: string) { this.clickSpecs.push(s); return super.click(t, s, deny); }
  async show(t: number) { this.events.push(`show:${t}`); }
  async hide(t: number) { this.events.push(`hide:${t}`); }
  async followTab(op: number, _since: number, waitMs: number) { this.followArgs.push([op, waitMs]); return this.followFor; }
  async shoot(t: number, spec: any) { this.events.push(`shoot:${t}`); this.shots.push(spec); return this.shotResult; }
  async probe(t: number, c: any) { this.tabs.push(t); return super.probe(t, c); }
}
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6]).toString('base64');
const p5 = (steps: unknown[], over: Record<string, unknown> = {}) => plan(steps, { minInterpreter: 5, ...over });

test('wait.show: the page is shown after showAfterMs, hidden when the wait ends, and a long timeout is allowed', async () => {
  let n = 0;
  const d = new Fake5({ conds: () => ++n > 8 });
  const r = await run(p5([OPEN, { id: 'w', do: 'wait', until: { exists: '#card' }, show: true, showAfterMs: 3000, timeoutMs: 600_000, pollMs: 1000 }]), d);
  assert.equal(r.status, 'done');
  assert.deepEqual(d.events, ['show:1', 'hide:1']);
});

test('wait.show: a timeout still hides the page; no show before showAfterMs; no show without show:true', async () => {
  const d = new Fake5({ conds: () => false });
  const r = await run(p5([OPEN, { id: 'w', do: 'wait', until: { exists: '#card' }, show: true, showAfterMs: 2000, timeoutMs: 5000, pollMs: 1000 }]), d);
  assert.equal(r.result.failure?.code, 'wait-timeout');
  assert.deepEqual(d.events, ['show:1', 'hide:1']);
  const quick = new Fake5({ conds: () => false });
  await run(p5([OPEN, { id: 'w', do: 'wait', until: { exists: '#card' }, show: true, showAfterMs: 60_000, timeoutMs: 3000, pollMs: 1000 }]), quick);
  assert.deepEqual(quick.events, []);
  const plain = new Fake5({ conds: () => false });
  await run(p5([OPEN, { id: 'w', do: 'wait', until: { exists: '#card' }, timeoutMs: 30_000, pollMs: 1000 }]), plain);
  assert.deepEqual(plain.events, []);
});

test('wait.show on a driver without show still waits (no crash)', async () => {
  const d = new Fake({ conds: () => false });
  const r = await run(p5([OPEN, { id: 'w', do: 'wait', until: { exists: '#card' }, show: true, showAfterMs: 0, timeoutMs: 2000, pollMs: 500 }]), d);
  assert.equal(r.result.failure?.code, 'wait-timeout');
});

test('click.front shows the page before the delay and the click; without it the click does not show the page', async () => {
  class Order extends Fake5 { async sleep(ms: number) { this.events.push(`sleep:${ms}`); return super.sleep(ms); } async click(t: number, s: any, deny: string) { this.events.push(`click:${t}`); return super.click(t, s, deny); } }
  const d = new Order({ conds: () => true });
  await run(p5([OPEN, { id: 'c', do: 'click', clickable: 'Go', front: true, delayMs: 1500 }], { minInterpreter: 6 }), d);
  assert.deepEqual(d.events.filter(e => /^(show|sleep:1500|click)/.test(e)), ['show:1', 'sleep:1500', 'click:1']);
  const plain = new Order({ conds: () => true });
  await run(p5([OPEN, { id: 'c', do: 'click', clickable: 'Go', delayMs: 1500 }]), plain);
  assert.ok(!plain.events.some(e => e.startsWith('show')));
});

test('click.follow carries on in the tab the click opened; no new tab keeps the same tab; the text spec reaches the driver', async () => {
  const d = new Fake5({ conds: () => true });
  d.followFor = 7;
  await run(p5([OPEN, { id: 'c', do: 'click', text: '^open card$', follow: true }, { id: 'w', do: 'wait', until: { exists: '#x' }, timeoutMs: 1000 }]), d);
  assert.equal(d.clickSpecs[0].text, '^open card$');
  assert.deepEqual(d.followArgs[0], [1, 30_000]);
  assert.equal(d.tabs.at(-1), 7);
  const same = new Fake5({ conds: () => true });
  await run(p5([OPEN, { id: 'c', do: 'click', clickable: 'Go', follow: true }, { id: 'w', do: 'wait', until: { exists: '#x' }, timeoutMs: 1000 }]), same);
  assert.equal(same.tabs.at(-1), 1);
  const nofollow = new Fake5({ conds: () => true });
  nofollow.followFor = 9;
  await run(p5([OPEN, { id: 'c', do: 'click', clickable: 'Go' }, { id: 'w', do: 'wait', until: { exists: '#x' }, timeoutMs: 1000 }]), nofollow);
  assert.equal(nofollow.followArgs.length, 0);
});

test('click.follow: an issuer tab that shows up after the click is picked up by the next wait, and a failure carries the driver notes', async () => {
  class Late extends Fake5 { calls = 0; async followTab() { return ++this.calls >= 4 ? 5 : null; } notes() { return 'v9 click=a>pay.example.com tabs=c:blank'; } }
  const d = new Late({ conds: () => d.tabs.at(-1) === 5 });
  const r = await run(p5([OPEN, { id: 'c', do: 'click', clickable: 'Go', follow: true }, { id: 'w', do: 'wait', until: { exists: '#x' }, timeoutMs: 60_000 }]), d);
  assert.equal(r.status, 'done');
  const none = new Late({ conds: () => false });
  none.followTab = async () => null;
  const f = await run(p5([OPEN, { id: 'c', do: 'click', clickable: 'Go', follow: true }, { id: 'w', do: 'wait', until: { exists: '#x' }, timeoutMs: 3000 }]), none);
  assert.equal(f.result.failure?.code, 'wait-timeout');
  assert.match(f.result.failure!.detail, /\| v9 click=a>pay\.example\.com tabs=c:blank$/);
});

test('click deny: the click carries the redeem words, and a denied click fails the step', async () => {
  const d = new Fake5({ clicks: 'denied' });
  const r = await run(p5([OPEN, { id: 'c', do: 'click', clickable: 'Redeem' }]), d);
  assert.equal(r.result.failure?.code, 'click-denied');
  assert.match('Redeem gift', new RegExp(d.denyArg, 'i'));
  assert.match('apply to your balance', new RegExp(d.denyArg, 'i'));
});

test('shoot: ends are resolved (text from a read), the photo rides on the post, values are not reported', async () => {
  const d = new Fake5({ reads: { fields: { number: '0000111122223333' } } });
  const r = await run(p5([
    OPEN,
    { id: 'rd', do: 'read', fields: { number: { regex: '(\\d+)' } }, into: 'card' },
    { id: 's', do: 'shoot', to: [{ selector: '#pin' }, { label: 'PIN' }, { text: '{card.number}' }], into: 'img' },
    { id: 'p', do: 'post', to: 'result', data: { n: '{card.number}' }, files: [{ role: 'shot', from: 'img' }] },
  ]), d);
  assert.equal(r.status, 'done');
  assert.deepEqual(d.shots[0], { selector: 'body', to: [{ selector: '#pin' }, { label: 'PIN' }, { text: '0000111122223333' }] });
  assert.equal(d.posts[0].body.files[0].role, 'shot');
  assert.equal(d.posts[0].body.files[0].mime, 'image/jpeg');
  assert.ok(!JSON.stringify(r.result).includes('0000111122223333'));
});

test('shoot failures: no end found, a failed photo, a non-jpeg or oversize file; optional skips', async () => {
  const s = { id: 's', do: 'shoot', to: [{ selector: '#pin' }], into: 'img' };
  const code = async (shot: any, extra: Record<string, unknown> = {}) => {
    const d = new Fake5(); d.shotResult = shot;
    return (await run(p5([OPEN, { ...s, ...extra }]), d)).result.failure?.code;
  };
  assert.equal(await code('no-end'), 'shoot-end-not-found');
  assert.equal(await code(null), 'shoot-failed');
  assert.equal(await code({ b64: PNG }), 'shoot-invalid');
  assert.equal(await code({ b64: JPG }, { maxBytes: 3 }), 'shoot-invalid');
  assert.equal(await code('no-end', { else: 'card-not-shown' }), 'card-not-shown');
  assert.equal(await code('no-end', { optional: true }), undefined);
  const plain = new Fake();
  assert.equal((await run(p5([OPEN, s]), plain)).result.failure?.code, 'shoot-unavailable');
});
