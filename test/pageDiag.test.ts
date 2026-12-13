import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDiag, readRawPage, shapeHost, shapePath, shapeText } from '../src/lib/pageDiag.ts';

// Synthetic names, ids and hosts throughout.

test('text keeps UI words, zeroes digits and hides everything else', () => {
  assert.equal(shapeText('Track your package 1Z999AA10123456784 for Sam Example'), 'track your package <w> for <w>+');
  assert.equal(shapeText('Order 112-3456789-0123456 total $12.50'), 'order 000-0000000-0000000 <w> $00.00');
  assert.equal(shapeText('sam@example.test https://example.test/x'), '<w>+');
  assert.equal(shapeText(''), '');
  assert.equal(shapeText(undefined), '');
});

test('hosts: Amazon, AWS and carriers stay, every other host is <host>', () => {
  for (const h of ['www.amazon.com', 'm.media-amazon.com', 'bucket.s3.us-east-1.amazonaws.com', 'www.fedex.com', 'wwwapps.ups.com', 'tools.usps.com']) assert.equal(shapeHost(h), h);
  for (const h of ['cdn.sam-example.test', 'amazon.com.evil.test', '', 'x']) assert.equal(shapeHost(h), '<host>');
});

test('paths: ids replaced, known words kept, query dropped', () => {
  assert.equal(shapePath('/gp/css/order-details/112-3456789-0123456?ref=abc#top'), '/gp/css/order-details/<id>');
  assert.equal(shapePath('/progress-tracker/package/1Z999AA10123456784'), '/progress-tracker/package/<id>');
  assert.equal(shapePath('/images/I/81abCDef12.png'), '/images/<id>/<id>');
  assert.equal(shapePath('/label.png'), '/label.png');
  assert.equal(shapePath(''), '/');
});

test('a whole page is built from raw facts and nothing private survives', () => {
  const d = buildDiag({
    url: 'https://www.amazon.com/gp/css/order-details/112-3456789-0123456?orderID=112-3456789-0123456',
    title: 'Return label for Sam Example',
    headings: ['Print your label', 'Hello Sam'],
    buttons: ['Print label', 'Cancel return 9912'],
    links: ['Sam Example help'],
    labels: ['Email'],
    images: [
      { alt: 'QR code for Sam', src: 'https://m.media-amazon.com/images/I/81abCDef12.png?x=1' },
      { alt: 'tracker pixel', src: 'https://cdn.sam-example.test/p/AbC123.gif' },
    ],
  });
  assert.equal(d.path, '/gp/css/order-details/<id>');
  assert.deepEqual(d.buttons, ['print label', 'cancel return 0000']);
  assert.deepEqual(d.images[0], { alt: 'qr code for <w>', host: 'm.media-amazon.com', path: '/images/<id>/<id>' });
  assert.equal(d.images[1].host, '<host>');
  const text = JSON.stringify(d);
  for (const leak of ['Sam', 'Example', '112-3456789', 'AbC123', 'sam-example', '81abCDef12', '9912']) assert.ok(!text.includes(leak), `leaked ${leak}`);
});

test('bad input gives empty pieces and never throws', () => {
  assert.deepEqual(buildDiag(null), { path: '/', title: '', headings: [], buttons: [], links: [], labels: [], images: [] });
  assert.doesNotThrow(() => buildDiag({ images: [null as never, { alt: 5 as never, src: {} as never }], buttons: 'x' as never }));
  const many = buildDiag({ buttons: Array.from({ length: 50 }, (_, i) => `Button ${i}`) });
  assert.equal(many.buttons.length, 12);
});

test('readRawPage reads visible text and skips data: images, with a small fake document', () => {
  const el = (text: string, attrs: Record<string, string> = {}) => ({ textContent: text, getAttribute: (k: string) => attrs[k] ?? null });
  const doc = {
    title: 'Page',
    location: { href: 'https://www.fedex.com/track/123' },
    querySelectorAll: (sel: string) => sel === 'img'
      ? [el('', { src: 'data:image/png;base64,AAAA' }), el('', { src: 'https://www.fedex.com/a.png', alt: 'logo' })]
      : sel.startsWith('button') ? [el('  Print\n label '), el('x', { 'aria-label': 'Close' })] : [],
  } as unknown as Document;
  const raw = readRawPage(doc);
  assert.deepEqual(raw.buttons, ['Print label', 'Close']);
  assert.equal(raw.images.length, 1);
  assert.equal(raw.url, 'https://www.fedex.com/track/123');
});
