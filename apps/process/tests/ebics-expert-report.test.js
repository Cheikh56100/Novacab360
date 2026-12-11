import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const procedures = readFileSync(new URL('../src/procedures/ProceduresPage.jsx', import.meta.url), 'utf8');
const reports = readFileSync(new URL('../src/procedures/ReportsPage.jsx', import.meta.url), 'utf8');
const reportStyles = readFileSync(new URL('../src/procedures/reports.css', import.meta.url), 'utf8');
const deleteMigration = readFileSync(new URL('../supabase/migrations/20261219_pilotage_procedure_delete.sql', import.meta.url), 'utf8');

test('une banque EBICS peut être supprimée individuellement avec confirmation et contrôle portefeuille', () => {
  assert.match(procedures, /Supprimer définitivement cette procédure/);
  assert.match(procedures, /deleteProcedure\(current\)/);
  assert.match(procedures, /\.delete\(\)\.eq\('id',p\.id\)\.eq\('portefeuille_id',portfolio\)/);
  assert.match(procedures, /Aucune ligne supprimée/);
});

test('les rapports détaillent les volumes EBICS actifs, inactifs et par collaborateur', () => {
  assert.match(reports, /Banques suivies/);
  assert.match(reports, /Non actives \/ retirées/);
  assert.match(reports, /Charge et résultats par collaborateur/);
  assert.match(reports, /Installées/);
  assert.match(reports, /En cours/);
  assert.match(reports, /Bloquées/);
});

test('les tableaux et indicateurs des rapports disposent de règles d’impression A4 lisibles', () => {
  assert.match(reportStyles, /@media print/);
  assert.match(reportStyles, /overflow-wrap:anywhere/);
  assert.match(reportStyles, /break-inside:avoid-page/);
  assert.match(reportStyles, /body:has\(\.reports-page\)/);
  assert.match(reportStyles, /visibility:visible!important/);
});

test('la suppression est autorisée uniquement dans le portefeuille de l’utilisateur connecté', () => {
  assert.match(deleteMigration, /for delete to authenticated/i);
  assert.match(deleteMigration, /public\.pilotage_procedures\.portefeuille_id/i);
  assert.match(deleteMigration, /tm\.auth_user_id = auth\.uid\(\)/i);
  assert.match(deleteMigration, /tm\.role = 'super_admin' or tm\.portefeuille_id = public\.pilotage_procedures\.portefeuille_id/i);
  assert.match(deleteMigration, /grant delete on public\.pilotage_procedures to authenticated/i);
});
