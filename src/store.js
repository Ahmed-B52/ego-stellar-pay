import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'invoices.json');

export class Store {
  constructor(path = process.env.DATA_FILE || defaultPath) {
    this.path = path;
    this.invoices = new Map();
    if (existsSync(path)) {
      for (const inv of JSON.parse(readFileSync(path, 'utf8'))) this.invoices.set(inv.id, inv);
    }
  }
  save() {
    mkdirSync(dirname(this.path), { recursive: true });
    writeFileSync(this.path, JSON.stringify([...this.invoices.values()], null, 2));
  }
  add(invoice) { this.invoices.set(invoice.id, invoice); this.save(); return invoice; }
  get(id) { return this.invoices.get(id) ?? null; }
  update(invoice) { this.invoices.set(invoice.id, invoice); this.save(); return invoice; }
  list() { return [...this.invoices.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)); }
}
