# AGENTS.md

## Run
- Install: `npm install` (Node ≥ 20)
- Start: `npm start` → http://localhost:3000
- Test: `npm test`
- Testnet proof: `npm run proof` (needs internet: Friendbot + Horizon testnet)
- E2E against running server: `node scripts/e2e.mjs` (`BASE_URL` env, default http://localhost:3000)

## Env (all optional, no secrets)
- `PORT` (default 3000)
- `HORIZON_URL` (default https://horizon-testnet.stellar.org)
- `DATA_FILE` (default data/invoices.json)

## Rules
- Never commit secret keys (S...), `.env`, or `data/`. Proof/e2e scripts use
  throwaway keypairs kept in memory only.
- The app is non-custodial and read-only on-chain: it must never sign or
  submit transactions outside `scripts/`.
- Payment matching lives in `src/invoice.js` (`matchPayment`) and is unit-tested;
  keep it pure.
