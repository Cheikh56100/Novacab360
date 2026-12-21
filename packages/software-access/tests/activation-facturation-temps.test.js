import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const sql = readFileSync(path.resolve(here, '../../../supabase/migrations/20261218120000_novacab_activate_facturation_temps_all_collaborators.sql'), 'utf8');

test('NOVACAB Facturation et Temps sont publiés comme logiciels actifs', () => {
  assert.match(sql, /\('encaissement','gestion-financiere','NOVACAB Facturation'/i);
  assert.match(sql, /\('novacab-temps','organisation','NOVACAB Temps'/i);
  assert.match(sql, /'available',\s*\d+,\s*true/i);
  assert.match(sql, /'\/facturation\/'/i);
  assert.match(sql, /'\/temps\/'/i);
});

test('les licences sont accordées à tous les cabinets et collaborateurs actifs', () => {
  assert.match(sql, /join public\.portefeuilles p on p\.id=t\.portefeuille_id and p\.is_active is true/i);
  assert.match(sql, /lower\(coalesce\(t\.statut,'actif'\)\) = 'actif'/i);
  assert.match(sql, /insert into public\.novacab_cabinet_software_access/i);
  assert.match(sql, /insert into public\.novacab_team_software_access/i);
  assert.equal((sql.match(/join public\.portefeuilles p on p\.id=t\.portefeuille_id and p\.is_active is true/gi) || []).length, 2);
  assert.match(sql, /set is_enabled=true/i);
});
