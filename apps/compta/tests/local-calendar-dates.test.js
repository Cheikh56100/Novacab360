import test from 'node:test';
import assert from 'node:assert/strict';
import { toLocalDateOnly } from '../src/strategic/dateOnly.js';
import { defaultPeriod } from '../src/revision/revisionLogic.js';

test('les dates métier par défaut suivent le calendrier local et non UTC', () => {
  const OriginalDate = globalThis.Date;
  const originalTZ = process.env.TZ;
  try {
    process.env.TZ = 'America/Los_Angeles';
    const FixedDate = class extends OriginalDate {
      constructor(...args) {
        super(...(args.length ? args : ['2026-11-25T01:00:00.000Z']));
      }
      static now() { return OriginalDate.parse('2026-11-25T01:00:00.000Z'); }
    };
    globalThis.Date = FixedDate;
    assert.equal(toLocalDateOnly(), '2026-11-24');
    assert.deepEqual(defaultPeriod('2026-11-25'), {
      date_debut: '2024-11-26',
      date_fin: '2025-11-25',
      period_label: 'Exercice 2025',
    });
  } finally {
    globalThis.Date = OriginalDate;
    if (originalTZ === undefined) delete process.env.TZ;
    else process.env.TZ = originalTZ;
  }
});
