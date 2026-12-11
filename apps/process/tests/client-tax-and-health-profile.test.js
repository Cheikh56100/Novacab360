import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const page = fs.readFileSync(new URL('../src/clients/ClientProfilePage.jsx', import.meta.url), 'utf8');
const dashboard = fs.readFileSync(new URL('../src/strategic/PilotagePerformancePage.jsx', import.meta.url), 'utf8');
const healthForm = fs.readFileSync(new URL('../src/clients/ClientHealthProfileSection.jsx', import.meta.url), 'utf8');
const healthScore = fs.readFileSync(new URL('../../../packages/clients/src/clientHealthScore.js', import.meta.url), 'utf8');
test('fiche client partagée expose les paramètres TVA et de clôture', () => {
  for (const field of ['vat_regime','vat_periodicity','vat_due_day','accounting_regime','fiscal_year_start','fiscal_year_end']) assert.ok(page.includes(field), field);
  for (const field of ['tvaRegime','tvaPeriodicite','tvaExig','regimeBilan','dateOuvertureExercice','dateClotureExercice']) assert.ok(page.includes(field), field);
});
test('la fiche client et Pilotage présentent une synthèse qualitative du dirigeant', () => {
  for (const field of ['involvement','organization','relationship','fees_payment','urssaf_payment','retraite_payment','vat_payment','is_payment','cfe_payment','admin_support','cdm']) assert.ok(healthForm.includes(field) || healthScore.includes(field), field);
  assert.ok(dashboard.includes('Synthèse de la situation des clients'));
  assert.ok(dashboard.includes('Indice / 5'));
  assert.ok(healthScore.includes('0.85 + cdm * 0.15'));
  assert.ok(healthScore.includes('weight: 9'));
  assert.ok(!dashboard.includes("['payments','Paiement']"));
});
