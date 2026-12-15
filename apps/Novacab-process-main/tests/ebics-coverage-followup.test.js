import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const page=readFileSync(new URL('../src/procedures/ProceduresPage.jsx',import.meta.url),'utf8');
const migration=readFileSync(new URL('../supabase/migrations/20261119_pilotage_ebics_coverage_reasons.sql',import.meta.url),'utf8');

test('EBICS : couverture calculée par dossier actif et non par nombre de banques',()=>{
  assert.match(page,/ebicsCoveredClientIds=new Set\(clients\.filter/);
  assert.match(page,/isNovacabEbicsActive/);
  assert.match(page,/EBICS actifs sans banque/);
  assert.match(page,/ebicsCoverageKpis=\{total:clients\.length/);
  assert.match(page,/ebicsCoverageKpis\.covered\}\/\{ebicsCoverageKpis\.total/);
  assert.match(page,/statutDossier.*actif/);
});

test('EBICS : les dossiers non couverts disposent d’un motif persistant',()=>{
  assert.match(page,/pilotage_ebics_coverage/);
  assert.match(page,/Motif d’absence/);
  assert.match(page,/saveEbicsAbsenceReason/);
  assert.match(page,/draft\.reason==='other'/);
  for(const reason of ['no_bank_account','client_documents','account_opening','bank_setup','bank_unavailable','client_refusal','other']) assert.ok(migration.includes(reason));
  assert.match(migration,/enable row level security/i);
  assert.match(migration,/unique \(portefeuille_id, client_id\)/i);
});

test('EBICS : motifs protégés par portefeuille et réservés aux dossiers actifs',()=>{
  assert.match(migration,/pilotage_ebics_coverage\.portefeuille_id/);
  assert.match(migration,/coalesce\(tm\.statut,'actif'\)='actif'/);
  assert.match(migration,/lower\(coalesce\(c\.data->>'statutDossier','actif'\)\)='actif'/);
});
