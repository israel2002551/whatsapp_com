import assert from 'node:assert/strict';
import test from 'node:test';
import { adminAlertJids, buildAdminSaleAlert, buildCheckReply, cleanPhone } from '../sale-alert.js';

const sale = {
  order_id: '6275744a-1111-2222-3333-444455556666',
  product_name: 'Tiny Stud Earrings',
  paid_price: 20600,
  group_name: 'NUIS MARKETPLACE',
  group_jid: '2347060962569-1523646757@g.us',
  source_price: 500,
  delivery_name: 'BUYSELL. STORE',
  delivery_phone: '+2349061484256',
  delivery_address: 'VERIFIED HUB: UNIBEN Ugbowo Gate',
};

test('with the seller\'s number, the alert links to a chat with them', () => {
  const text = buildAdminSaleAlert({ ...sale, seller_phone: '2348031234567' });
  assert.match(text, /Original Seller Phone:\* \+2348031234567/);
  assert.match(text, /https:\/\/wa\.me\/2348031234567/);
  assert.match(text, /Tap the seller link above/);
});

test('a local number is turned into an international one', () => {
  assert.equal(cleanPhone('0803 123 4567'), '2348031234567');
  assert.match(buildAdminSaleAlert({ ...sale, seller_phone: '08031234567' }), /wa\.me\/2348031234567/);
});

test('without a number, there is no broken link, just how to reach the seller', () => {
  const text = buildAdminSaleAlert({ ...sale, seller_phone: '' });
  assert.doesNotMatch(text, /wa\.me/);
  assert.match(text, /WhatsApp hides this seller's number/);
  assert.match(text, /Message the seller in the group above/);
  assert.match(text, /NUIS MARKETPLACE/);
});

test('something too short or long to be a number gets no link', () => {
  assert.equal(cleanPhone('12345'), '');
  assert.equal(cleanPhone('1234567890123456'), '');
  assert.doesNotMatch(buildAdminSaleAlert({ ...sale, seller_phone: '12345' }), /wa\.me/);
});

test('the rest of the alert is unchanged', () => {
  const text = buildAdminSaleAlert({ ...sale, seller_phone: '' });
  for (const part of ['Tiny Stud Earrings', '₦20,600', '#6275744a', '₦500', 'BUYSELL. STORE', '+2349061484256', 'UNIBEN Ugbowo Gate']) {
    assert.ok(text.includes(part), part);
  }
});

test('CHECK with nothing new says so, how many were already reported, and where alerts go', () => {
  const text = buildCheckReply({ status: 'ok', sent: [], alreadySent: 2 }, {
    adminPhoneNumber: '2348031111881',
    lastAlert: { orderId: '66f8ddd3-d85d-4e18-9532-8dc4dd64d92b', productName: 'for this combo', at: '2026-12-07T20:14:53Z' },
  });
  assert.match(text, /^🔍 \*Sales check:\* no new WhatsApp sales right now\./);
  assert.match(text, /2 recent sales were already reported\./);
  assert.match(text, /Last alert: order #66f8ddd3 \(for this combo\) at 7 Dec, (21:14|9:14\s?pm)\./i);
  assert.match(text, /Sale alerts go to \+2348031111881\./);
});

test('CHECK that sent alerts counts them', () => {
  const text = buildCheckReply({ status: 'ok', sent: [{}], alreadySent: 0 }, { adminPhoneNumber: '2348031111881' });
  assert.match(text, /found 1 new WhatsApp sale and sent the alert to \+2348031111881\./);
  assert.doesNotMatch(text, /already reported|Last alert/);
});

test('CHECK explains a failed scan and a bot still connecting', () => {
  assert.match(buildCheckReply({ status: 'error', error: 'Unauthorized.' }, { adminPhoneNumber: '234', intervalMinutes: 2 }), /^🔍 \*Sales check failed:\* Unauthorized\.\nBot 1 tries again by itself every 2 minutes\./);
  assert.match(buildCheckReply({ status: 'offline' }, { adminPhoneNumber: '234' }), /^🔍 .*still connecting/);
});

test('every CHECK reply starts with 🔍, which Bot 1 ignores when it reads its own messages', () => {
  for (const outcome of [{ status: 'ok', sent: [], alreadySent: 0 }, { status: 'ok', sent: [{}] }, { status: 'error' }, { status: 'offline' }]) {
    assert.ok(buildCheckReply(outcome, { adminPhoneNumber: '234' }).startsWith('🔍'));
  }
});

test('alerts go to the private ID WhatsApp gives for the admin number, then the number', () => {
  assert.deepEqual(adminAlertJids('2349061484256', { jid: '2349061484256@s.whatsapp.net', exists: true, lid: '12345678901881@lid' }),
    ['12345678901881@lid', '2349061484256@s.whatsapp.net']);
  assert.deepEqual(adminAlertJids('+234 906 148 4256', { lid: '12345678901881' }), ['12345678901881@lid', '2349061484256@s.whatsapp.net']);
  assert.deepEqual(adminAlertJids('2349061484256', null), ['2349061484256@s.whatsapp.net']);
  assert.deepEqual(adminAlertJids('2349061484256', { exists: true }), ['2349061484256@s.whatsapp.net']);
});
