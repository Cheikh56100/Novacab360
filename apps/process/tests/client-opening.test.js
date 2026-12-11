import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');

 test('ouverture interne : migration ajoute des champs sans recréer ni modifier les dossiers existants', () => {
  const sql = read('supabase/migrations/20261222_pilotage_client_opening.sql');
  assert.match(sql, /alter table public\.ldm_prospects[\s\S]*add column if not exists company_creation_date/);
  assert.match(sql, /add column if not exists opening_status/);
  assert.match(sql, /create unique index if not exists clients_novacab_process_prospect_uidx/);
  assert.doesNotMatch(sql, /delete\s+from\s+public\.clients/i);
  assert.doesNotMatch(sql, /truncate\s+public\.clients/i);
  assert.doesNotMatch(sql, /update\s+public\.clients\s+set/i);
});

test('ouverture interne : la demande et l’approbation contrôlent membre actif, portefeuille et rôles autorisés', () => {
  const sql = read('supabase/migrations/20261222_pilotage_client_opening.sql');
  assert.match(sql, /pilotage_request_client_opening[\s\S]*coalesce\(statut,'actif'\) = 'actif'/);
  assert.match(sql, /pilotage_create_client_from_prospect[\s\S]*v_roles && v_allowed/);
  assert.match(sql, /allow_self_approval/);
  assert.match(sql, /opening_status <> 'pending'/);
  assert.match(sql, /grant execute on function public\.pilotage_create_client_from_prospect\(uuid\) to authenticated/);
  assert.doesNotMatch(sql, /service_role/i);
});

test('création Novacab : transaction idempotente, affectations actives et portefeuille validé', () => {
  const sql = read('supabase/migrations/20261222_pilotage_client_opening.sql');
  assert.match(sql, /where id=p_prospect_id for update/);
  assert.match(sql, /data->>'novacabProcessProspectId'/);
  assert.match(sql, /insert into public\.clients\(id,data,portefeuille_id\)/);
  assert.match(sql, /converted_client_id=v_client_id/);
  assert.match(sql, /collaborateur_id/);
  assert.match(sql, /collaborateur_assistant/);
  assert.match(sql, /t\.portefeuille_id=v_prospect\.portefeuille_id/);
  assert.match(sql, /coalesce\(t\.statut,'actif'\)='actif'/);
  assert.doesNotMatch(sql, /status\s*=\s*'signed'/i);
  assert.doesNotMatch(sql, /lcbft.*validated|lcbft.*approved/i);
});

test('interface prospect : la décision interne est indépendante de la signature et actualise le référentiel Novacab', () => {
  const page = read('src/clients/ClientCreationPage.jsx');
  const api = read('../../packages/clients/src/clientCreationRepository.js');
  const main = read('src/main.jsx');
  assert.match(page, /Créer le dossier Novacab/);
  assert.doesNotMatch(page, /Approuver et créer le dossier Novacab/);
  assert.match(page, /La lettre de mission signée et la validation LCB-FT ne sont pas des prérequis/);
  assert.match(api, /pilotage_request_client_opening/);
  assert.match(api, /pilotage_create_client_from_prospect/);
  assert.match(page, /onRefreshWorkspace/);
  assert.doesNotMatch(page, /ne devient client Novacab qu'après confirmation de la signature/i);
  assert.match(main, /<ClientCreationPage[^>]*onRefreshWorkspace=\{refreshWorkspace\}/);
});

test('durcissement ouverture : les contrôles de portefeuille utilisent le super-administrateur global', () => {
  const sql = read('supabase/migrations/20261223_pilotage_client_opening_scope_fix.sql');
  assert.equal((sql.match(/if not public\.is_super_admin\(\) and v_actor\.portefeuille_id is distinct from/g) || []).length, 4);
  assert.match(sql, /if not public\.is_super_admin\(\) and not \(v_roles && v_allowed\) then/g);
  assert.doesNotMatch(sql, /v_actor\.role <> 'super_admin'/);
  assert.doesNotMatch(sql, /delete\\s+from\\s+public\\.clients/i);
});

test('interface prospects : ouverture directe sans file d’approbation à quatre yeux', () => {
  const page = read('src/clients/ClientCreationPage.jsx');
  assert.match(page, /api\.requestClientOpening\(id, openingNote\)/);
  assert.match(page, /api\.createClientFromProspect\(id\)/);
  assert.doesNotMatch(page, /pendingApprovals|Demandes d’ouverture à valider|Approuver et créer/);
});
