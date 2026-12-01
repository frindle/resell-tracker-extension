import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReturnLabelBody, checkPart, findReturnTracking, hasImageMagic, imageAllowed, parseReturnLabelAnswer, parseReturnLabelPayload,
  pickImages, pageFormat, checkPagePdf, roleForAlt, toBase64, validateLabelUrl, MAX_PART_BYTES, MAX_PAGE_PDF_BYTES,
} from '../src/lib/returnLabel.ts';

const UUID = '11111111-2222-4333-8444-555555555555';
const RMA = 'QxTestAbcRRMA';
const URL_OK = `https://www.amazon.com/spr/returns/label/${UUID}?rmaId=${RMA}`;
const LABEL = 'https://www.amazon.com/documents/download/abc-123/ShipperLabel';
const SLIP = 'https://trans-rmabarcode-images-na.s3.amazonaws.com/x/slip.gif?X-Amz-Signature=fake';
const QR = 'https://trans-qrcode-images-na.s3.amazonaws.com/x/code.png?X-Amz-Signature=fake';
const HAZ = 'https://transportation-hazmat-images.s3.amazonaws.com/x/haz.png?X-Amz-Signature=fake';

test('accepts the exact label page url', () => {
  assert.deepEqual(validateLabelUrl(URL_OK, RMA), { ok: true });
});

test('rejects wrong scheme, host, port, path, and rma mismatches', () => {
  const bad = [
    URL_OK.replace('https', 'http'),
    URL_OK.replace('www.amazon.com', 'amazon.com'),
    URL_OK.replace('www.amazon.com', 'www.amazon.com.evil.test'),
    URL_OK.replace('www.amazon.com', 'www.amazon.com:8443'),
    URL_OK.replace('www.amazon.com', 'user@www.amazon.com'),
    `https://www.amazon.com/spr/returns/label/not-a-uuid?rmaId=${RMA}`,
    `https://www.amazon.com/spr/returns/label/${UUID}/extra?rmaId=${RMA}`,
    `https://www.amazon.com/spr/returns/label/${UUID}`,
    `https://www.amazon.com/spr/returns/label/${UUID}?rmaId=Other123456`,
    `${URL_OK}&rmaId=${RMA}`,
    'nonsense',
  ];
  for (const u of bad) assert.equal(validateLabelUrl(u, RMA).ok, false, u);
  assert.equal(validateLabelUrl(URL_OK, 'ab').ok, false);
  assert.equal(validateLabelUrl(URL_OK, 'has space!').ok, false);
  assert.equal(validateLabelUrl(42, RMA).ok, false);
});

test('payload parsing', () => {
  const good = { orderId: 7, orderNumber: '111-0000000-0000001', store: 'amazon', contractId: UUID, rmaId: RMA, labelUrl: URL_OK };
  assert.deepEqual(parseReturnLabelPayload(JSON.stringify(good)), { orderId: 7, rmaId: RMA, labelUrl: URL_OK });
  for (const p of [null, '{', JSON.stringify({ ...good, store: 'walmart' }), JSON.stringify({ ...good, orderId: '7' }), JSON.stringify({ ...good, orderId: 0 }), JSON.stringify({ ...good, rmaId: 'Other123456' })]) {
    assert.ok('error' in parseReturnLabelPayload(p as string | null));
  }
});

test('role mapping by alt text', () => {
  assert.equal(roleForAlt('Return Mailing Label'), 'label');
  assert.equal(roleForAlt('  return  authorization slip '), 'slip');
  assert.equal(roleForAlt('Hazmat Label'), 'hazmat');
  assert.equal(roleForAlt('Product image'), null);
});

test('host allowlist per role', () => {
  assert.ok(imageAllowed('label', LABEL));
  assert.ok(imageAllowed('slip', SLIP));
  assert.ok(imageAllowed('hazmat', HAZ));
  assert.ok(!imageAllowed('slip', HAZ));
  assert.ok(!imageAllowed('label', SLIP));
  assert.ok(!imageAllowed('label', 'https://www.amazon.com/other/ShipperLabel'));
  assert.ok(!imageAllowed('label', LABEL.replace('https', 'http')));
  assert.ok(!imageAllowed('slip', 'https://trans-rmabarcode-images-na.s3.amazonaws.com.evil.test/x.gif'));
  assert.ok(!imageAllowed('hazmat', 'https://evil.test/x.png'));
  assert.ok(!imageAllowed('hazmat', 'data:image/png;base64,AAAA'));
});

test('pickImages takes allowed images by alt, ignores others, slip and hazmat optional', () => {
  const got = pickImages([
    { alt: 'Logo', src: 'https://evil.test/a.png' },
    { alt: 'Return Mailing Label', src: 'https://evil.test/ShipperLabel' },
    { alt: 'Return Mailing Label', src: LABEL },
    { alt: 'Hazmat Label', src: HAZ },
  ]);
  assert.deepEqual(got, { label: LABEL, hazmat: HAZ });
  assert.deepEqual(pickImages([]), {});
});

