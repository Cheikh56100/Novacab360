import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(new URL('../supabase/migrations/20270129_process_client_deletion_admin_approver.sql', import.meta.url), 'utf8');
const profile = readFileSync(new URL('../src/clients/ClientProfilePage.jsx', import.meta.url), 'utf8');

test('un administrateur peut consulter et valider une suppression en attente', () => {
  assert.match(migration, /pilotage_list_client_deletion_requests/);
  assert.match(migration, /pilotage_approve_client_permanent_deletion/);
  assert.match(migration, /'admin','administrateur','administrator','super_admin'/);
  assert.match(migration, /regexp_replace\(trim\(role_name\)/);
});

test('la règle des quatre yeux reste obligatoire', () => {
  assert.match(migration, /v_request\.requested_by=auth\.uid\(\)/);
  assert.match(migration, /Un demandeur ne peut pas valider sa propre demande/);
  assert.match(migration, /v_actor\.portefeuille_id::text is distinct from v_request\.portefeuille_id/);
});

test('l’interface nomme explicitement l’administrateur parmi les valideurs', () => {
  assert.match(profile, /un associé ou un administrateur habilité peut valider/i);
});
