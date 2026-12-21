import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildFeRegister, summarizeFe, matchesFeFilter, feFollowupToDb, normalizeFeRow } from '../src/administration/adminHub.js';

const client = (id, nom) => ({ id, nom, siren: '123456789', siret: '12345678900011' });

test('Compta : les compteurs Reste client et annuaire correspondent aux filtres de dossiers', () => {
  const clients = [client('1', 'A'), client('2', 'B'), client('3', 'C'), client('4', 'D'), client('5', 'E')];
  const followups = [
    { clientId: '1', paChosenByClient: true, directoryStatus: 'active', scopeStatus: 'concerned' },
    { clientId: '2', paName: 'PA Beta', directoryStatus: 'absent', scopeStatus: 'not_concerned' },
    { clientId: '3', directoryStatus: 'not_checked', scopeStatus: 'concerned' },
    { clientId: '5', directoryStatus: 'future', scopeStatus: 'concerned' },
  ];
  const rows = buildFeRegister({ clients, letters: [], followups });
  const summary = summarizeFe(rows);
  assert.equal(rows.filter(r => matchesFeFilter(r, 'remaining_client')).length, summary.remaining);
  assert.equal(rows.filter(r => matchesFeFilter(r, 'directory_to_verify')).length, summary.directoryToVerify);
  const page = fs.readFileSync(new URL('../src/administration/AdministrationHubPage.jsx', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /Annuaire : PA active|Annuaire : PA à venir|Annuaire : PA absente|Périmètre FE|scopeStatus|scopeReason|Code client|Équipe<input/);
});

test('Compta : la migration FE réserve les statuts d’annuaire au connecteur serveur', async () => {
  const sql = fs.readFileSync(new URL('../supabase/process-migrations-reference/20270131_pilotage_fe_directory_multiplatform.sql', import.meta.url), 'utf8');
  assert.match(sql, /pa_platforms jsonb/);
  assert.match(sql, /directory_status in \('active','future','absent','not_checked','error'\)/);
  assert.match(sql, /revoke insert, update, delete on public\.pilotage_fe_directory_checks from authenticated/);
});

test('Compta : une fiche client peut conserver plusieurs plateformes et leurs usages', () => {
  const payload = feFollowupToDb({ platforms: [{ name: 'PA Alpha', usage: 'reception' }, { name: 'PA Beta', usage: 'emission' }], scopeStatus: 'concerned', scopeReason: 'Assujetti TVA' });
  const normalized = normalizeFeRow({ client_id: '1', ...payload, directory_status: 'not_checked' });
  assert.deepEqual(normalized.platforms, payload.pa_platforms);
  assert.equal(normalized.scopeStatus, 'concerned');
  assert.equal(normalized.scopeReason, 'Assujetti TVA');
});
