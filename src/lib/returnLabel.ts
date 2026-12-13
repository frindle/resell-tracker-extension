// FETCH_RETURN_LABEL: pure parts. The tracker queues this when Amazon emails "Return request confirmed".
// The extension opens the (logged-in) return label page, reads three images off it by alt text, fetches
// their bytes and posts them back. Nothing the tracker sends or the page contains is trusted: the page
// URL, every image host and path, size and file type are checked here. Never log URLs, ids or tracking.

/** Images read off the page; 'qr' is the store drop-off code that replaces the printed label on some returns. */
export type ImageRole = 'label' | 'slip' | 'hazmat' | 'qr';
/** A part posted to the tracker: an image, or 'page' = the return page printed to PDF (QR drop-offs only). */
export type PartRole = ImageRole | 'page';
export type ImgRef = { alt: string; src: string };
export type ReturnLabelPlan = { orderId: number; rmaId: string; labelUrl: string };
export type Part = { role: PartRole; data: string };

export const MAX_PARTS = 6;
export const MAX_PART_BYTES = 5 * 1024 * 1024;
/** The printed page. The tracker takes up to the same size (lib/amazonReturnLabel.ts). */
export const MAX_PAGE_PDF_BYTES = 15 * 1024 * 1024;

const RMA = /^[A-Za-z0-9]{6,40}$/;
const LABEL_PATH = /^\/spr\/returns\/label\/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
const UPS = /\b1Z[0-9A-Z]{16}\b/;

const ALT_ROLE: Record<string, ImageRole> = {
  'return mailing label': 'label',
  'return authorization slip': 'slip',
  'hazmat label': 'hazmat',
  'qr code label': 'qr',
};

/** The one host each role's image may come from. */
const ROLE_HOST: Record<ImageRole, string> = {
  label: 'www.amazon.com',
  slip: 'trans-rmabarcode-images-na.s3.amazonaws.com',
  hazmat: 'transportation-hazmat-images.s3.amazonaws.com',
  qr: 'trans-qrcode-images-na.s3.amazonaws.com',
};
export const IMAGE_HOSTS: readonly string[] = Object.values(ROLE_HOST);

export function roleForAlt(alt: string): ImageRole | null {
  return ALT_ROLE[alt.replace(/\s+/g, ' ').trim().toLowerCase()] ?? null;
}

/** Page url must be exactly https www.amazon.com /spr/returns/label/<uuid>?rmaId=<same as payload>. */
export function validateLabelUrl(labelUrl: unknown, rmaId: unknown): { ok: true } | { ok: false; error: string } {
  if (typeof rmaId !== 'string' || !RMA.test(rmaId)) return { ok: false, error: 'bad rmaId' };
  if (typeof labelUrl !== 'string') return { ok: false, error: 'bad labelUrl' };
  let u: URL;
  try { u = new URL(labelUrl); } catch { return { ok: false, error: 'bad labelUrl' }; }
  if (u.protocol !== 'https:' || u.hostname !== 'www.amazon.com' || u.port || u.username || u.password) return { ok: false, error: 'labelUrl host not allowed' };
  if (!LABEL_PATH.test(u.pathname)) return { ok: false, error: 'labelUrl path not allowed' };
  const ids = u.searchParams.getAll('rmaId');
  if (ids.length !== 1 || !RMA.test(ids[0]) || ids[0] !== rmaId) return { ok: false, error: 'labelUrl rmaId mismatch' };
  return { ok: true };
}

export function parseReturnLabelPayload(raw: string | null): ReturnLabelPlan | { error: string } {
  let p: { orderId?: unknown; store?: unknown; rmaId?: unknown; labelUrl?: unknown } | null;
  try { p = raw ? JSON.parse(raw) : null; } catch { p = null; }
  if (!p || typeof p !== 'object') return { error: 'bad payload' };
  if (p.store !== 'amazon') return { error: 'store not supported' };
  if (typeof p.orderId !== 'number' || !Number.isInteger(p.orderId) || p.orderId <= 0) return { error: 'bad orderId' };
  const v = validateLabelUrl(p.labelUrl, p.rmaId);
  if (!v.ok) return { error: v.error };
  return { orderId: p.orderId, rmaId: p.rmaId as string, labelUrl: p.labelUrl as string };
}

