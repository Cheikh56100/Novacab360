import test from 'node:test';
import assert from 'node:assert/strict';
import {getDossierExitYear,isDossierInExerciseScope,isExitedWithoutDate} from '../src/bilans/exerciseScope.js';

test('un dossier sorti le 10 octobre 2025 reste dans le périmètre 2024 et sort du périmètre 2025',()=>{
  const dossier={dateSortie:'2025-10-10',statutDossier:'inactif'};
  assert.equal(getDossierExitYear(dossier),2025);
  assert.equal(isDossierInExerciseScope(dossier,2024),true);
  assert.equal(isDossierInExerciseScope(dossier,2025),false);
  assert.equal(isDossierInExerciseScope(dossier,2026),false);
});

test('un dossier sans date de sortie reste dans le périmètre et est signalé',()=>{
  const dossier={client_status:'transfert',client_exit_date:''};
  assert.equal(isDossierInExerciseScope(dossier,2025),true);
  assert.equal(isExitedWithoutDate(dossier),true);
});

test('un dossier actif reste visible même si aucune date de sortie n’est renseignée',()=>{
  const dossier={statutDossier:'actif'};
  assert.equal(isDossierInExerciseScope(dossier,2025),true);
  assert.equal(isExitedWithoutDate(dossier),false);
});

test('une date de sortie invalide ne provoque pas une exclusion silencieuse',()=>{
  const dossier={statutDossier:'inactif',dateSortie:'2025-19-42'};
  assert.equal(getDossierExitYear(dossier),null);
  assert.equal(isDossierInExerciseScope(dossier,2025),true);
  assert.equal(isExitedWithoutDate(dossier),true);
});

test('les dates françaises JJ/MM/AAAA sont reconnues',()=>{
  assert.equal(getDossierExitYear({dateSortie:'10/10/2025'}),2025);
});
