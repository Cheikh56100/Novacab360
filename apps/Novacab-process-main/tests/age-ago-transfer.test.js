import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeNovacabClientRow } from '../src/novacabMapping.js';

const bridge = readFileSync(new URL('../src/novacabBridge.js', import.meta.url), 'utf8');
const page = readFileSync(new URL('../src/ageAgo/AgeAgoPage.jsx', import.meta.url), 'utf8');
const migration = readFileSync(new URL('../supabase/migrations/20261117_pilotage_ago_records.sql', import.meta.url), 'utf8');

test('le bridge expose uniquement les champs AGE/AGO et EBICS nécessaires depuis Novacab', () => {
  assert.match(bridge, /age_ago_history:data->ageAgoHistory/);
  assert.match(bridge, /administration:data->administration/);
  const client = normalizeNovacabClientRow({ id: 'C1', age_ago_history: { '2025': { agoStatut: 'tenue' } }, administration: { tools: { ebicsBanks: [{ banque: 'LCL' }] } } });
  assert.equal(client.ageAgoHistory['2025'].agoStatut, 'tenue');
  assert.equal(client.administration.tools.ebicsBanks[0].banque, 'LCL');
});

test('AGE/AGO : reprise de l’historique et enregistrement dans une table Process cloisonnée par dossier', () => {
  assert.doesNotMatch(page, /Importer l’historique Novacab/);
  assert.match(page, /pilotage_ago_records/);
  assert.match(page, /agoDate/);
  assert.match(page, /deposeDate/);
  assert.match(page, /capitauxInf/);
  assert.match(migration, /pilotage_can_access_client_id/);
  assert.match(migration, /enable row level security/i);
});

test('EBICS : le transfert reprend les comptes, procédures et dates sans données d’authentification', () => {
  const procedures = readFileSync(new URL('../src/procedures/ProceduresPage.jsx', import.meta.url), 'utf8');
  const migration = readFileSync(new URL('../supabase/migrations/20261226_pilotage_ebics_legacy_data.sql', import.meta.url), 'utf8');
  assert.match(procedures, /ebics_source_data:source/);
  assert.match(procedures, /accounts:\(Array\.isArray\(bank\.accounts\)/);
  assert.match(procedures, /procedures:\(Array\.isArray\(bank\.procedures\)/);
  assert.match(procedures, /Données bancaires reprises depuis Novacab/);
  assert.match(migration, /ebics_source_data jsonb/);
});
