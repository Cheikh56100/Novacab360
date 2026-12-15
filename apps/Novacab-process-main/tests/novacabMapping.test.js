import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeNovacabClientRow, normalizeNovacabTeamRow } from '../src/novacabMapping.js';

test('normalise une projection client Novacab sans exposer le JSON complet', () => {
  assert.deepEqual(normalizeNovacabClientRow({
    id: 'CLI-42', portefeuille_id: 'CAB-7', nom: '  Atelier des Quais  ', siren: '123456789', siret: '12345678900012', dossier_number: 'D-42', account_number: 'C-42',
  }), {
    id: 'CLI-42', syncVersion: 1, portefeuilleId: 'CAB-7', nom: 'Atelier des Quais', confirmationName: 'Atelier des Quais', logiciel: '', siren: '123456789', siret: '12345678900012', dossierNumber: 'D-42', accountNumber: 'C-42', statutDossier: 'actif', billingSuspended: false, archiveDossier: null, corbeilleDossier: null, responsableId: null, responsableName: '', expertId: null, expertName: '', directeurMissionId: null, directeurMissionName: '', chefMissionId: null, chefMissionName: '', collaborateurAssistantId: null, collaborateurAssistantName: '', ageAgoHistory: {}, ageExtraordinaire: {}, annualData: {}, administration: {}, formeJuridique: '', dateOuvertureExercice: '', dateCloture: '', typePremierExercice: '', dateCreation: '', dateSortie: '',
  });
});

test('utilise la raison sociale en l’absence de nom et gère les valeurs vides', () => {
  assert.deepEqual(normalizeNovacabClientRow({ id: 'CLI-2', raison_sociale: 'SARL Exemple' }), {
    id: 'CLI-2', syncVersion: 1, portefeuilleId: null, nom: 'SARL Exemple', confirmationName: 'SARL Exemple', logiciel: '', siren: '', siret: '', dossierNumber: '', accountNumber: '', statutDossier: 'actif', billingSuspended: false, archiveDossier: null, corbeilleDossier: null, responsableId: null, responsableName: '', expertId: null, expertName: '', directeurMissionId: null, directeurMissionName: '', chefMissionId: null, chefMissionName: '', collaborateurAssistantId: null, collaborateurAssistantName: '', ageAgoHistory: {}, ageExtraordinaire: {}, annualData: {}, administration: {}, formeJuridique: '', dateOuvertureExercice: '', dateCloture: '', typePremierExercice: '', dateCreation: '', dateSortie: '',
  });
  assert.equal(normalizeNovacabClientRow({ id: 'CLI-3' }).nom, 'Dossier sans dénomination');
  assert.equal(normalizeNovacabClientRow({ id: 'CLI-3' }).confirmationName, 'CLI-3');
  assert.equal(normalizeNovacabClientRow({ id: 'CLI-4', statut_dossier: 'transfert', responsable_id: 'TEAM-4' }).statutDossier, 'transfert');
  assert.equal(normalizeNovacabClientRow({ id: 'CLI-4', statut_dossier: 'transfert', responsable_id: 'TEAM-4' }).responsableId, 'TEAM-4');
  assert.equal(normalizeNovacabClientRow({ id: 'CLI-5', collaborateur_id: 'TEAM-5', collab: ' Alice ' }).responsableId, 'TEAM-5');
  assert.equal(normalizeNovacabClientRow({ id: 'CLI-5', collaborateur_id: 'TEAM-5', collab: ' Alice ' }).responsableName, 'Alice');
});

test('normalise le profil de l’utilisateur connecté et ses fonctions', () => {
  assert.deepEqual(normalizeNovacabTeamRow({
    id: 'TEAM-1', auth_user_id: 'AUTH-1', nom: ' Camille Martin ', email: 'camille@example.test',
    role: 'expert', roles: ['expert', 'directeur_mission'], statut: 'actif', portefeuille_id: 'CAB-7', cabinet_nom: 'Cabinet Exemple',
  }), {
    id: 'TEAM-1', authUserId: 'AUTH-1', nom: 'Camille Martin', email: 'camille@example.test',
    role: 'expert', roles: ['expert', 'directeur_mission'], statut: 'actif', portefeuilleId: 'CAB-7', cabinetNom: 'Cabinet Exemple',
  });
});


test('le bridge conserve les affectations des cinq rôles Novacab', () => {
  const client = normalizeNovacabClientRow({
    id: 'multi', chefMission_id: 'cdm-1', chefMission: 'Cheikh',
    directeurMission_id: 'dm-1', directeurMission: 'Annie',
    expert_id: 'exp-1', expert: 'Nisrinne',
    collaborateur_id: 'collab-1', collab: 'Soli',
    collaborateurAssistant_id: 'assist-1', collaborateurAssistant: 'Jacques',
  });
  assert.equal(client.chefMissionId, 'cdm-1');
  assert.equal(client.chefMissionName, 'Cheikh');
  assert.equal(client.directeurMissionId, 'dm-1');
  assert.equal(client.expertId, 'exp-1');
  assert.equal(client.responsableId, 'collab-1');
  assert.equal(client.collaborateurAssistantId, 'assist-1');
});

test('expose le marqueur de suspension de facturation du dossier', () => {
  assert.equal(normalizeNovacabClientRow({ id: 'CLI-S', billing_suspended: true }).billingSuspended, true);
  assert.equal(normalizeNovacabClientRow({ id: 'CLI-A', billing_suspended: false }).billingSuspended, false);
});

test('reprend aussi la date d’ouverture du premier exercice depuis le référentiel Novacab', () => {
  assert.equal(normalizeNovacabClientRow({ id: 'CLI-OPEN', date_ouverture_exercice: '2026-04-01' }).dateOuvertureExercice, '2026-04-01');
});
