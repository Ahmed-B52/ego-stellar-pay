import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { createInvoice, paymentUri, refreshStatus } from './invoice.js';
import { findInvoicePayment } from './stellar.js';
import { Store } from './store.js';

const publicDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const store = new Store();
const PORT = Number(process.env.PORT || 3000);

function json(res, code, body) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return JSON.parse(Buffer.concat(chunks).toString() || '{}');
}

function present(invoice, req) {
  const inv = refreshStatus(invoice);
  if (inv.status !== invoice.status) store.update(inv);
  const base = `http://${req.headers.host}`;
  return { ...inv, payUrl: `${base}/pay/${inv.id}`, stellarUri: paymentUri(inv) };
}

export const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (req.method === 'POST' && url.pathname === '/api/invoices') {
      const invoice = createInvoice(await readBody(req));
      store.add(invoice);
      return json(res, 201, present(invoice, req));
    }
    if (req.method === 'GET' && url.pathname === '/api/invoices') {
      return json(res, 200, store.list().map((i) => present(i, req)));
    }
    const m = url.pathname.match(/^\/api\/invoices\/([a-f0-9]+)(\/verify|\/qr\.svg)?$/);
    if (m) {
      const invoice = store.get(m[1]);
      if (!invoice) return json(res, 404, { error: 'invoice not found' });
      if (m[2] === '/qr.svg' && req.method === 'GET') {
        const svg = await QRCode.toString(paymentUri(invoice), { type: 'svg', margin: 1 });
        res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
        return res.end(svg);
      }
      if (m[2] === '/verify' && req.method === 'POST') {
        if (invoice.status === 'paid') return json(res, 200, present(invoice, req));
        const found = await findInvoicePayment(invoice);
        if (found) {
          Object.assign(invoice, { status: 'paid', paidTxHash: found.txHash, paidAt: found.paidAt, payer: found.payer });
          store.update(invoice);
        }
        return json(res, 200, present(invoice, req));
      }
      if (req.method === 'GET' && !m[2]) return json(res, 200, present(invoice, req));
    }
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname.startsWith('/pay/'))) {
      const file = url.pathname === '/' ? 'index.html' : 'pay.html';
      const html = await readFile(join(publicDir, file), 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(html);
    }
    return json(res, 404, { error: 'not found' });
  } catch (err) {
    return json(res, 400, { error: err.message });
  }
});

if (import.meta.url === `file://${process.argv[1]}`) {
  server.listen(PORT, () => console.log(`EGO Stellar Pay → http://localhost:${PORT}`));
}
