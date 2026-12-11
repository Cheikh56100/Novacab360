import test from 'node:test';
import assert from 'node:assert/strict';
import { compareBeneficialOwners, validateBeneficialOwners } from '../src/lcbft/beneficialOwners.js';

test('contrôle les noms, doublons et pourcentages des bénéficiaires effectifs', () => {
  assert.deepEqual(validateBeneficialOwners([{ name: 'Alice', ownership: '100' }]), []);
  const errors = validateBeneficialOwners([
    { name: 'Alice', ownership: '120' },
    { name: ' alice ', ownership: '-1' },
    { name: '', ownership: 'abc' },
  ]);
  assert.equal(errors.length, 5);
  assert.ok(errors.some(message => message.includes('déjà présent')));
  assert.ok(errors.some(message => message.includes('0 et 100')));
  assert.ok(errors.some(message => message.includes('nom ou dénomination')));
});

test('exige une note explicative lorsque le statut PPE est positif', () => {
  assert.match(validateBeneficialOwners([{ name: 'Alice', pep_status: 'yes' }])[0], /analyse PPE/);
  assert.deepEqual(validateBeneficialOwners([{ name: 'Alice', pep_status: 'yes', pep_details: 'Ancienne fonction publique' }]), []);
});

test('compare deux états successifs et identifie ajouts, retraits et changements', () => {
  const previous = [
    { name: 'Alice', ownership: '50', control: 'Direct' },
    { name: 'Bob', ownership: '50' },
  ];
  const current = [
    { name: 'Alice', ownership: '60', control: 'Direct' },
    { name: 'Claire', ownership: '40' },
  ];
  assert.deepEqual(compareBeneficialOwners(previous, current), {
    added: ['Claire'], removed: ['Bob'],
    changed: [{ name: 'Alice', fields: [{ field: 'ownership', from: 50, to: 60 }] }],
    hasChanges: true,
  });
});

test('ne confond pas les personnes physiques et morales homonymes', () => {
  const diff = compareBeneficialOwners([{ name: 'Holding X', nature: 'Personne morale' }], [{ name: 'Holding X', nature: 'Personne physique' }]);
  assert.deepEqual(diff.added, ['Holding X']);
  assert.deepEqual(diff.removed, ['Holding X']);
});
