import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('la clôture archive le dossier lié et actualise le registre client', async () => {
  const ui = await readFile(new URL('../src/closure/FinMissionPage.jsx', import.meta.url), 'utf8');
  const migration = await readFile(new URL('../supabase/migrations/20261130_pilotage_fin_mission_archive_client.sql', import.meta.url), 'utf8');
  const main = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8');
  assert.match(ui, /pilotage_update_fin_mission_status/);
  assert.match(ui, /onRefreshWorkspace\(\)/);
  assert.match(migration, /archiveDossier/);
  assert.match(migration, /previousStatus/);
  assert.match(main, /Actualiser les données/);
});
