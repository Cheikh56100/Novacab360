import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAnnualAssemblyProfile,
  getAnnualAssemblyDeadline,
  getAnnualAssemblyStatus,
  isAnnualAssemblyLate,
} from '../src/ageAgo/rules.js';

test('Compta consomme le moteur AGE / AGO commun avec Process', () => {
  assert.equal(getAnnualAssemblyProfile({ formeJuridique: 'SCI' }).forcedStatus, 'non_concerne');
  assert.equal(getAnnualAssemblyProfile({ formeJuridique: 'EI' }).annualAssemblyApplicable, false);
  assert.equal(getAnnualAssemblyDeadline({ dateCloture: '2025-12-31' }, 2025), '2026-06-30');
  assert.equal(getAnnualAssemblyStatus({ agoStatut: 'non_applicable' }), 'non_concerne');
  assert.equal(isAnnualAssemblyLate({ agoStatut: 'a_suivre' }, { dateCloture: '2025-12-31' }, 2025, '2026-07-01'), true);
});
