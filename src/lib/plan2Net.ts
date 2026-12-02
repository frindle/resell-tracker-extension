// Network helpers of the format-2 driver, kept free of chrome globals so they can be tested: a fetch that is checked
// against the plan's hosts after redirects, a body read that stops at the size cap instead of after it, and the test
// for which browser download belongs to a plan step. Nothing here logs a url or a body.
import { urlOnHosts } from './plan2.ts';

export interface FetchedLike {
  ok: boolean;
  status: number;
  url: string;
  type?: string;
  headers: { get(name: string): string | null };
  body: ReadableStream<Uint8Array> | null;
  arrayBuffer(): Promise<ArrayBuffer>;
}
export type FetchLike = (url: string, init: Record<string, unknown>) => Promise<FetchedLike>;

/** Reads at most maxBytes (+ the chunk that crossed it). A declared length over the cap is refused without reading. */
export async function readCapped(r: Pick<FetchedLike, 'headers' | 'body' | 'arrayBuffer'>, maxBytes: number): Promise<{ bytes: Uint8Array; tooBig: boolean }> {
  const declared = Number(r.headers.get('content-length') ?? 0);
  if (declared > maxBytes) { try { await r.body?.cancel(); } catch { /* best effort */ } return { bytes: new Uint8Array(0), tooBig: true }; }
  if (!r.body) {
    const all = new Uint8Array(await r.arrayBuffer());
    return all.length > maxBytes ? { bytes: all.subarray(0, maxBytes + 1), tooBig: true } : { bytes: all, tooBig: false };
  }
  const reader = r.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    chunks.push(value);
    if (total > maxBytes) { try { await reader.cancel(); } catch { /* best effort */ } break; }
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.byteLength; }
  return total > maxBytes ? { bytes: out.subarray(0, maxBytes + 1), tooBig: true } : { bytes: out, tooBig: false };
}

export function toB64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

/** GETs bytes as base64. Null when the final url (after redirects) is not on `hosts`, the status is not ok, or the body is over maxBytes. */
export async function fetchBytesChecked(
  f: FetchLike, url: string, credentials: boolean, maxBytes: number, hosts: readonly string[], trackerHost?: string,
): Promise<string | null> {
  try {
    const r = await f(url, { credentials: credentials ? 'include' : 'omit', redirect: 'follow' });
    if (!r.ok) return null;
    if (!urlOnHosts(r.url || url, hosts, trackerHost)) { try { await r.body?.cancel(); } catch { /* best effort */ } return null; }
    const got = await readCapped(r, maxBytes);
    return got.tooBig ? null : toB64(got.bytes);
  } catch { return null; }
}

/**
 * GET or POST with the session's cookies. A GET may redirect, but only to a plan host (checked on the final url, and
 * the body is not read otherwise). A POST is never redirected (a 307 would re-send the body elsewhere): a redirect fails it.
 */
export async function fetchDataChecked(
  f: FetchLike, url: string, method: 'GET' | 'POST', headers: Record<string, string>, body: string | undefined,
  maxBytes: number, hosts: readonly string[], trackerHost?: string,
): Promise<{ status: number; text: string; tooBig?: boolean } | null> {
  try {
    const r = await f(url, { method, headers, body, credentials: 'include', redirect: method === 'POST' ? 'manual' : 'follow' });
    if (r.type === 'opaqueredirect' || (method === 'POST' && r.status >= 300 && r.status < 400)) { try { await r.body?.cancel(); } catch { /* best effort */ } return null; }
    if (!urlOnHosts(r.url || url, hosts, trackerHost)) { try { await r.body?.cancel(); } catch { /* best effort */ } return null; }
    const got = await readCapped(r, maxBytes);
    return { status: r.status, text: new TextDecoder().decode(got.bytes), ...(got.tooBig ? { tooBig: true } : {}) };
  } catch { return null; }
}

/** A browser download belongs to a plan step when it started after the click and its url is on a plan host. Others are left alone. */
export function downloadMatches(d: { url?: string; finalUrl?: string; startTime?: string }, hosts: readonly string[], trackerHost: string | undefined, sinceMs: number): boolean {
  const url = d.finalUrl || d.url || '';
  if (!urlOnHosts(url, hosts, trackerHost)) return false;
  const t = d.startTime ? Date.parse(d.startTime) : NaN;
  return Number.isNaN(t) ? true : t >= sinceMs - 2000;
}
