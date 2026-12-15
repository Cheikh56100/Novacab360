import test from 'node:test';
import assert from 'node:assert/strict';
import { isDateOnlyBefore, parseLocalDateOnly, toLocalDateOnly } from './dateOnly.js';

test('formats calendar dates without converting them to UTC', () => {
  const date = new Date(2026, 10, 25, 0, 5);
  assert.equal(toLocalDateOnly(date), '2026-11-25');
});

test('parses valid date-only values at local noon', () => {
  const date = parseLocalDateOnly('2026-11-25');
  assert.ok(date instanceof Date);
  assert.equal(date.getHours(), 12);
  assert.equal(toLocalDateOnly(date), '2026-11-25');
});

test('rejects invalid date-only values', () => {
  assert.equal(parseLocalDateOnly('2026-02-30'), null);
  assert.equal(parseLocalDateOnly('25/11/2026'), null);
});

test('compare les échéances comme des dates calendaires, sans conversion UTC', () => {
  assert.equal(isDateOnlyBefore('2026-11-24', '2026-11-25'), true);
  assert.equal(isDateOnlyBefore('2026-11-25', '2026-11-25'), false);
  assert.equal(isDateOnlyBefore('2026-11-26', '2026-11-25'), false);
  assert.equal(isDateOnlyBefore('date-invalide', '2026-11-25'), false);
});
