import test from 'node:test';
import assert from 'node:assert/strict';
import { isLate } from '../src/procedures/dashboardMetrics.js';
import { toLocalDateOnly } from '../src/strategic/dateOnly.js';

test('les échéances par défaut suivent le jour calendaire local, pas le jour UTC', () => {
  const originalDate = globalThis.Date;
  const originalTZ = process.env.TZ;
  try {
    process.env.TZ = 'America/Los_Angeles';
    const FixedDate = class extends originalDate {
      constructor(...args) {
        super(...(args.length ? args : ['2026-11-25T01:00:00.000Z']));
      }
      static now() { return originalDate.parse('2026-11-25T01:00:00.000Z'); }
    };
    globalThis.Date = FixedDate;
    assert.equal(toLocalDateOnly(), '2026-11-24');
    assert.equal(isLate({ due_date: '2026-11-24', status: 'in_progress' }), false);
    assert.equal(isLate({ due_date: '2026-11-23', status: 'in_progress' }), true);
  } finally {
    globalThis.Date = originalDate;
    if (originalTZ === undefined) delete process.env.TZ;
    else process.env.TZ = originalTZ;
  }
});

test('une échéance terminée ou annulée ne devient jamais en retard', () => {
  assert.equal(isLate({ due_date: '2026-11-01', status: 'completed' }, '2026-11-25'), false);
  assert.equal(isLate({ due_date: '2026-11-01', status: 'cancelled' }, '2026-11-25'), false);
});
