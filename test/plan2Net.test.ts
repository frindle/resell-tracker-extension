// Redirect checks, size caps while reading, and download matching for the format-2 driver. Made-up urls and bytes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { downloadMatches, fetchBytesChecked, fetchDataChecked, readCapped, type FetchLike, type FetchedLike } from '../src/lib/plan2Net.ts';

const HOSTS = ['shop.example.com', 'cdn.example.org'];
function resp(over: Partial<FetchedLike> & { chunks?: number[][]; length?: string }): FetchedLike {
  const chunks = over.chunks ?? [[1, 2, 3]];
  let i = 0;
  let cancelled = false;
  const body = { getReader: () => ({ read: async () => (i < chunks.length ? { done: false, value: new Uint8Array(chunks[i++]) } : { done: true, value: undefined }), cancel: async () => { cancelled = true; } }), cancel: async () => { cancelled = true; } } as unknown as ReadableStream<Uint8Array>;
  const r = { ok: true, status: 200, url: 'https://shop.example.com/a', headers: { get: (n: string) => (n === 'content-length' ? over.length ?? null : null) }, body, arrayBuffer: async () => new ArrayBuffer(0), ...over } as FetchedLike & { cancelled?: () => boolean };
  (r as unknown as { wasCancelled: () => boolean }).wasCancelled = () => cancelled;
  return r;
}

test('readCapped stops reading once past the cap', async () => {
  const got = await readCapped(resp({ chunks: [[1, 2, 3, 4], [5, 6, 7, 8], [9, 9, 9, 9]] }), 5);
  assert.equal(got.tooBig, true);
  assert.ok(got.bytes.length <= 6);
  const ok = await readCapped(resp({ chunks: [[1, 2], [3]] }), 5);
  assert.deepEqual([ok.tooBig, ok.bytes.length], [false, 3]);
  assert.equal((await readCapped(resp({ length: '999' }), 5)).tooBig, true);
});

test('fetchBytes: a redirect that ends off the plan hosts returns null; on-host returns the bytes', async () => {
  const off: FetchLike = async () => resp({ url: 'https://evil.example.net/x' });
  assert.equal(await fetchBytesChecked(off, 'https://shop.example.com/a', true, 100, HOSTS), null);
  const good: FetchLike = async () => resp({ url: 'https://cdn.example.org/x' });
  assert.equal(await fetchBytesChecked(good, 'https://shop.example.com/a', false, 100, HOSTS), Buffer.from([1, 2, 3]).toString('base64'));
  const big: FetchLike = async () => resp({ chunks: [[1, 2, 3, 4, 5, 6, 7, 8]] });
  assert.equal(await fetchBytesChecked(big, 'https://shop.example.com/a', false, 4, HOSTS), null);
});

test('fetchData: a POST is never redirected, a GET redirect off host fails, size is flagged', async () => {
  let init: Record<string, unknown> = {};
  const f: FetchLike = async (_u, i) => { init = i; return resp({ status: 302, type: 'opaqueredirect' }); };
  assert.equal(await fetchDataChecked(f, 'https://shop.example.com/a', 'POST', {}, '{}', 100, HOSTS), null);
  assert.equal(init.redirect, 'manual');
  const off: FetchLike = async () => resp({ url: 'https://evil.example.net/x' });
  assert.equal(await fetchDataChecked(off, 'https://shop.example.com/a', 'GET', {}, undefined, 100, HOSTS), null);
  const big: FetchLike = async () => resp({ chunks: [[65, 65, 65, 65, 65, 65]] });
  const res = await fetchDataChecked(big, 'https://shop.example.com/a', 'GET', {}, undefined, 4, HOSTS);
  assert.equal(res?.tooBig, true);
});

test('downloads: only a plan-host download that started after the click is ours', () => {
  const now = Date.now();
  const t = new Date(now + 100).toISOString();
  assert.equal(downloadMatches({ url: 'https://shop.example.com/f', startTime: t }, HOSTS, undefined, now), true);
  assert.equal(downloadMatches({ url: 'https://evil.example.net/f', startTime: t }, HOSTS, undefined, now), false);
  assert.equal(downloadMatches({ url: 'https://shop.example.com/f', startTime: new Date(now - 60000).toISOString() }, HOSTS, undefined, now), false);
});
