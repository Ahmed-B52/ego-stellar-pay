import { randomBytes } from 'node:crypto';
import { StrKey } from '@stellar/stellar-sdk';

export const TESTNET_PASSPHRASE = 'Test SDF Network ; September 2015';

export function makeMemo() {
  // Stellar text memos are capped at 28 bytes; "EGO-" + 10 hex chars = 14.
  return 'EGO-' + randomBytes(5).toString('hex').toUpperCase();
}

export function validateInvoiceInput({ amount, destination, description = '', expiresInMinutes = 60 }) {
  if (!destination || !StrKey.isValidEd25519PublicKey(destination)) {
    throw new Error('destination must be a valid Stellar public key (G...)');
  }
  const amt = Number(amount);
  if (!Number.isFinite(amt) || amt <= 0) throw new Error('amount must be a positive number of XLM');
  // XLM has 7 decimal places (stroops).
  if (Math.round(amt * 1e7) / 1e7 !== amt) throw new Error('amount supports at most 7 decimal places');
  if (amt > 1_000_000) throw new Error('amount exceeds demo limit of 1,000,000 XLM');
  const ttl = Number(expiresInMinutes);
  if (!Number.isFinite(ttl) || ttl < 1 || ttl > 60 * 24 * 30) {
    throw new Error('expiresInMinutes must be between 1 and 43200');
  }
  return {
    amount: amt.toFixed(7).replace(/\.?0+$/, '') || '0',
    destination,
    description: String(description).slice(0, 140),
    expiresInMinutes: ttl,
  };
}

export function createInvoice(input, now = new Date()) {
  const v = validateInvoiceInput(input);
  return {
    id: randomBytes(8).toString('hex'),
    ...v,
    asset: 'XLM',
    memo: makeMemo(),
    status: 'pending',
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + v.expiresInMinutes * 60_000).toISOString(),
    paidTxHash: null,
    paidAt: null,
    payer: null,
  };
}

export function paymentUri(invoice) {
  const q = new URLSearchParams({
    destination: invoice.destination,
    amount: invoice.amount,
    memo: invoice.memo,
    memo_type: 'MEMO_TEXT',
    network_passphrase: TESTNET_PASSPHRASE,
    msg: `EGO Stellar Pay invoice ${invoice.id}`,
  });
  return `web+stellar:pay?${q.toString()}`;
}

/**
 * Pure matching logic, unit-tested.
 * payment: Horizon payment record; txMemo: memo text of its transaction.
 */
export function matchPayment(invoice, payment, txMemo) {
  if (!payment || payment.type !== 'payment') return false;
  if (payment.asset_type !== 'native') return false;
  if (payment.to !== invoice.destination) return false;
  if (Number(payment.amount) !== Number(invoice.amount)) return false;
  if (txMemo !== invoice.memo) return false;
  // Payment must not predate the invoice (small clock-skew allowance).
  const paidAt = new Date(payment.created_at).getTime();
  const createdAt = new Date(invoice.createdAt).getTime() - 60_000;
  if (Number.isFinite(paidAt) && paidAt < createdAt) return false;
  return true;
}

export function refreshStatus(invoice, now = new Date()) {
  if (invoice.status === 'pending' && now.getTime() > new Date(invoice.expiresAt).getTime()) {
    return { ...invoice, status: 'expired' };
  }
  return invoice;
}
