import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateTakeover, normalizeCollaboratorName} from '../src/takeover/validation.js';

const base = {kind:'internal',clientId:'client-1',clientName:'',fromCollaborator:'Alice Martin',toCollaborator:'Karim Diallo',transferReason:'Réorganisation'};

test('normalise les noms de collaborateurs sans tenir compte des accents ni des espaces',()=>{
  assert.equal(normalizeCollaboratorName('  Élodie   Martin '), 'elodie martin');
});
test('un transfert interne exige un collaborateur sortant, entrant et un motif',()=>{
  assert.match(validateTakeover({...base,fromCollaborator:''}), /actuellement responsable/);
  assert.match(validateTakeover({...base,toCollaborator:''}), /reprend le dossier/);
  assert.match(validateTakeover({...base,transferReason:'  '}), /motif/);
});
test('refuse un transfert vers le même collaborateur malgré les différences de casse et accents',()=>{
  assert.match(validateTakeover({...base,fromCollaborator:'Élodie Martin',toCollaborator:' elodie   martin '}), /doivent être différents/);
});
test('autorise une passation complète et exige un client même pour une reprise externe',()=>{
  assert.equal(validateTakeover(base), '');
  assert.match(validateTakeover({kind:'external'}), /Sélectionnez un client/);
});
test('l’interface précise que la demande de passation ne change pas automatiquement les affectations',()=>{
  const page=readFileSync(new URL('../src/takeover/TakeoverPage.jsx',import.meta.url),'utf8');
  assert.match(page,/ne change pas automatiquement les affectations réelles/);
  assert.match(page,/Enregistrer la demande de passation/);
  assert.match(page,/validateTakeover/);
});
