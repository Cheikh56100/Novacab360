import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Simulation hors ligne des règles métier décrites par la migration.
// Ces tests ne remplacent pas une exécution PostgreSQL/RLS.
const DEFAULT_APPROVER_ROLES = ['expert', 'associe', 'admin', 'super_admin'];

function recipientsForSubmission({ team, questionnaire, settings }) {
  const allowedRoles = settings?.approver_roles ?? DEFAULT_APPROVER_ROLES;
  const allowSelf = settings?.allow_self_approval ?? false;
  return [...new Set(team
    .filter((member) => member.portefeuille_id === questionnaire.portefeuille_id)
    .filter((member) => member.auth_user_id)
    .filter((member) => [member.role, ...(member.roles ?? [])].filter(Boolean)
      .some((role) => allowedRoles.includes(role)))
    .filter((member) => allowSelf || ![
      questionnaire.created_by_user_id,
      questionnaire.submitted_by_user_id,
    ].includes(member.auth_user_id))
    .map((member) => member.auth_user_id))];
}

const questionnaire = {
  portefeuille_id: 'cabinet-A',
  created_by_user_id: 'user-createur',
  submitted_by_user_id: 'user-createur',
};
const team = [
  { auth_user_id: 'user-createur', portefeuille_id: 'cabinet-A', role: 'expert', roles: [] },
  { auth_user_id: 'user-valideur', portefeuille_id: 'cabinet-A', role: 'collaborateur', roles: ['associe'] },
  { auth_user_id: 'user-collaborateur', portefeuille_id: 'cabinet-A', role: 'collaborateur', roles: [] },
  { auth_user_id: 'user-autre-cabinet', portefeuille_id: 'cabinet-B', role: 'admin', roles: [] },
];

test('soumission : seul le valideur éligible du même portefeuille est notifié', () => {
  assert.deepEqual(recipientsForSubmission({ team, questionnaire, settings: null }), ['user-valideur']);
});

test('quatre yeux : créateur/soumissionnaire exclu des destinataires', () => {
  const recipients = recipientsForSubmission({ team, questionnaire, settings: { approver_roles: ['expert', 'associe'], allow_self_approval: false } });
  assert.equal(recipients.includes('user-createur'), false);
  assert.deepEqual(recipients, ['user-valideur']);
});

test('auto-validation explicitement autorisée : le créateur valideur peut recevoir la notification', () => {
  const recipients = recipientsForSubmission({ team, questionnaire, settings: { approver_roles: ['expert', 'associe'], allow_self_approval: true } });
  assert.deepEqual(recipients, ['user-createur', 'user-valideur']);
});

test('rôle secondaire dans roles : le membre est reconnu comme valideur', () => {
  const recipients = recipientsForSubmission({ team, questionnaire, settings: { approver_roles: ['associe'], allow_self_approval: false } });
  assert.deepEqual(recipients, ['user-valideur']);
});

test('isolation : aucun membre d’un autre portefeuille ne reçoit la notification', () => {
  const recipients = recipientsForSubmission({ team, questionnaire, settings: { approver_roles: ['admin'], allow_self_approval: true } });
  assert.deepEqual(recipients, []);
});

test('doublons de lignes équipe : un utilisateur ne reçoit qu’une notification dans la simulation', () => {
  const duplicatedTeam = [...team, { ...team[1], role: 'associe', roles: [] }];
  const recipients = recipientsForSubmission({ team: duplicatedTeam, questionnaire, settings: null });
  assert.deepEqual(recipients, ['user-valideur']);
});

test('migration : les événements attendus sont couverts et les écritures navigateur sont révoquées', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261114_pilotage_lcbft_notifications.sql', import.meta.url), 'utf8');
  for (const event of ['SUBMITTED', 'REJECTED', 'VALIDATED', 'REVISION_STARTED']) assert.match(sql, new RegExp(`'${event}'`));
  assert.match(sql, /revoke all on public\.lcbft_notifications from anon, authenticated/i);
  assert.match(sql, /grant update \(read_at\) on public\.lcbft_notifications to authenticated/i);
});
