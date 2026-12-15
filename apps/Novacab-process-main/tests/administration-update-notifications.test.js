import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const migration = fs.readFileSync(new URL('../supabase/migrations/20270110_process_admin_request_update_notifications.sql', import.meta.url), 'utf8');
const baseMigration = fs.readFileSync(new URL('../supabase/migrations/20261116_administration_direction_cockpit.sql', import.meta.url), 'utf8');

test('la notification du demandeur couvre les changements opérationnels, pas seulement le statut', () => {
  for (const field of ['status', 'assigned_to', 'due_at', 'checklist', 'close_note']) {
    assert.match(migration, new RegExp(`old\\.${field} is distinct from new\\.${field}`), `champ non surveillé : ${field}`);
  }
  assert.match(migration, /values \(new\.portefeuille_id, new\.created_by, new\.id, 'request\.updated'/);
});

test('les notifications restent créées par le trigger dans la transaction de la demande', () => {
  assert.match(baseMigration, /after insert or update on public\.process_admin_requests/);
  assert.match(migration, /security definer[\s\S]*set search_path = public, pg_temp/i);
  assert.match(migration, /revoke all on function public\.process_notify_admin_request\(\) from public, anon, authenticated/i);
});

test('la notification ne révèle pas le contenu complet des demandes', () => {
  assert.match(migration, /left\(new\.close_note, 220\)/);
  assert.match(migration, /left\(v_message, 1000\)/);
});
