import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isAllowedMgcpLink, pendingMgcpLinks, parseUberCard } from '../src/lib/mgcpCommand.ts';

test('link allow-list: https, exact Uber host and path, a query, no credentials', () => {
  assert.equal(isAllowedMgcpLink('https://www.uber.com/gifts/redeem?code=abc'), true);
  assert.equal(isAllowedMgcpLink('https://uber.com/gifts/redeem?code=abc'), true);
  assert.equal(isAllowedMgcpLink('http://www.uber.com/gifts/redeem?code=abc'), false);
  assert.equal(isAllowedMgcpLink('https://www.uber.com.example.com/gifts/redeem?code=abc'), false);
  assert.equal(isAllowedMgcpLink('https://www.uber.com/other?code=abc'), false);
  assert.equal(isAllowedMgcpLink('https://www.uber.com/gifts/redeem'), false);
  assert.equal(isAllowedMgcpLink('https://u:p@www.uber.com/gifts/redeem?code=abc'), false);
  assert.equal(isAllowedMgcpLink(null), false);
});

test('only pending links are taken from the list reply', () => {
  const body = { links: [{ id: 1, status: 'pending', link: 'L1' }, { id: 2, status: 'failed', link: 'L2' }, { id: 'x', status: 'pending', link: 'L3' }] };
  assert.deepEqual(pendingMgcpLinks(body), [{ id: 1, link: 'L1' }]);
  assert.deepEqual(pendingMgcpLinks(null), []);
});

test('card page: merchant from the title, value, number, PIN without its label', () => {
  assert.deepEqual(parseUberCard({ number: '0000 1111 2222', pin: 'PIN 1234', value: '$500.00', title: 'Example Store eGift Card' }),
    { merchant: 'Example Store', value: 500, cardNumber: '000011112222', pin: '1234' });
  assert.deepEqual(parseUberCard({ number: '1', pin: '', value: '$25', title: 'One4all Example Store eGift Card' }),
    { merchant: 'Example Store', value: 25, cardNumber: '1', pin: null });
  assert.equal(parseUberCard({ number: '1', pin: '', value: '', title: 'Example eGift Card' }), null);
  assert.equal(parseUberCard({ number: '1', pin: '', value: '$5', title: 'Uber' }), null);
  assert.equal(parseUberCard({ number: '', pin: '', value: '$5', title: 'Example eGift Card' }), null);
});
