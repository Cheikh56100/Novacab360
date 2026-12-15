import test from 'node:test';
import assert from 'node:assert/strict';
import { isMissionLate, summarizeMissions } from '../src/missions/metrics.js';

test('une mission échue reste en retard uniquement si elle est encore actionnable', () => {
  const due = '2026-11-24';
  assert.equal(isMissionLate({ status: 'planned', due_date: due }, '2026-11-25'), true);
  assert.equal(isMissionLate({ status: 'in_progress', due_date: due }, '2026-11-25'), true);
  for (const status of ['completed', 'cancelled', 'archived']) {
    assert.equal(isMissionLate({ status, due_date: due }, '2026-11-25'), false, status);
  }
});

test('le filtre et les indicateurs des missions utilisent les mêmes règles de retard', () => {
  const rows = [
    { status: 'planned', due_date: '2026-11-24' },
    { status: 'cancelled', due_date: '2026-11-20' },
    { status: 'completed', due_date: '2026-11-21' },
    { status: 'in_progress', due_date: '2026-11-26' },
  ];
  assert.deepEqual(summarizeMissions(rows, '2026-11-25'), { all: 4, active: 2, late: 1, done: 1 });
});
