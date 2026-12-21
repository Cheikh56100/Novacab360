import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = p => readFileSync(resolve(here, '../src/billing', p), 'utf8');

test('la facture reprend les blocs du modèle de référence : émetteur, client, pièce et date', () => {
  const jsx = src('BillingPage.jsx');
  for (const token of ['invoice-brand-row', 'invoice-issuer', 'invoice-recipient', 'invoice-meta-left', 'invoice-title']) {
    assert.ok(jsx.includes(token), `bloc absent : ${token}`);
  }
  assert.match(jsx, /Date : \{dateFr\(issueDate\)\}/);
  assert.match(jsx, /Pièce : \{number\|\|'Brouillon'\}/);
});

test('les lignes de facture affichent désignation, période, quantité, prix, total et TVA', () => {
  const jsx = src('BillingPage.jsx');
  for (const label of ['Désignation', 'Période', 'Qté', 'PU HT', 'Total HT', 'TVA']) assert.match(jsx, new RegExp(`<th[^>]*>${label}</th>`), label);
  assert.match(jsx, /period_label/);
  assert.match(jsx, /category/);
});

test('le modèle présente le récapitulatif TVA, les conditions de règlement et les totaux', () => {
  const jsx = src('BillingPage.jsx');
  for (const token of ['invoice-vat-table', 'Base HT', 'Taux TVA', 'Montant TVA', 'invoice-payment-table', 'Date d’échéance', 'Net à payer']) {
    assert.ok(jsx.includes(token), `élément absent : ${token}`);
  }
});

test('le pied de facture reprend les informations client, mentions légales et identité émetteur', () => {
  const jsx = src('BillingPage.jsx');
  for (const token of ['Informations client :', 'SIREN :', 'invoice-legal-mentions', 'invoice-footer', 'identity.siret', 'identity.vat_number']) {
    assert.ok(jsx.includes(token), `élément absent : ${token}`);
  }
});
