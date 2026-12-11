import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(new URL('../supabase/migrations/20270126_process_client_permanent_delete_four_eyes.sql', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
const profile = readFileSync(new URL('../src/clients/ClientProfilePage.jsx', import.meta.url), 'utf8');

test('suppression définitive : l’ancienne RPC immédiate est neutralisée', () => {
  assert.match(migration, /RENAME TO pilotage_delete_client_permanently_execute/);
  assert.match(migration, /La suppression définitive exige une demande motivée puis une validation par un second utilisateur/);
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.pilotage_delete_client_permanently_execute\(text, text\) FROM PUBLIC, anon, authenticated/);
});

test('demande : authentification, portefeuille et motif sont contrôlés côté serveur', () => {
  assert.match(migration, /pilotage_request_client_permanent_deletion/);
  assert.match(migration, /length\(btrim\(coalesce\(p_reason,''\)\)\) < 10/);
  assert.match(migration, /v_actor\.portefeuille_id is distinct from v_client\.portefeuille_id/);
  assert.match(migration, /status='pending'/);
});

test('validation : rôle habilité, demandeur différent et verrouillage transactionnel', () => {
  assert.match(migration, /pilotage_approve_client_permanent_deletion/);
  assert.match(migration, /for update/);
  assert.match(migration, /v_request\.requested_by=auth\.uid\(\)/);
  assert.match(migration, /Un demandeur ne peut pas valider sa propre demande/);
  assert.match(migration, /pilotage_delete_client_permanently_execute\(v_request\.client_id,p_confirmation_name\)/);
});

test('audit : demandeur, valideur et demande sont reliés à la suppression', () => {
  assert.match(migration, /requested_by uuid/);
  assert.match(migration, /approved_by uuid/);
  assert.match(migration, /deletion_request_id uuid/);
  assert.match(migration, /update public\.pilotage_client_deletion_audit set requested_by=v_request\.requested_by/i);
});

test('interface : demande motivée et écran de validation séparé', () => {
  assert.match(app, /pilotage_request_client_permanent_deletion/);
  assert.match(profile, /pilotage_list_client_deletion_requests/);
  assert.match(profile, /pilotage_approve_client_permanent_deletion/);
  assert.match(profile, /Valider et supprimer définitivement/);
});
