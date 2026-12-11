import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = name => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');

test('le centre de notifications partagé filtre le compte et supporte Realtime', () => {
  const source = read('NotificationsPopover.jsx');
  assert.match(source, /\.from\('notifications'\)/);
  assert.match(source, /\.eq\('user_id', userId\)/);
  assert.match(source, /postgres_changes/);
  assert.match(source, /markAllRead/);
});

test('le centre POP partagé conserve les accusés, la fermeture synchronisée et l’édition auteur', () => {
  const source = read('PopsCenter.jsx');
  assert.match(source, /novacab_pop_acknowledgements/);
  assert.match(source, /novacab_pop_dismissals/);
  assert.match(source, /Modifier mon POP/);
  assert.match(source, /author_id', userId/);
});
