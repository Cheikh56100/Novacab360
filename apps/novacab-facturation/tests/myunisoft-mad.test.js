import test from 'node:test';
import assert from 'node:assert/strict';
import { getMadEntries, normalizeMadEntry } from '../src/billing/myUnisoftMad.js';

const entry = {
  producerId: 'entry-9001', date: '2026-02-14', dueDate: '2026-03-16',
  journal: { producerId: 'j1', customerReferenceCode: 'AC', name: 'ACHATS', type: 'Achat' },
  currency: { code: 'EUR' },
  attachments: { 'facture-42.pdf': { type: 'File', value: 'pieces/facture-42.pdf' } },
  movements: [
    { producerId: 'm1', description: 'Achat fournitures', invoiceNumber: 'FA-42', value: { debit: 100, credit: 0, amount: -100 }, account: { number: '606100', name: 'Fournitures' }, attachments: {} },
    { producerId: 'm2', description: 'TVA déductible', value: { debit: 20, credit: 0, amount: -20 }, account: { number: '445660', name: 'TVA déductible' }, attachments: {} },
    { producerId: 'm3', description: 'Fournisseur Exemple', value: { debit: 0, credit: 120, amount: 120 }, account: { number: '401000', name: 'Fournisseur Exemple' }, attachments: {} }
  ],
  additionalProducerProperties: { comment: 'Facture février' }
};

test('MAD full export exposes data.entries', () => {
  assert.deepEqual(getMadEntries({ metadata: {}, data: { entries: [entry] } }), [entry]);
});

test('MAD purchase entry preserves invoice, party, totals and attachment references', () => {
  const result = normalizeMadEntry(entry);
  assert.equal(result.source_entry_id, 'entry-9001');
  assert.equal(result.direction, 'purchase');
  assert.equal(result.source_invoice_number, 'FA-42');
  assert.equal(result.party_name, 'Fournisseur Exemple');
  assert.deepEqual(result.totals, { ht: 100, vat: 20, ttc: 120 });
  assert.equal(result.attachments[0].type, 'FILE');
  assert.equal(result.attachments[0].value, 'pieces/facture-42.pdf');
});

test('invalid MAD payload is rejected instead of silently importing an empty file', () => {
  assert.throws(() => getMadEntries({ data: { invoices: [] } }), /data.entries/);
});

test('MAD sales journal is classified as sale and ordinary journal is not guessed as an invoice', () => {
  const sale = normalizeMadEntry({ ...entry, journal: { customerReferenceCode: 'VT', name: 'VENTES', type: 'Vente' } });
  assert.equal(sale.direction, 'sale');
  const ordinary = normalizeMadEntry({ ...entry, journal: { customerReferenceCode: 'OD', name: 'OD', type: 'Opérations diverses' } });
  assert.equal(ordinary.direction, 'other');
});

test('MAD Base64 is extracted for storage without duplicating its payload in raw_entry', () => {
  const result = normalizeMadEntry({ ...entry, attachments: { 'scan.pdf': { type: 'Base64', value: 'QUJDREVGRw==' } } });
  assert.equal(result.attachments[0].value, 'QUJDREVGRw==');
  assert.equal(result.raw_entry.attachments['scan.pdf'].value, '');
});