/** True when src is an https url on exactly the host (and, for the label, path shape) this role allows. */
export function imageAllowed(role: ImageRole, src: string): boolean {
  let u: URL;
  try { u = new URL(src); } catch { return false; }
  if (u.protocol !== 'https:' || u.hostname !== ROLE_HOST[role] || u.port || u.username || u.password) return false;
  if (role === 'label') return /^\/documents\/download\/[A-Za-z0-9._-]+\/ShipperLabel$/.test(u.pathname);
  return u.pathname.length > 1;
}

/** First allowed image per role, from the page's {alt, src} pairs. */
export function pickImages(imgs: readonly ImgRef[]): Partial<Record<ImageRole, string>> {
  const out: Partial<Record<ImageRole, string>> = {};
  for (const i of imgs) {
    const role = roleForAlt(String(i?.alt ?? ''));
    if (!role || out[role]) continue;
    const src = String(i?.src ?? '');
    if (imageAllowed(role, src)) out[role] = src;
  }
  return out;
}

/** Which format the page is in: a printed label wins; a QR code with no label is a store drop-off. */
export function pageFormat(found: Partial<Record<ImageRole, string>>): 'label' | 'qr' | 'none' {
  if (found.label) return 'label';
  return found.qr ? 'qr' : 'none';
}

/** GIF, PNG or JPEG, by magic bytes. */
export function hasImageMagic(b: Uint8Array): boolean {
  if (b.length >= 6 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38 && (b[4] === 0x37 || b[4] === 0x39) && b[5] === 0x61) return true;
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return true;
  return b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
}

/** Size and type gate for one downloaded image. */
export function checkPart(b: Uint8Array): { ok: true } | { ok: false; error: string } {
  if (b.length === 0 || b.length > MAX_PART_BYTES) return { ok: false, error: 'bad size' };
  if (!hasImageMagic(b)) return { ok: false, error: 'not an image' };
  return { ok: true };
}

/** Size and type gate for the printed page: the base64 text the debugger returns, checked before it is decoded or sent. */
export function checkPagePdf(b64: unknown): { ok: true } | { ok: false; error: string } {
  if (typeof b64 !== 'string' || b64.length < 8) return { ok: false, error: 'bad size' };
  if (b64.length > Math.ceil(MAX_PAGE_PDF_BYTES / 3) * 4) return { ok: false, error: 'bad size' };
  // The first 8 base64 characters are the first 6 bytes: enough for "%PDF-".
  let head: string;
  try { head = atob(b64.slice(0, 8)); } catch { return { ok: false, error: 'not a pdf' }; }
  return head.startsWith('%PDF-') ? { ok: true } : { ok: false, error: 'not a pdf' };
}

export function toBase64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

export function findReturnTracking(text: string): string | undefined {
  return UPS.exec(text)?.[0];
}

export function buildReturnLabelBody(plan: ReturnLabelPlan, parts: readonly Part[], returnTracking?: string): Record<string, unknown> {
  return {
    orderId: plan.orderId,
    store: 'amazon',
    rmaId: plan.rmaId,
    ...(returnTracking ? { returnTracking } : {}),
    parts: parts.slice(0, MAX_PARTS).map(p => ({ role: p.role, data: p.data })),
  };
}

/** The tracker's answer: { ok: true, saved, attachmentId?, reason? }. */
export function parseReturnLabelAnswer(status: number, body: unknown): { status: 'done'; result: Record<string, unknown> } | { status: 'failed'; error: string } {
  const b = (body ?? {}) as { ok?: unknown; saved?: unknown; attachmentId?: unknown; reason?: unknown; error?: unknown };
  if (status >= 200 && status < 300 && b.ok === true) {
    return { status: 'done', result: { saved: b.saved === true, ...(b.attachmentId != null ? { attachmentId: b.attachmentId } : {}), ...(typeof b.reason === 'string' ? { reason: b.reason.slice(0, 100) } : {}) } };
  }
  const why = typeof b.error === 'string' ? `: ${b.error.slice(0, 80)}` : '';
  return { status: 'failed', error: `tracker answered ${status}${why}` };
}
