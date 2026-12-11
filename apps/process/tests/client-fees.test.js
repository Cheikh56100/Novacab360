import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const profile=fs.readFileSync('src/clients/ClientProfilePage.jsx','utf8');
const cockpit=fs.readFileSync('src/FinanceCockpit.jsx','utf8');
const migration=fs.readFileSync('supabase/migrations/20261230_pilotage_client_fees.sql','utf8');

test('la rubrique Finances de la fiche client affiche uniquement le budget rattaché',()=>{
  const financeRender = profile.match(/\{tab==='finance'&&[^\n]*/)?.[0] || '';
  assert.match(financeRender,/<ClientBudgetSection rows=\{clientBudgets\} onUpdate=/);
  assert.doesNotMatch(financeRender,/HonorairesSection|FeeHistorySection/);
  assert.match(profile,/Honoraires comptables annuels HT/); // données historiques conservées dans le code, sans affichage dans Finances
});

test('le cockpit consolide les honoraires des fiches clients',()=>{
  assert.match(cockpit,/Honoraires comptables/);
  assert.match(cockpit,/compta_ht_annuel/);
  assert.match(cockpit,/paie_ht_mensuel/);
  assert.match(cockpit,/Portefeuille clients et honoraires/);
  assert.match(cockpit,/Principaux clients par honoraires/);
  assert.match(cockpit,/Évolution historique des honoraires/);
  assert.match(cockpit,/Revenu récurrent mensualisé HT/);
});

test('la migration ajoute sans perte les colonnes honoraires et connaissance client',()=>{
  assert.match(migration,/add column if not exists client_knowledge jsonb/i);
  assert.match(migration,/add column if not exists honoraires jsonb/i);
  assert.match(migration,/notify pgrst, 'reload schema'/i);
});