test('magic bytes and part checks', () => {
  assert.ok(hasImageMagic(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0])));
  assert.ok(hasImageMagic(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])));
  assert.ok(hasImageMagic(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])));
  assert.ok(!hasImageMagic(new TextEncoder().encode('<html>')));
  assert.ok(!hasImageMagic(new Uint8Array([])));
  assert.equal(checkPart(new Uint8Array([0xff, 0xd8, 0xff])).ok, true);
  assert.equal(checkPart(new Uint8Array(0)).ok, false);
  const big = new Uint8Array(MAX_PART_BYTES + 1); big.set([0xff, 0xd8, 0xff]);
  assert.equal(checkPart(big).ok, false);
});

test('base64 and tracking', () => {
  assert.equal(toBase64(new Uint8Array([72, 105])), 'SGk=');
  assert.equal(toBase64(new Uint8Array(70000)).length, Math.ceil(70000 / 3) * 4);
  assert.equal(findReturnTracking('Track 1Z999AA10123456784 now'), '1Z999AA10123456784');
  assert.equal(findReturnTracking('1Z999AA1012345678'), undefined);
  assert.equal(findReturnTracking('no number'), undefined);
});

test('request body', () => {
  const plan = { orderId: 7, rmaId: RMA, labelUrl: URL_OK };
  const parts = [{ role: 'label' as const, data: 'QQ==' }];
  assert.deepEqual(buildReturnLabelBody(plan, parts), { orderId: 7, store: 'amazon', rmaId: RMA, parts });
  assert.equal((buildReturnLabelBody(plan, parts, '1Z999AA10123456784') as { returnTracking?: string }).returnTracking, '1Z999AA10123456784');
  const many = Array.from({ length: 9 }, () => parts[0]);
  assert.equal((buildReturnLabelBody(plan, many).parts as unknown[]).length, 6);
});

test('tracker answers', () => {
  assert.deepEqual(parseReturnLabelAnswer(200, { ok: true, saved: true, attachmentId: 3 }), { status: 'done', result: { saved: true, attachmentId: 3 } });
  assert.deepEqual(parseReturnLabelAnswer(200, { ok: true, saved: false, reason: 'duplicate' }), { status: 'done', result: { saved: false, reason: 'duplicate' } });
  assert.deepEqual(parseReturnLabelAnswer(400, { error: 'bad parts' }), { status: 'failed', error: 'tracker answered 400: bad parts' });
  assert.equal(parseReturnLabelAnswer(200, null).status, 'failed');
});

test('QR image: alt, exact host, https only', () => {
  assert.equal(roleForAlt('QR Code Label'), 'qr');
  assert.ok(imageAllowed('qr', QR));
  assert.ok(!imageAllowed('qr', QR.replace('https', 'http')));
  assert.ok(!imageAllowed('qr', QR.replace('trans-qrcode-images-na', 'trans-qrcode-images-na.evil')));
  assert.ok(!imageAllowed('qr', 'https://evil.test/trans-qrcode-images-na.s3.amazonaws.com/x.png'));
  assert.ok(!imageAllowed('qr', 'https://trans-qrcode-images-na.s3.amazonaws.com'));
  assert.ok(!imageAllowed('qr', HAZ));
  assert.ok(!imageAllowed('slip', QR));
  assert.ok(!imageAllowed('qr', 'https://www.amazon.com/qr.png'));
});

test('pickImages: the QR is picked, a QR from a wrong host is refused, thumbnails ignored', () => {
  assert.deepEqual(pickImages([
    { alt: 'Unable to load image', src: 'https://m.media-amazon.com/x.jpg' },
    { alt: 'QR Code Label', src: 'https://evil.test/code.png' },
    { alt: 'QR Code Label', src: QR },
  ]), { qr: QR });
  assert.deepEqual(pickImages([{ alt: 'QR Code Label', src: 'https://evil.test/code.png' }]), {});
});

test('page format: printed label keeps the label flow, QR alone is a drop-off, neither is none', () => {
  assert.equal(pageFormat(pickImages([{ alt: 'Return Mailing Label', src: LABEL }])), 'label');
  assert.equal(pageFormat(pickImages([{ alt: 'Return Mailing Label', src: LABEL }, { alt: 'QR Code Label', src: QR }])), 'label');
  assert.equal(pageFormat(pickImages([{ alt: 'QR Code Label', src: QR }])), 'qr');
  assert.equal(pageFormat(pickImages([{ alt: 'QR Code Label', src: 'https://evil.test/c.png' }])), 'none');
  assert.equal(pageFormat({}), 'none');
});

test('page PDF check: magic and size', () => {
  const b64 = (s: string) => btoa(s);
  assert.equal(checkPagePdf(b64('%PDF-1.4 body body')).ok, true);
  assert.equal(checkPagePdf(b64('<html>not a pdf</html>')).ok, false);
  assert.equal(checkPagePdf(undefined).ok, false);
  assert.equal(checkPagePdf('').ok, false);
  assert.equal(checkPagePdf('%%%%%%%%%%').ok, false);
  assert.equal(checkPagePdf('A'.repeat(Math.ceil(MAX_PAGE_PDF_BYTES / 3) * 4 + 4)).ok, false);
});

test('request body carries qr and page parts', () => {
  const plan = { orderId: 7, rmaId: RMA, labelUrl: URL_OK };
  const parts = [{ role: 'qr' as const, data: 'QQ==' }, { role: 'page' as const, data: 'UA==' }];
  assert.deepEqual(buildReturnLabelBody(plan, parts), { orderId: 7, store: 'amazon', rmaId: RMA, parts });
});
