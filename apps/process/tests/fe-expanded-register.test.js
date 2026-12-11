import test from 'node:test';
import assert from 'node:assert/strict';
import { feFollowupToDb, normalizeFeRow, followupFromImport, planFeImport, hasPa, validateFeFollowup } from '../src/administration/adminHub.js';

test('le suivi FE conserve les nouveaux champs du classeur', () => {
  const db = feFollowupToDb({ entity: 'AXE', clientCode: 'C001', teamName: 'MOURAD', sector: 'Commerce', nafCode: '47.11B', legalForm: 'SAS', paApproved: true, quadraMyunisoft: 'QUADRA', opcoAccount: 'Compte OPCO' });
  assert.equal(db.entity, 'AXE');
  assert.equal(db.client_code, 'C001');
  assert.equal(db.team_name, 'MOURAD');
  assert.equal(db.pa_approved, true);
  const normalized = normalizeFeRow({ client_id: '42', ...db });
  assert.equal(normalized.nafCode, '47.11B');
  assert.equal(normalized.quadraMyunisoft, 'QUADRA');
});

test('l’import du classeur historique FE mappe les colonnes métier et ignore les identifiants secrets', () => {
  const patch = followupFromImport({ axe: 'AXE', code_client: 'C001', equipe: 'KOF', secteur_d_activite: 'Commerce', code_naf: '47.11B', forme_juridique: 'SAS', diagnostic: 'Oui', logiciel: 'Oui', logiciel_nom: 'EBP', pa: 'PA Demo', pa_approved: 'Oui', inscription_pa: 'Oui', opco: 'OPCO Demo', budget_opco: '1200', idcc: '1234', effectif: '5', dossiers_sur_quadra_q_myunisoft_m: 'QUADRA', compte_opco: 'Compte actif', compte_opco_ouvert: 'Oui', commentaire: 'À relancer', identifiant_opco: 'ne-pas-stocker', mdp_opco: 'secret' });
  assert.equal(patch.entity, 'AXE');
  assert.equal(patch.clientCode, 'C001');
  assert.equal(patch.paApproved, true);
  assert.equal(patch.paRegistered, true);
  assert.equal(patch.opcoAccountOpened, true);
  assert.equal(patch.notes, 'À relancer');
  assert.equal('opcoIdentifier' in patch, false);
  assert.equal('password' in patch, false);
  assert.equal(hasPa({ paApproved: true }), true);
  assert.equal(validateFeFollowup({}, { paApproved: true, paRegistered: true }), '');
});

test('le rapprochement FE associe une ligne au code client ou au SIREN et prépare la mise à jour', () => {
  const client = { id: 'c1', nom: 'Société Démo', accountNumber: 'C001', siren: '123456789', siret: '12345678900011' };
  const existingLetter = { id: 'l1', clientId: 'c1', type: 'facturation_electronique', sent: false, clientSigned: false, expertSigned: false };
  const plan = planFeImport({
    clients: [client], letters: [existingLetter],
    rows: [{ 'Code client': 'C001', "Nom de l'entreprise": 'Société Démo', 'LM ENVOYE': 'Envoyé', 'LM SIGNE': 1, 'OPCO': 'OPCO Demo', 'BUDGET OPCO': 1200, 'Colonne1': 'AXE' }],
  });
  assert.equal(plan.update.length, 1);
  assert.equal(plan.create.length, 0);
  assert.equal(plan.update[0].patch.sent, true);
  assert.equal(plan.update[0].patch.clientSigned, true);
  assert.equal(plan.followups.length, 1);
  assert.equal(plan.followups[0].patch.entity, 'AXE');
});
