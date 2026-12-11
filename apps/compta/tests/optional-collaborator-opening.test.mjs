import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync('src/clients/ClientCreationPage.jsx', 'utf8');
const migration = fs.readFileSync('supabase/process-migrations-reference/20270128_process_optional_accounting_collaborator.sql', 'utf8');

test('Compta : l’ouverture d’un dossier ne bloque plus sur une absence de collaborateur comptable', () => {
  assert.doesNotMatch(page, /if\s*\(!form\.teamAssignment\?\.collaborateurId\)/);
  assert.match(page, /collaborateur comptable n’est pas obligatoire à l’ouverture du dossier/i);
});

test('Compta : la migration de référence partagée permet une affectation comptable ultérieure', () => {
  assert.doesNotMatch(migration, /Affectez un collaborateur comptable avant de créer le dossier/);
  assert.match(migration, /if v_collab_id is not null then/);
});
