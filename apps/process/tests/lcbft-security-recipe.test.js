import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const recipe = fs.readFileSync(new URL('../docs/RECETTE-SECURITE-LCBFT-0.6.38.md', import.meta.url), 'utf8');
const diagnostic = fs.readFileSync(new URL('../supabase/diagnostics/20261207_lcbft_confidential_security_readonly.sql', import.meta.url), 'utf8');
const release = fs.readFileSync(new URL('../docs/RELEASE-0.6.38.md', import.meta.url), 'utf8');

test('recette couvre les profils habilité, collaborateur et portefeuille distinct', () => {
  assert.match(recipe, /expert_test/);
  assert.match(recipe, /collaborateur_test/);
  assert.match(recipe, /autre_portefeuille_test/);
  assert.match(recipe, /interroger directement les deux tables REST/);
});

test('recette contrôle historique, immutabilité, exports et désactivation', () => {
  for (const term of ['append-only', 'Immutabilité', 'Export ordinaire', 'Révocation', 'Historique général']) {
    assert.ok(recipe.includes(term), `Contrôle manquant : ${term}`);
  }
});

test('diagnostic SQL explicitement en lecture seule et sans contournement RLS', () => {
  assert.match(diagnostic, /lecture seule/i);
  assert.match(diagnostic, /pg_policies/);
  assert.match(diagnostic, /role_table_grants/);
  assert.doesNotMatch(diagnostic, /\b(insert|update|delete|truncate|alter|drop)\s+/i);
});

test('limites de journalisation des lectures et chiffrement applicatif explicites', () => {
  assert.match(recipe, /Journalisation des consultations : non implémentée/);
  assert.match(recipe, /Chiffrement applicatif dédié : non implémenté/);
  assert.match(release, /ne certifie pas les droits du projet Supabase distant/);
});
