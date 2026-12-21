import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { calculateClientHealthScore } from '../src/clients/clientHealthScore.js';

const page = fs.readFileSync(new URL('../src/clients/ClientProfilePage.jsx', import.meta.url), 'utf8');
const form = fs.readFileSync(new URL('../src/clients/ClientHealthProfileSection.jsx', import.meta.url), 'utf8');

test('Compta utilise la fiche de situation et de fiabilité partagée avec Process', () => {
  assert.ok(page.includes('ClientHealthProfileSection'));
  for (const field of ['urssaf_payment','retraite_payment','mutuelle_payment','vat_payment','is_payment','cfe_payment','fees_payment','admin_support']) assert.ok(form.includes(field), field);
  assert.ok(form.includes('Appréciation humaine du CDM'));
});

test('Compta calcule la même note pondérée et traite le non concerné comme neutre', () => {
  const score = calculateClientHealthScore({ compliance:{urssaf_payment:'non_concerne'}, director:{involvement:'tres_implique'}, cdm:{score:'5'} });
  assert.equal(score.score, 5);
  assert.equal(score.completion, 22);
});
