import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
const sql = readFileSync(new URL('../../../supabase/migrations/20270210140000_novacab_cabinet_resources_manager_roles.sql', import.meta.url), 'utf8');

const roles = (src) => { const m = src.match(/CABINET_RESOURCE_MANAGER_ROLES=\[([^\]]+)\]/) || src.match(/array\[([^\]]+)\]\)/); return [...m[1].matchAll(/'([a-z_]+)'/g)].map(x => x[1]).sort(); };

test('Gestion documentaire : l’interface et la base reconnaissent les mêmes rôles responsables', () => {
  const front = roles(app);
  const back = [...sql.match(/= any \(array\[([^\]]+)\]\)/)[1].matchAll(/'([a-z_]+)'/g)].map(x => x[1]).sort();
  assert.deepEqual(front, back);
  assert.ok(front.includes('directeur_mission'), 'directeur_mission doit pouvoir déposer des PDF');
});

test('Gestion documentaire : un responsable peut ajouter une ressource (fiche + PDF) et voit pourquoi un PDF manque', () => {
  assert.match(app, /Ajouter une ressource/);
  assert.match(app, /async function createResource\(file\)/);
  assert.match(app, /from\('novacab_cabinet_resources'\)\.insert\(/);
  assert.match(app, /PDF à déposer/);
});

test('migration : la politique de gestion et les dépôts de PDF passent par la fonction normalisée', () => {
  assert.match(sql, /private\.novacab_is_cabinet_resource_manager\(portefeuille_id\)/);
  assert.match(sql, /translate\(lower\(coalesce\(t\.role,''\)\),' -','__'\)/);
  for (const policy of ['novacab_cabinet_resources_manage_insert', 'novacab_cabinet_resources_manage_update', 'novacab_cabinet_resources_manage_delete', 'novacab_cabinet_resources_storage_insert', 'novacab_cabinet_resources_storage_update']) assert.match(sql, new RegExp(policy));
});
