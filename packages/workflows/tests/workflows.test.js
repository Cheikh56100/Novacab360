import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DOSSIER_ASSIGNMENTS,
  getDossierAssignmentValue,
  validateTransitionDraft,
  buildDossierTransitionItems,
  validateTransferDelegationDraft,
  createTransitionDelegationsApi,
  MISSION_CLOSURE_REASONS,
  MISSION_DEPARTURE_CATEGORIES,
  MISSION_CLOSURE_INITIATIVES,
  MISSION_CLOSURE_STATES,
} from '../src/index.js';

const member = { id: 'm1', statut: 'actif' };
const client = { id: 'c1', raw_data: { collaborateur_id: 'm1' } };
const validTransition = {
  uid: 'u1', portfolio: 'p1', selectedClients: [client], canManage: false,
  assignmentKey: 'collaborateur_id', memberId: 'm1', toId: 'm2', effectiveDate: '2027-01-15',
  reason: 'Réorganisation', work: 'Travaux réalisés', pending: 'Pièces à reprendre', activeTeam: [member, { id: 'm2', statut: 'actif' }],
};

test('le référentiel des affectations conserve les quatre rôles et les deux rôles sensibles', () => {
  assert.deepEqual(DOSSIER_ASSIGNMENTS.map(item => item.key), [
    'collaborateur_id', 'collaborateurAssistant_id', 'chefMission_id', 'directeurMission_id',
  ]);
  assert.equal(DOSSIER_ASSIGNMENTS.filter(item => item.sensitive).length, 2);
});

test('la lecture d’affectation prend en charge les anciennes clés du responsable', () => {
  assert.equal(getDossierAssignmentValue({ data: { responsableId: 12 } }, 'collaborateur_id'), '12');
  assert.equal(getDossierAssignmentValue({ raw_data: { chefMissionId: 'cm-2' } }, 'chefMission_id'), 'cm-2');
});

test('une transition exige identité, portefeuille, passation et repreneur actif du portefeuille', () => {
  assert.equal(validateTransitionDraft(validTransition), '');
  assert.match(validateTransitionDraft({ ...validTransition, work: '' }), /passation/);
  assert.match(validateTransitionDraft({ ...validTransition, toId: 'outside' }), /inactif ou hors portefeuille/);
  assert.match(validateTransitionDraft({ ...validTransition, canManage: false, selectedClients: [{ id: 'c2', data: { collaborateur_id: 'other' } }] }), /actuellement responsable/);
  assert.match(validateTransitionDraft({ ...validTransition, canManage: true, selectedClients: [{ id: 'c2', data: { collaborateur_id: 'm2' } }] }), /déjà affecté/);
});

test('le payload de transfert conserve une passation et une transition par dossier', () => {
  const items = buildDossierTransitionItems({
    selectedClients: [{ id: 1 }, { id: 2 }], assignmentKey: 'chefMission_id', newMemberId: 'm2',
    effectiveDate: '2027-01-15', reason: ' Réorganisation ', work: ' Terminé ', pending: ' TVA ', deadlines: ' 20/01 ', notes: ' Suivi ',
  });
  assert.equal(items.length, 2);
  assert.deepEqual(items[0], {
    client_id: '1', assignment_key: 'chefMission_id', new_member_id: 'm2', effective_date: '2027-01-15',
    reason: 'Réorganisation', handover: { work_in_progress: 'Terminé', pending_items: 'TVA', deadlines: '20/01', notes: 'Suivi' },
  });
});

test('les délégations exigent une période cohérente et un motif détaillé', () => {
  assert.equal(validateTransferDelegationDraft({ delegateMemberId: 'm2', validFrom: '2027-01-01', validUntil: '2027-01-31', reason: 'Congés' }), '');
  assert.match(validateTransferDelegationDraft({ delegateMemberId: '', validFrom: '', validUntil: '', reason: 'x' }), /obligatoires/);
  assert.match(validateTransferDelegationDraft({ delegateMemberId: 'm2', validFrom: '2027-02-01', validUntil: '2027-01-31', reason: 'Congés' }), /date de fin/);
});

test('le client API des délégations appelle les RPC dédiées et remonte les erreurs', async () => {
  const calls = [];
  const mock = { rpc: async (name, args) => { calls.push({ name, args }); return { data: { ok: true }, error: null }; } };
  const api = createTransitionDelegationsApi(mock);
  assert.deepEqual(await api.listTransferDelegations('p1'), { ok: true });
  await api.createTransferDelegation({ portefeuilleId: 'p1', delegateMemberId: 'm2', validFrom: '2027-01-01', validUntil: '2027-01-31', reason: 'Congés' });
  await api.revokeTransferDelegation({ portefeuilleId: 'p1', delegationId: 'd1' });
  assert.deepEqual(calls.map(call => call.name), [
    'pilotage_list_dossier_transfer_delegations',
    'pilotage_manage_dossier_transfer_delegation',
    'pilotage_manage_dossier_transfer_delegation',
  ]);
  assert.equal(calls[1].args.p_action, 'create');
  assert.equal(calls[2].args.p_action, 'revoke');
  const failing = createTransitionDelegationsApi({ rpc: async () => ({ data: null, error: new Error('RPC failed') }) });
  await assert.rejects(() => failing.listTransferDelegations('p1'), /RPC failed/);
});

test('les motifs et statuts de fin de mission sont partagés et conservent les motifs historiques', () => {
  assert.equal(MISSION_CLOSURE_REASONS.client_request, 'Demande du client');
  assert.equal(MISSION_DEPARTURE_CATEGORIES.client_dissatisfaction, 'Insatisfaction client');
  assert.equal(MISSION_DEPARTURE_CATEGORIES.cabinet_dissatisfaction, 'Insatisfaction du cabinet');
  assert.equal(MISSION_DEPARTURE_CATEGORIES.judicial_liquidation, 'Liquidation judiciaire');
  assert.equal(MISSION_DEPARTURE_CATEGORIES.novacab_initiative, 'Initiative cabinet');
  assert.equal(MISSION_CLOSURE_INITIATIVES.cabinet, 'Initiative cabinet');
  assert.equal(MISSION_CLOSURE_STATES.closed, 'Clôturée');
});
