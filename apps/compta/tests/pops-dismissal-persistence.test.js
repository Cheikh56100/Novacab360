import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../../../packages/notifications/src/PopsCenter.jsx', import.meta.url), 'utf8');
test('POP dismissal is stored locally and synchronized to the user account', () => {
  assert.match(source, /localStorage\.getItem\(dismissalStorageKey\(userId\)\)/);
  assert.match(source, /localStorage\.setItem\(dismissalStorageKey\(userId\), JSON\.stringify/);
  assert.match(source, /novacab_pop_dismissals'\)\.upsert/);
  assert.match(source, /setDismissed\(mergedDismissals\)/);
});
