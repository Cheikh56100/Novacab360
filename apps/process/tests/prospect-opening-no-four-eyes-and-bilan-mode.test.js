import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync('src/clients/ClientCreationPage.jsx','utf8');
const profile = fs.readFileSync('src/clients/ClientProfilePage.jsx','utf8');
const migration = fs.readFileSync('supabase/migrations/20261126_remove_prospect_four_eyes_add_bilan_periodicity.sql','utf8');

test('un membre actif peut créer directement le dossier dont il a préparé le prospect',()=>{
  assert.match(page,/api\.requestClientOpening\(id, openingNote\)/);
  assert.match(page,/api\.createClientFromProspect\(id\)/);
  assert.doesNotMatch(page,/Approuver et créer le dossier Novacab|pendingApprovals|Demandes d’ouverture à valider/);
  assert.match(migration,/if not found then raise exception 'Membre Novacab actif introuvable'/);
  assert.match(migration,/Accès au portefeuille refusé/);
  assert.doesNotMatch(migration,/Vous ne pouvez pas approuver|v_prospect\.created_by_user_id=auth\.uid\(\)/i);
  assert.doesNotMatch(migration,/update public\.ldm_settings|allow_self_approval\s*=/i);
});

test('la fiche client permet une saisie mensuelle ou annuelle du bilan avec rapprochement des totaux',()=>{
  assert.match(profile,/bilan_ag_mode/);
  assert.match(profile,/option value="Mensuel"/);
  assert.match(profile,/option value="Annuel"/);
  assert.match(profile,/bilan_ag_monthly_ht/);
  assert.match(profile,/bilan_ag_ht/);
  assert.match(profile,/total_accounting_monthly_ht/);
  assert.match(profile,/annual_total_ht/);
});


test('le mode de facturation est choisi explicitement avant la synchronisation initiale du budget',()=>{
  const api = fs.readFileSync('../../packages/clients/src/clientCreationRepository.js','utf8');
  const sharedProspects = fs.readFileSync('../../packages/clients/src/clientProspects.js','utf8');
  assert.match(page,/Mode de facturation des honoraires/);
  assert.match(page,/form\.billingMode/);
  assert.match(page,/Précisez le mode de facturation des honoraires/);
  assert.match(api,/buildProspectRow\(data, \{ includeBillingMode,/);
  assert.match(sharedProspects,/row\.billing_mode = \['Mensuel', 'Annuel'\]\.includes\(data\.billingMode\)/);
  assert.match(sharedProspects,/if \(includeBillingMode\) mapped\.billingMode = r\.billing_mode/);
});
