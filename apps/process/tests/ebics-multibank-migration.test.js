import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../supabase/migrations/20261216_pilotage_ebics_per_bank.sql',import.meta.url),'utf8');
const page=readFileSync(new URL('../src/procedures/ProceduresPage.jsx',import.meta.url),'utf8');
test('EBICS multi-banques : colonnes dédiées, anti-doublon et import atomique',()=>{
  assert.match(sql,/add column if not exists ebics_bank_name/);
  assert.match(sql,/create unique index if not exists pilotage_procedures_ebics_client_bank_uidx/);
  assert.match(sql,/create or replace function public\.pilotage_import_ebics_banks/);
  assert.match(sql,/security invoker/);
  assert.match(sql,/jsonb_array_elements\(p_steps\)/);
  assert.match(sql,/pilotage_procedure_events/);
});
test('l’interface permet de filtrer et importer le suivi EBICS par banque',()=>{
  assert.match(page,/Suivi EBICS par banque/);
  assert.match(page,/pilotage_import_ebics_banks/);
  assert.match(page,/ebicsBankStatus/);
  assert.match(page,/ebicsActivationDate/);
});
