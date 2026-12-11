import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync('src/closure/DepartCollaborateurPage.jsx', 'utf8');
const hub = fs.readFileSync('src/main.jsx', 'utf8');

test('la procédure de départ est protégée par la même habilitation que l’inventaire', () => {
  assert.match(page, /canManageProp \?\? canManageCollaboratorInventory\(workspace\?\.member\)/);
  assert.match(page, /if\(!canManage\)return/);
  assert.match(hub, /<DepartCollaborateurPage workspace=\{workspace\} session=\{session\} canManage=\{canManage\}\/>/);
});

test('les collaborateurs inactifs restent consultables pour retrouver les dossiers de départ historiques', () => {
  assert.match(page, /\.select\('id,nom,statut,role'\)\.eq\('portefeuille_id',portfolio\)\.order\('nom'\)/);
  assert.doesNotMatch(page, /filter\(x=>String\(x\.statut\|\|'actif'\)\.toLowerCase\(\)==='actif'\)/);
  assert.match(page, /· Inactif/);
});
