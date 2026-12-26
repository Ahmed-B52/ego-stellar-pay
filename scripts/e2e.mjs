/**
 * Full-flow check against a running server (npm start in another terminal,
 * or set BASE_URL). Creates an invoice, pays it on testnet from a throwaway
 * Friendbot-funded account, then asks the server to verify.
 */
import { Keypair, Horizon, TransactionBuilder, Networks, Operation, Asset, Memo } from '@stellar/stellar-sdk';

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const horizon = new Horizon.Server('https://horizon-testnet.stellar.org');
const merchant = Keypair.random();
const payer = Keypair.random();
for (const kp of [merchant, payer]) {
  const r = await fetch(`https://friendbot.stellar.org?addr=${kp.publicKey()}`);
  if (!r.ok) throw new Error('Friendbot failed: ' + r.status);
}
const created = await (await fetch(`${BASE}/api/invoices`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ amount: '1.25', destination: merchant.publicKey(), description: 'E2E check' }),
})).json();
console.log('Invoice:', created.payUrl, 'memo', created.memo);

const account = await horizon.loadAccount(payer.publicKey());
const tx = new TransactionBuilder(account, { fee: '100', networkPassphrase: Networks.TESTNET })
  .addOperation(Operation.payment({ destination: merchant.publicKey(), asset: Asset.native(), amount: created.amount }))
  .addMemo(Memo.text(created.memo)).setTimeout(120).build();
tx.sign(payer);
const { hash } = await horizon.submitTransaction(tx);
console.log('Paid tx:', hash);

for (let i = 0; i < 10; i++) {
  const v = await (await fetch(`${BASE}/api/invoices/${created.id}/verify`, { method: 'POST' })).json();
  if (v.status === 'paid') { console.log('Server verified: PAID', v.paidTxHash); process.exit(0); }
  await new Promise((r) => setTimeout(r, 2000));
}
throw new Error('Server did not mark invoice paid');
