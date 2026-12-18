import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scrubUrl } from '../src/lib/scrubLink.ts';
import { GROUP_SITES, dealDestination, isTrackingLink, trackingRewrite, isOutboundDealLink, siteForHost, isGroupEnabled } from '../src/lib/groupLinks.ts';

const bfmr = GROUP_SITES[0];

test('scrubUrl strips tracking params and canonicalises retailers', () => {
  assert.equal(scrubUrl('https://www.amazon.com/Some-Thing/dp/B012345678?tag=x-20&ref=abc'), 'https://www.amazon.com/dp/B012345678');
  assert.equal(scrubUrl('https://walmart.com/ip/123?wmlspartner=1'), 'https://www.walmart.com/ip/123');
  assert.equal(scrubUrl('https://shop.example.com/p?id=7&utm_source=a&clickid=9'), 'https://shop.example.com/p?id=7');
});

test('scrubUrl unwraps redirector destination params', () => {
  assert.equal(scrubUrl('https://ftc.cash/go?url=' + encodeURIComponent('https://www.bestbuy.com/site/x/1.p?ranMID=1')), 'https://www.bestbuy.com/site/x/1.p');
  assert.equal(scrubUrl('https://redir.example/x?dest=' + encodeURIComponent('https://shop.example.com/a?utm_id=1&k=2')), 'https://shop.example.com/a?k=2');
});

test('scrubUrl rejects non-http', () => {
  assert.equal(scrubUrl('javascript:alert(1)'), null);
  assert.equal(scrubUrl('not a url'), null);
});

test('isOutboundDealLink', () => {
  assert.equal(isOutboundDealLink('https://www.amazon.com/dp/B012345678?tag=z', bfmr), true);
  assert.equal(isOutboundDealLink('https://ftc.cash/go?url=x', bfmr), true);
  assert.equal(isOutboundDealLink('https://www.bfmr.com/deals/1', bfmr), false);
  assert.equal(isOutboundDealLink('https://api.bfmr.com/x', bfmr), false);
  assert.equal(isOutboundDealLink('https://notbfmr.com/x', bfmr), true);
  assert.equal(isOutboundDealLink('https://www.buyinggroup.com/x', bfmr), false);
  assert.equal(isOutboundDealLink('https://discord.gg/abc', bfmr), false);
  assert.equal(isOutboundDealLink('mailto:a@b.com', bfmr), false);
  assert.equal(isOutboundDealLink('https://tracker.lan/go', bfmr, 'tracker.lan'), false);
});

test('apple and google store product links are intercepted', () => {
  assert.equal(isOutboundDealLink('https://www.apple.com/shop/buy-iphone/iphone-16', bfmr), true);
  assert.equal(isOutboundDealLink('https://store.google.com/product/pixel_9', bfmr), true);
});

test('same-site redirect wrapping a retailer URL is intercepted, original href kept', () => {
  const wrapped = 'https://www.bfmr.com/out?url=' + encodeURIComponent('https://www.bestbuy.com/site/x/1.p');
  assert.equal(isOutboundDealLink(wrapped, bfmr), true);
  assert.equal(dealDestination(wrapped).url,
    'https://www.bestbuy.com/site/x/1.p');
});

test('same-site links with no dest, a same-site dest, or a non-http dest are left alone', () => {
  assert.equal(isOutboundDealLink('https://www.bfmr.com/deals?page=2', bfmr), false);
  assert.equal(isOutboundDealLink('https://www.bfmr.com/out?url=' + encodeURIComponent('https://www.bfmr.com/deals/1'), bfmr), false);
  assert.equal(isOutboundDealLink('https://www.bfmr.com/out?url=' + encodeURIComponent('https://discord.gg/x'), bfmr), false);
  assert.equal(isOutboundDealLink('https://www.bfmr.com/out?url=javascript:alert(1)', bfmr), false);
});

test('siteForHost', () => {
  assert.equal(siteForHost('www.bigskybuyers.com')?.key, 'bigsky');
  assert.equal(siteForHost('thecashoutkings.com')?.key, 'cok');
  assert.equal(siteForHost('evilbfmr.com'), null);
});

test('tracking links are not deal links', () => {
  for (const h of ['https://track.aftership.com/x', 'https://brand.aftership.com/ups/1Z', 'https://www.ups.com/track?tracknum=1', 'https://tools.usps.com/go/x',
    'https://www.fedex.com/x', 'https://www.dhl.com/x', 'https://www.ontrac.com/x', 'https://t.17track.net/x', 'https://parcelsapp.com/x', 'https://x.narvar.com/x', 'https://route.com/x']) {
    assert.equal(isTrackingLink(h), true, h);
    assert.equal(isOutboundDealLink(h, bfmr), false, h);
  }
  assert.equal(isTrackingLink('https://www.bestbuy.com/x'), false);
  assert.equal(isTrackingLink('https://notups.com/x'), false);
  // wrapped in a same-site redirect it is still not a deal
  assert.equal(isOutboundDealLink('https://www.bfmr.com/out?url=' + encodeURIComponent('https://track.aftership.com/x'), bfmr), false);
});

test('AfterShip links with a readable number go to the carrier page, others are left alone', () => {
  assert.equal(trackingRewrite('https://track.aftership.com/ups/1Z999AA10123456784'), 'https://www.ups.com/track?tracknum=1Z999AA10123456784');
  assert.equal(trackingRewrite('https://brand.aftership.com/1Z999AA10123456784?x=1'), 'https://www.ups.com/track?tracknum=1Z999AA10123456784');
  assert.equal(trackingRewrite('https://track.aftership.com/trackings?courier=usps&tracking-numbers=9400111899223197428490'),
    'https://tools.usps.com/go/TrackConfirmAction?tLabels=9400111899223197428490');
  assert.equal(trackingRewrite('https://track.aftership.com/fedex/961234567890123456789'), 'https://www.fedex.com/fedextrack/?trknbr=961234567890123456789');
  assert.equal(trackingRewrite('https://track.aftership.com/TBA123456789012'), 'https://track.amazon.com/tracking/TBA123456789012');
  assert.equal(trackingRewrite('https://track.aftership.com/dhl/abc'), null);
  assert.equal(trackingRewrite('https://track.aftership.com/'), null);
  assert.equal(trackingRewrite('https://www.ups.com/track?tracknum=1Z999AA10123456784'), null);
  assert.equal(trackingRewrite('https://www.bestbuy.com/1Z999AA10123456784'), null);
});

test('dealDestination scrubs locally and flags shorteners for the tracker', () => {
  assert.deepEqual(dealDestination('https://shop.example.com/p?utm_source=q&id=1'), { url: 'https://shop.example.com/p?id=1', resolve: false });
  assert.deepEqual(dealDestination('https://ftc.cash/abc123'), { url: 'https://ftc.cash/abc123', resolve: true });
  // a shortener that already carries its destination is unwrapped without the network
  assert.equal(dealDestination('https://ftc.cash/go?url=' + encodeURIComponent('https://www.bestbuy.com/site/x/1.p?ranMID=1')).resolve, false);
});

test('sites default off', () => {
  assert.equal(isGroupEnabled(undefined, 'cok'), false);
  assert.equal(isGroupEnabled({ bfmr: true }, 'bfmr'), true);
});
