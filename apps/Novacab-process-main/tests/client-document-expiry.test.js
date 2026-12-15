import test from 'node:test';
import assert from 'node:assert/strict';
import { isDateOnlyBefore, parseLocalDateOnly } from '../src/strategic/dateOnly.js';

test('un document reste valable pendant toute sa date d’expiration', () => {
  assert.equal(isDateOnlyBefore('2026-11-25', '2026-11-25'), false);
  assert.equal(isDateOnlyBefore('2026-11-24', '2026-11-25'), true);
  assert.equal(isDateOnlyBefore('2026-11-26', '2026-11-25'), false);
});

test('les dates d’expiration restent des dates calendaires locales', () => {
  const date = parseLocalDateOnly('2026-11-25');
  assert.ok(date);
  assert.equal(date.getFullYear(), 2026);
  assert.equal(date.getMonth(), 10);
  assert.equal(date.getDate(), 25);
});
