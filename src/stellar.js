import { matchPayment } from './invoice.js';

export const HORIZON_URL = process.env.HORIZON_URL || 'https://horizon-testnet.stellar.org';

async function getJson(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Horizon ${res.status} for ${url}`);
  return res.json();
}

/**
 * Look for a payment to the invoice destination that matches amount + memo.
 * Returns { txHash, payer, paidAt } or null. Read-only: never holds keys.
 */
export async function findInvoicePayment(invoice, horizonUrl = HORIZON_URL) {
  const page = await getJson(
    `${horizonUrl}/accounts/${invoice.destination}/payments?order=desc&limit=50`
  );
  const records = page?._embedded?.records ?? [];
  for (const payment of records) {
    if (payment.type !== 'payment' || payment.asset_type !== 'native') continue;
    if (payment.to !== invoice.destination) continue;
    if (Number(payment.amount) !== Number(invoice.amount)) continue;
    const tx = await getJson(`${horizonUrl}/transactions/${payment.transaction_hash}`);
    if (!tx || tx.memo_type !== 'text') continue;
    if (matchPayment(invoice, payment, tx.memo)) {
      return { txHash: payment.transaction_hash, payer: payment.from, paidAt: payment.created_at };
    }
  }
  return null;
}

export async function accountExists(publicKey, horizonUrl = HORIZON_URL) {
  return (await getJson(`${horizonUrl}/accounts/${publicKey}`)) !== null;
}
