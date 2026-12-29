import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBgSessionHandover, isBgSite } from '../src/lib/bgSession.ts';

test('isBgSite takes only BuyingGroup itself, over https', () => {
  assert.ok(isBgSite('https://buyinggroup.com/login'));
  assert.ok(isBgSite('https://app.buyinggroup.com/'));
  for (const url of [undefined, '', 'http://buyinggroup.com/', 'https://notbuyinggroup.com/', 'https://buyinggroup.com.evil.example/']) {
    assert.equal(isBgSite(url), false);
  }
});

function tracker(state: string, accepts = true) {
  const posts: unknown[] = [];
  const call = async (method: 'GET' | 'POST', body?: { refresh: string }) => {
    if (method === 'GET') return Response.json({ state });
    posts.push(body);
    return new Response(null, { status: accepts ? 200 : 400 });
  };
  return { posts, call };
}

test('hands the session over only when the tracker has none that works', async () => {
  for (const state of ['expired', 'none']) {
    const t = tracker(state);
    assert.equal(await createBgSessionHandover()({ call: t.call, readToken: async () => 'T' }), 'sent');
    assert.deepEqual(t.posts, [{ refresh: 'T' }]);
  }
  const ok = tracker('ok');
  assert.equal(await createBgSessionHandover()({ call: ok.call, readToken: async () => 'T' }), 'skipped');
  assert.deepEqual(ok.posts, []);
});

test('a refused token is not sent again, a new one is', async () => {
  const t = tracker('expired', false);
  const handOver = createBgSessionHandover();
  assert.equal(await handOver({ call: t.call, readToken: async () => 'old' }), 'refused');
  assert.equal(await handOver({ call: t.call, readToken: async () => 'old' }), 'skipped');
  assert.equal(await handOver({ call: t.call, readToken: async () => 'new' }), 'refused');
  assert.equal(t.posts.length, 2);
});

test('nothing happens signed out, unpaired, or on a tracker without the route', async () => {
  const t = tracker('expired');
  assert.equal(await createBgSessionHandover()({ call: t.call, readToken: async () => null }), 'skipped');
  assert.equal(await createBgSessionHandover()({ call: async () => null, readToken: async () => 'T' }), 'skipped');
  assert.equal(await createBgSessionHandover()({ call: async () => new Response(null, { status: 401 }), readToken: async () => 'T' }), 'skipped');
  assert.deepEqual(t.posts, []);
});
