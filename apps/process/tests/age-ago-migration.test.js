import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const migration=readFileSync(new URL('../supabase/migrations/20261118_pilotage_ago_double_validation.sql',import.meta.url),'utf8');
test('la validation administrative AGE / AGO est protégée côté base',()=>{
 assert.match(migration,/before insert or update on public\.pilotage_ago_records/i);
 assert.match(migration,/process_is_admin/);
 assert.match(migration,/Seule l’administration peut valider/);
 assert.match(migration,/PV archivé et transmission du collaborateur requis/);
});
