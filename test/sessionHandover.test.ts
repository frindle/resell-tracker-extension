import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSessionHandover, isSite, sessionCookie } from '../src/lib/sessionHandover.ts';

test('isSite takes only the site itself, over https', () => {
  assert.ok(isSite('https://buyinggroup.com/login', 'buyinggroup.com'));
  assert.ok(isSite('https://app.buyinggroup.com/', 'buyinggroup.com'));
  for (const url of [undefined, '', 'http://buyinggroup.com/', 'https://notbuyinggroup.com/', 'https://buyinggroup.com.evil.example/']) {
    assert.equal(isSite(url, 'buyinggroup.com'), false);
  }
});

function tracker(state: string, accepts = true) {
  const posts: unknown[] = [];
  const call = async (method: 'GET' | 'POST', body?: Record<string, string>) => {
    if (method === 'GET') return Response.json({ state });
    posts.push(body);
    return new Response(null, { status: accepts ? 200 : 400 });
  };
  return { posts, call };
}

test('hands the session over only when the tracker has none that works', async () => {
  for (const state of ['expired', 'none']) {
    const t = tracker(state);
    assert.equal(await createSessionHandover('refresh')({ call: t.call, readToken: async () => 'T' }), 'sent');
    assert.deepEqual(t.posts, [{ refresh: 'T' }]);
  }
  const ok = tracker('ok');
  assert.equal(await createSessionHandover('refresh')({ call: ok.call, readToken: async () => 'T' }), 'skipped');
  assert.deepEqual(ok.posts, []);
});

test('a refused token is not sent again, a new one is', async () => {
  const t = tracker('expired', false);
  const handOver = createSessionHandover('refresh');
  assert.equal(await handOver({ call: t.call, readToken: async () => 'old' }), 'refused');
  assert.equal(await handOver({ call: t.call, readToken: async () => 'old' }), 'skipped');
  assert.equal(await handOver({ call: t.call, readToken: async () => 'new' }), 'refused');
  assert.equal(t.posts.length, 2);
});

test('nothing happens signed out, unpaired, or on a tracker without the route', async () => {
  const t = tracker('expired');
  assert.equal(await createSessionHandover('refresh')({ call: t.call, readToken: async () => null }), 'skipped');
  assert.equal(await createSessionHandover('refresh')({ call: async () => null, readToken: async () => 'T' }), 'skipped');
  assert.equal(await createSessionHandover('refresh')({ call: async () => new Response(null, { status: 401 }), readToken: async () => 'T' }), 'skipped');
  assert.deepEqual(t.posts, []);
});

test('BigSky: only the session cookies go over, under the name its address takes', async () => {
  const cookie = sessionCookie([{ name: '__Secure-better-auth.session_token', value: 'a.b' }, { name: 'theme', value: 'dark' }]);
  assert.equal(cookie, '__Secure-better-auth.session_token=a.b');
  assert.equal(sessionCookie([{ name: 'theme', value: 'dark' }]), null);
  const t = tracker('needed');
  assert.equal(await createSessionHandover('cookie')({ call: t.call, readToken: async () => cookie }), 'sent');
  assert.deepEqual(t.posts, [{ cookie }]);
});
