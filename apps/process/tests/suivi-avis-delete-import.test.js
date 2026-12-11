import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const page = readFileSync(resolve(here, '../src/tax-notices/SuiviAvisPage.jsx'), 'utf8');
const migration = readFileSync(resolve(here, '../../../supabase/migrations/20261211190000_novacab_suivi_avis_delete_import.sql'), 'utf8');

test('l’historique propose la suppression uniquement aux administrateurs et demande confirmation', () => {
  assert.match(page, /canDeleteImports\s*=\s*memberRoles\.some/);
  assert.match(page, /novacab_delete_tax_notice_import/);
  assert.match(page, /window\.confirm\(/);
  assert.match(page, /tax-notices-delete-button/);
});

test('la suppression serveur contrôle le rôle et le portefeuille et efface les PDF liés avant cascade', () => {
  assert.match(migration, /IF NOT public\.is_admin\(\) THEN/);
  assert.match(migration, /public\.current_portefeuille_id\(\)/);
  assert.match(migration, /DELETE FROM storage\.objects/);
  assert.match(migration, /DELETE FROM public\.novacab_tax_notice_imports/);
  assert.match(migration, /REVOKE ALL ON FUNCTION .* FROM PUBLIC, anon/);
  assert.match(migration, /GRANT EXECUTE .* TO authenticated/);
});
