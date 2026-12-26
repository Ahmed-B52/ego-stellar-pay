import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Keypair } from '@stellar/stellar-sdk';
import { createInvoice, matchPayment, paymentUri, refreshStatus, validateInvoiceInput } from '../src/invoice.js';

const dest = Keypair.random().publicKey();

test('creates invoice with unique short memo', () => {
  const a = createInvoice({ amount: '10.5', destination: dest });
  const b = createInvoice({ amount: '10.5', destination: dest });
  assert.match(a.memo, /^EGO-[0-9A-F]{10}$/);
  assert.ok(Buffer.byteLength(a.memo) <= 28);
  assert.notEqual(a.memo, b.memo);
  assert.equal(a.status, 'pending');
});

test('rejects bad destination and amounts', () => {
  assert.throws(() => validateInvoiceInput({ amount: 1, destination: 'nope' }));
  assert.throws(() => validateInvoiceInput({ amount: 0, destination: dest }));
  assert.throws(() => validateInvoiceInput({ amount: '1.12345678', destination: dest }));
});

test('SEP-0007 URI carries destination, amount and memo', () => {
  const inv = createInvoice({ amount: '3', destination: dest });
  const uri = paymentUri(inv);
  assert.ok(uri.startsWith('web+stellar:pay?'));
  assert.ok(uri.includes(encodeURIComponent(dest)));
  assert.ok(uri.includes(inv.memo));
});

test('matchPayment requires exact amount, destination, asset and memo', () => {
  const inv = createInvoice({ amount: '7.25', destination: dest });
  const payment = {
    type: 'payment', asset_type: 'native', to: dest, from: Keypair.random().publicKey(),
    amount: '7.2500000', created_at: new Date().toISOString(),
  };
  assert.equal(matchPayment(inv, payment, inv.memo), true);
  assert.equal(matchPayment(inv, payment, 'EGO-WRONG'), false);
  assert.equal(matchPayment(inv, { ...payment, amount: '7.26' }, inv.memo), false);
  assert.equal(matchPayment(inv, { ...payment, asset_type: 'credit_alphanum4' }, inv.memo), false);
  assert.equal(matchPayment(inv, { ...payment, to: Keypair.random().publicKey() }, inv.memo), false);
});

test('pending invoice expires', () => {
  const inv = createInvoice({ amount: '1', destination: dest, expiresInMinutes: 1 });
  assert.equal(refreshStatus(inv, new Date(Date.now() + 2 * 60_000)).status, 'expired');
  assert.equal(refreshStatus({ ...inv, status: 'paid' }, new Date(Date.now() + 9e9)).status, 'paid');
});
