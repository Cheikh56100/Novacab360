import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const main = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
const migration = readFileSync(new URL('../supabase/migrations/20261124_novacab_task_permanent_delete.sql', import.meta.url), 'utf8');

test('Compta lit le lien SharePoint depuis le profil client partagé avant les anciennes clés JSON', () => {
  assert.match(main, /from\('pilotage_client_profiles'\)[\s\S]*?select\('client_id,relationship,legal,activity,leaders,contacts'\)/);
  assert.match(main, /relationship\.sharepoint_url\|\|raw\.sharepointUrl/);
});

test('Compta synchronise le lien SharePoint modifié dans le profil partagé', () => {
  assert.match(main, /rpc\('novacab_sync_client_profile'/);
  assert.match(main, /p_profile_patch:profilePatch/);
});

test('Planning archive les tâches communes sans suppression physique', () => {
  assert.match(main, /archiveSharedTask/);
  assert.match(main, /Tâche archivée\. Son historique est conservé/);
  assert.doesNotMatch(main, /rpc\('novacab_delete_task'/);
});

test('La migration supprime les notifications et relances associées avant la tâche', () => {
  assert.match(migration, /delete from public\.notifications/);
  assert.match(migration, /delete from public\.automation_runs/);
  assert.match(migration, /delete from public\.tasks/);
  assert.match(migration, /revoke all on function public\.novacab_delete_task\(uuid\) from public, anon/);
  assert.match(migration, /grant execute on function public\.novacab_delete_task\(uuid\) to authenticated, service_role/);
});
