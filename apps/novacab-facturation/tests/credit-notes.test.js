import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCreditNoteLines, creditNoteNumber } from '../src/billing/creditNotes.js';

test('normalise les lignes d’avoir MyUnisoft négatives en montants positifs', () => {
  const [line] = normalizeCreditNoteLines([{
    designation: 'Prestation annulée', quantity: 1, unit_price_ht: -100,
    source_totals: { ht: -100, vat: -20, ttc: -120 },
  }]);
  assert.equal(line.unit_price_ht, '100');
  assert.deepEqual(line.source_totals, { ht: 100, vat: 20, ttc: 120 });
});

test('conserve les autres données de ligne et accepte les lignes sans totaux source', () => {
  const [line] = normalizeCreditNoteLines([{ designation: 'Acompte', quantity: 2, unit_price_ht: 50 }]);
  assert.equal(line.designation, 'Acompte');
  assert.equal(line.quantity, 2);
  assert.equal(line.unit_price_ht, '50');
  assert.equal('source_totals' in line, false);
});

test('numérote les avoirs avec leur propre préfixe et compteur', () => {
  assert.equal(creditNoteNumber('AV-', 2026, 12), 'AV-2026-0012');
});

test('déduit les avoirs liés du reste à encaisser sans modifier la facture d’origine', async () => {
  const { invoiceOutstandingAfterCredits } = await import('../src/billing/creditNotes.js');
  const invoice = { id: 'invoice-1', totals: { ttc: 120 }, paid_amount: 20 };
  const notes = [
    { totals: { ttc: 30 }, source_metadata: { source_invoice_id: 'invoice-1' } },
    { totals: { ttc: 15 }, source_metadata: { source_invoice_id: 'another-invoice' } },
  ];
  assert.equal(invoiceOutstandingAfterCredits(invoice, notes), 70);
  assert.equal(invoiceOutstandingAfterCredits(invoice, [{ totals: { ttc: 150 }, source_metadata: { source_invoice_id: 'invoice-1' } }]), 0);
  assert.equal(invoice.totals.ttc, 120);
});
