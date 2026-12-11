import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync('src/clients/ClientCreationPage.jsx', 'utf8');
const migration = fs.readFileSync('supabase/migrations/20270128_process_optional_accounting_collaborator.sql', 'utf8');

test('ouverture Process : le collaborateur comptable est facultatif dans le parcours utilisateur', () => {
  assert.doesNotMatch(page, /if\s*\(!form\.teamAssignment\?\.collaborateurId\)/);
  assert.match(page, /collaborateur comptable n’est pas obligatoire à l’ouverture du dossier/i);
  assert.match(page, /— Non affecté —/);
});

test('ouverture Process : le serveur accepte une absence de collaborateur mais valide toute affectation renseignée', () => {
  assert.doesNotMatch(migration, /Affectez un collaborateur comptable avant de créer le dossier/);
  assert.match(migration, /if v_collab_id is not null then[\s\S]*?Le collaborateur sélectionné n’est pas actif dans ce portefeuille[\s\S]*?end if;/);
  assert.match(migration, /'collab',coalesce\(v_collab_name,''\)/);
  assert.match(migration, /'collaborateur_id',coalesce\(v_collab_id,''\)/);
});
