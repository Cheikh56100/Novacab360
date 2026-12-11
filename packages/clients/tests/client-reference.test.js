import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLIENT_ASSIGNMENT_SLOTS, normalizeClientContact, normalizeClientLeader,
  normalizeClientAssignments, normalizeClientStatus, normalizeClientReference,
  buildClientProfilePatch,
} from '../src/clientReference.js';
import {
  isArchivedNovacabClient, isActiveNovacabClient, isInactiveNovacabClient,
  isExcludedFromCabinetBudget, isTrashedNovacabClient,
  isOperationalNovacabClient, filterOperationalNovacabClients,
  novacabClientStatusLabel,
} from '../src/clientStatus.js';

test('réunit identité juridique et activité depuis les données structurées et historiques', () => {
  const row = normalizeClientReference({ id: 12, portefeuille_id: 7, nom: 'ACME', siren: '123 456 789', data: {
    siret: '12345678900011', formeJuridique: 'SAS', codeApe: '62.01Z', adresse: '10 rue Exemple',
    statutDossier: 'actif', collaborateur_id: 'm1', collab: 'Camille',
  } }, { id: 'p1', legal: { city: 'Paris' }, activity: { naf_label: 'Programmation informatique' } });
  assert.equal(row.identity.name, 'ACME');
  assert.equal(row.identity.siren, '123456789');
  assert.equal(row.identity.siret, '12345678900011');
  assert.equal(row.identity.legalForm, 'SAS');
  assert.equal(row.identity.apeNaf, '62.01Z');
  assert.equal(row.identity.nafActivity, 'Programmation informatique');
  assert.equal(row.identity.city, 'Paris');
  assert.equal(row.assignments.collaborateur_id.memberId, 'm1');
  assert.equal(row.assignments.collaborateur_id.memberName, 'Camille');
});

test('normalise contacts et dirigeants sans perdre les rôles et coordonnées', () => {
  assert.deepEqual(normalizeClientContact({ nom: ' A. Martin ', fonction: 'Gérant', mail: 'TEST@EXAMPLE.FR', telephone: '0102030405', principal: true }), {
    id: '', type: 'Gérant', name: 'A. Martin', role: 'Gérant', email: 'test@example.fr', phone: '0102030405', isPrimary: true, source: '',
  });
  assert.deepEqual(normalizeClientLeader({ nom: 'A. Martin', qualite: 'Président', date_debut: '2024-01-01' }), {
    id: '', name: 'A. Martin', role: 'Président', email: '', phone: '', startDate: '2024-01-01', endDate: '', source: '',
  });
});

test('centralise les quatre affectations et conserve les alias historiques', () => {
  assert.equal(CLIENT_ASSIGNMENT_SLOTS.length, 4);
  const result = normalizeClientAssignments({ collaborateur_id: 1, collaborateurAssistantId: 2, chefMission_id: 3, directeurMission_id: 4 });
  assert.deepEqual(result, {
    collaborateur_id: { memberId: '1', memberName: '' },
    collaborateurAssistant_id: { memberId: '2', memberName: '' },
    chefMission_id: { memberId: '3', memberName: '' },
    directeurMission_id: { memberId: '4', memberName: '' },
  });
});

test('distingue actif, inactif, transféré, archivé et corbeille', () => {
  assert.equal(normalizeClientStatus({ statut_dossier: 'inactif' }).isInactive, true);
  assert.equal(normalizeClientStatus({ statut_dossier: 'transféré' }).isTransferred, true);
  assert.equal(normalizeClientStatus({ archive_dossier: { date: '2026-01-01' } }).isArchived, true);
  assert.equal(normalizeClientStatus({ corbeille_dossier: true }).isTrashed, true);
  assert.equal(novacabClientStatusLabel('en_transfert'), 'Transféré');
  assert.equal(novacabClientStatusLabel('fermé'), 'Fermé');
  assert.equal(normalizeClientStatus({ statut_dossier: 'suspendu' }).isInactive, false, 'préserve le statut distinct suspendu');
  assert.equal(isActiveNovacabClient({ statutDossier: 'actif' }), true);
  assert.equal(isArchivedNovacabClient({ archiveDossier: { date: '2026-01-01' } }), true);
  assert.equal(isInactiveNovacabClient({ statutDossier: 'inactif' }), true);
  assert.equal(isExcludedFromCabinetBudget({ statutDossier: 'transféré' }), true);
  assert.equal(isTrashedNovacabClient({ corbeilleDossier: true }), true);
  assert.equal(isOperationalNovacabClient({ corbeilleDossier: true }), true, 'préserve la règle historique : la corbeille est un filtre distinct');
  assert.equal(filterOperationalNovacabClients([{ statutDossier: 'actif' }, { statutDossier: 'archivé' }]).length, 1);
});

test('construit un patch strict de fiche client sans accepter de champs arbitraires', () => {
  assert.deepEqual(buildClientProfilePatch({ contacts: [{ name: 'A' }], leaders: [] }), { contacts: [{ name: 'A' }], leaders: [] });
  assert.throws(() => buildClientProfilePatch({ contacts: {} }), /doit être une liste/);
  assert.throws(() => buildClientProfilePatch({ id: 'forged' }), /Aucune donnée/);
});

test('la migration de journalisation est append-only et protégée par le périmètre client', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../../../supabase/migrations/20270210100000_novacab_client_reference_history.sql', import.meta.url), 'utf8');
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /pilotage_can_access_client_id\(portefeuille_id, client_id\)/);
  assert.match(migration, /revoke all on public\.pilotage_client_reference_history from public, anon, authenticated/i);
  assert.match(migration, /after update of data on public\.clients/i);
  assert.match(migration, /after update of legal, activity, leaders, shareholders, beneficial_owners, contacts/i);
  assert.match(migration, /changed_by_name|actor_name/);
});
