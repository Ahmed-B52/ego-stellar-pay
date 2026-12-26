# ⭐ EGO Stellar Pay

**Non-custodial payment links for merchants on Stellar — Arabic/English, QR-first, verified on-chain.**

Built for **Stellar Hacks: Full Orbit** (Dec 2026) by EGO IQ.

## The problem

Small merchants in Arabic-speaking markets who want to accept crypto face a bad
choice: custodial gateways that hold their money and keys, or raw wallet
addresses with no invoice, no amount lock, and no way to tell which payment
belongs to which order. A customer sends XLM to an address; the merchant
squints at an explorer and guesses.

## Who it's for

- Small online sellers and freelancers who want a shareable payment link.
- Arabic-first merchants: the whole UI toggles between English and Arabic (RTL).
- Anyone who refuses to hand their keys to a payment processor.

## How it works

1. Merchant enters an amount (XLM), their own Stellar address, and a description.
2. The app creates an invoice with a **unique text memo** (`EGO-XXXXXXXXXX`)
   and a shareable link: `/pay/<id>`.
3. The checkout page shows a **QR code** (SEP-0007 `web+stellar:pay` URI),
   the destination, the amount, and the required memo — in English or Arabic.
4. The customer pays from any Stellar wallet. Funds go **directly** to the
   merchant; the app never holds keys or money.
5. The app verifies payment through the **Horizon testnet API**, matching
   destination + exact amount + memo, then marks the invoice `paid` with the
   transaction hash. Invoices also expire (`pending → paid | expired`), and
   the full status history is kept in a local JSON store.

## Run it (one command after install)

```bash
npm install
npm start          # → http://localhost:3000
```

Requires Node.js ≥ 20. No API keys, no secrets, no database server.

```bash
npm test           # unit tests (invoice, memo, payment matching, expiry)
npm run proof      # real testnet payment + verification, writes docs/TESTNET_PROOF.md
node scripts/e2e.mjs   # full flow against a running server (BASE_URL env)
```

Optional env vars (see `.env.example`): `PORT`, `HORIZON_URL`, `DATA_FILE`.

## Testnet proof (real transaction)

A real payment was sent and verified on Stellar testnet during development:

- **Tx:** [`474f7a84…bb23f5`](https://stellar.expert/explorer/testnet/tx/474f7a84dbd56e35a27253da731ffa735d31a103ea1d1be2eb0c25a6edbb23f5)
- 2.5 XLM, memo `EGO-33A9BC6F0B`, matched by the app's own Horizon verifier.
- Full details: [docs/TESTNET_PROOF.md](docs/TESTNET_PROOF.md).
  Reproduce anytime with `npm run proof` (throwaway Friendbot accounts;
  secret keys stay in memory and are discarded).

## Architecture

```
public/index.html   Merchant dashboard (EN/AR toggle, RTL)
public/pay.html     Customer checkout (QR, SEP-0007 URI, auto-verify polling)
src/server.js       Zero-framework Node HTTP server + JSON API
src/invoice.js      Invoice creation, validation, memo, payment matching (pure, tested)
src/stellar.js      Horizon testnet reads: find payment by destination/amount/memo
src/store.js        JSON file persistence (data/invoices.json, gitignored)
scripts/            testnet-proof.mjs, e2e.mjs
test/               node:test unit tests
```

API: `POST /api/invoices`, `GET /api/invoices`, `GET /api/invoices/:id`,
`POST /api/invoices/:id/verify`, `GET /api/invoices/:id/qr.svg`.

Dependencies: `@stellar/stellar-sdk` (address validation + proof scripts),
`qrcode` (QR SVG). The server itself uses only Node built-ins.

## Honest limitations

- **Testnet only.** Mainnet would need the same code pointed at mainnet
  Horizon plus production hardening; not claimed here.
- **XLM only** (native asset). No USDC/other assets, no path payments yet.
- Verification scans the destination's 50 most recent payments per check;
  a busy merchant account would want streaming/paging via Horizon cursors.
- Exact-amount matching: over/under-payment is not auto-accepted (by design
  for invoice integrity), and refunds are out of scope.
- Storage is a single JSON file — fine for a demo/small shop, not multi-tenant.
- No merchant accounts/auth; anyone with the dashboard URL can create invoices
  (they can only direct funds to an address they type — still, add auth
  before public hosting).
- Built during the hackathon window; pre-existing libraries are the two npm
  dependencies above.

## Roadmap

USDC invoices with asset picker · Horizon payment streaming · webhook on paid ·
mainnet mode with explicit network switch · merchant auth · Soroban escrow option.

## License

MIT — see [LICENSE](LICENSE).
