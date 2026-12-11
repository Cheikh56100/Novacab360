import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { normalizeNovacabClientRow } from '../src/novacabMapping.js';
import { filterDossiersForMember as filterNovacabClientsForMember } from '../src/dossierAccess.js';
import { inspectClientAssignments } from '../src/assignments/access.js';

const client = normalizeNovacabClientRow({
  id: 'client-1', portefeuille_id: 'p1', nom: 'Alpha', directeurMission_id: 'team-director', directeurMission: 'Directeur',
});

test('une ancienne affectation directeurMission ne donne plus accès au dossier à un collaborateur', () => {
  const visible = filterNovacabClientsForMember([client], {
    id: 'team-director', nom: 'Directeur', role: 'collaborateur', statut: 'actif', portefeuille_id: 'p1',
  }, 'mes_dossiers');
  assert.deepEqual(visible, []);
});

test('le rôle Directeur de mission conserve la visibilité complète du portefeuille', () => {
  const clients = [client, normalizeNovacabClientRow({ id: 'client-2', portefeuille_id: 'p1', nom: 'Beta' })];
  const visible = filterNovacabClientsForMember(clients, {
    id: 'team-director', nom: 'Directeur', role: 'Directeur de mission', statut: 'actif', portefeuille_id: 'p1',
  }, 'direction');
  assert.deepEqual(visible.map(row => row.id), ['client-1', 'client-2']);
});

test('les anciens champs directeurMission ne sont plus audités comme affectation individuelle', () => {
  assert.deepEqual(inspectClientAssignments([{
    id: 'client-1', portefeuille_id: 'p1', nom: 'Alpha', directeurMission_id: 'unknown', directeurMission: 'Ancien directeur',
  }], []), []);
});

test('la migration RLS retire directeurMission des critères d’accès individuels', () => {
  const sql = fs.readFileSync('supabase/migrations/20270113_process_remove_client_level_director_assignment.sql', 'utf8');
  assert.match(sql, /create or replace function public\.pilotage_can_access_client_data/);
  assert.match(sql, /pilotage_is_full_dossier_manager\(p_portefeuille_id\)/);
  assert.doesNotMatch(sql, /directeurMission_id|directeurMission'/);
  assert.match(sql, /grant execute .*authenticated/i);
});

 test('les contrôles et exports de portefeuille ne traitent plus directeurMission comme CDM', () => {
  const main = fs.readFileSync('src/main.jsx', 'utf8');
  const dashboard = fs.readFileSync('src/strategic/StrategicDashboard.jsx', 'utf8');
  const report = fs.readFileSync('src/strategic/PilotagePerformancePage.jsx', 'utf8');
  assert.match(main, /const missingCdm = activeClients\.filter\(client => !client\.chefMissionId && !client\.chefMissionName\)/);
  assert.doesNotMatch(main, /chefMissionName \|\| client\.directeurMissionName/);
  assert.doesNotMatch(dashboard, /directeurMissionName/);
  assert.doesNotMatch(report, /directeurMissionName/);
});
