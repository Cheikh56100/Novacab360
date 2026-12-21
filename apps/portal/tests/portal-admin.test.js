import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8');
const accessSource = await readFile(new URL('../src/access.js', import.meta.url), 'utf8');
const entitlementMigration = await readFile(new URL('../../../supabase/migrations/20261216223142_novacab_enforce_software_entitlement_lifecycle_20261216.sql', import.meta.url), 'utf8');
const catalogueMigration = await readFile(new URL('../../../supabase/migrations/20261216223127_novacab_platform_catalogue_launch_path_constraints_20261216.sql', import.meta.url), 'utf8');
test('les espaces de gestion du portail utilisent un composant de données au lieu du placeholder commun', () => {
  assert.match(source, /<PlatformAdminPage key=\{view\}/);
  assert.doesNotMatch(source, /Connexion aux données métier à finaliser/);
});
test('les interfaces de gestion sont raccordées aux tables multi-cabinets existantes', () => {
  for (const table of ['portefeuilles','novacab_platform_software','team','cabinet_subscriptions','clients','novacab_cabinet_software_access','activity_log','novacab_platform_settings']) assert.ok(source.includes(table), `table absente: ${table}`);
});
test('les invitations Auth ne sont pas simulées côté navigateur', () => {
  assert.match(source, /process_activate_invited_team_member/);
  assert.doesNotMatch(source, /supabase\.auth\.admin|inviteUserByEmail/);
});

test('la gestion des cabinets expose un statut actif/suspendu réellement persisté', () => {
  assert.match(source, /is_active,created_at/);
  assert.match(source, /update\('portefeuilles',\s*\{\s*id\s*:\s*r\.id\s*\},\s*\{\s*is_active\s*:\s*e\.target\.checked\s*\}/);
  assert.match(source, /platform-status-toggle/);
});

test('les formulaires d’invitation utilisent les Edge Functions serveur selon le périmètre', () => {
  assert.match(source, /novacab-platform-invite-team-member/);
  assert.match(source, /novacab-invite-team-member/);
  assert.match(source, /supabase\.functions\.invoke/);
  assert.match(source, /view==='rights'&&superAdmin/);
  assert.match(source, /view==='team'&&!superAdmin/);
});

test('la fonction d’invitation plateforme contrôle le Super Admin côté serveur et journalise l’opération', async () => {
  const { readFile } = await import('node:fs/promises');
  const fn = await readFile(new URL('../../../supabase/functions/novacab-platform-invite-team-member/index.ts', import.meta.url), 'utf8');
  assert.match(fn, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(fn, /Action réservée au Super Admin actif/);
  assert.match(fn, /invited_by_platform: true/);
  assert.match(fn, /process_platform_user_invitations/);
  assert.match(fn, /platform\.user\.invited/);
  assert.match(fn, /inviteUserByEmail/);
});


test('les droits individuels sont administrables uniquement dans les logiciels accordés au cabinet', () => {
  assert.match(source, /novacab_team_software_access/);
  assert.match(source, /grantIndividual/);
  assert.match(source, /cabinetGrants\.some/);
  assert.match(source, /non attribué au cabinet/);
});

test('le parcours d’invitation active le membre avant de retirer le marqueur Auth', () => {
  const activation = source.indexOf("supabase.rpc('process_activate_invited_team_member')");
  const cleanup = source.indexOf('invited_by_platform: false', activation);
  assert.ok(activation > -1 && cleanup > activation);
});

test('les abonnements sont consultables par leur cabinet mais modifiables uniquement par le Super Admin', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../../../supabase/migrations/20261216222024_novacab_subscription_mutations_superadmin_only_20261216.sql', import.meta.url), 'utf8');
  assert.match(migration, /for select to authenticated[\s\S]*is_super_admin\(\) or portefeuille_id = current_portefeuille_id\(\)/i);
  assert.match(migration, /for update to authenticated[\s\S]*using \(is_super_admin\(\)\)[\s\S]*with check \(is_super_admin\(\)\)/i);
  assert.match(migration, /for insert to authenticated[\s\S]*with check \(is_super_admin\(\)\)/i);
  assert.match(migration, /for delete to authenticated[\s\S]*using \(is_super_admin\(\)\)/i);
  assert.match(migration, /drop policy if exists novacab_all_cabinet_cabinet_subscriptions/);
});

test('le centre abonnements expose les licences cabinet sans activer les logiciels indisponibles', () => {
  assert.match(source, /view==='subscriptions' && superAdmin/);
  assert.match(source, /novacab_cabinet_software_access/);
  assert.match(source, /sw\.lifecycle_status==='available'/);
  assert.match(source, /disabled=\{saving\|\|!eligible\}/);
  assert.match(source, /Aucune opération de paiement n’est déclenchée/);
});

test('les cases de droits individuels affichent le droit effectif hérité du cabinet', () => {
  assert.match(source, /const effectiveAccess=eligible&&\(override\?override\.is_enabled===true:true\)/);
  assert.match(source, /!override\?' · hérité du cabinet'/);
  assert.match(source, /checked=\{effectiveAccess\}/);
  assert.match(source, /sw\.lifecycle_status==='available'/);
});

test('la politique RLS team sépare la lecture des écritures administratives', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../../../supabase/migrations/20261216223500_novacab_team_member_admin_write_scope_20261216.sql', import.meta.url), 'utf8');
  assert.match(migration, /drop policy if exists novacab_all_cabinet_team/i);
  assert.match(migration, /for select to authenticated[\s\S]*portefeuille_id = current_portefeuille_id\(\)/i);
  assert.match(migration, /for insert to authenticated[\s\S]*private\.novacab_is_cabinet_admin\(portefeuille_id\)/i);
  assert.match(migration, /for update to authenticated[\s\S]*using \(private\.novacab_is_cabinet_admin\(portefeuille_id\)\)[\s\S]*with check \(private\.novacab_is_cabinet_admin\(portefeuille_id\)\)/i);
  assert.match(migration, /for delete to authenticated[\s\S]*private\.novacab_is_cabinet_admin\(portefeuille_id\)/i);
});


test('les administrateurs de cabinet ne peuvent ni promouvoir Super Admin ni rattacher un compte Auth', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../../../supabase/migrations/20261216231000_novacab_team_admin_privilege_escalation_guard_20261216.sql', import.meta.url), 'utf8');
  assert.match(migration, /before insert or update on public\.team/i);
  assert.match(migration, /new\.auth_user_id is not null/i);
  assert.match(migration, /new\.auth_user_id is distinct from old\.auth_user_id/i);
  assert.match(migration, /new\.portefeuille_id is distinct from old\.portefeuille_id/i);
  assert.match(migration, /lower\(coalesce\(new\.role, ''\)\) = 'super_admin'/i);
  assert.match(migration, /unnest\(coalesce\(new\.roles/i);
  assert.match(migration, /auth\.role\(\) = 'service_role'/i);
});

test('la policy team conserve les droits plateforme au Super Admin sans déléguer ce rôle au cabinet', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../../../supabase/migrations/20261216231100_novacab_team_admin_superadmin_update_policy_fix_20261216.sql', import.meta.url), 'utf8');
  assert.match(migration, /private\.novacab_is_super_admin\(\)[\s\S]*or \([\s\S]*role, ''\)\) <> 'super_admin'/i);
  assert.match(migration, /not exists \(select 1 from unnest\(coalesce\(roles/i);
});

test('les abonnements signalent les cabinets sans offre et utilisent les statuts PostgreSQL autorisés', () => {
  const app = source;
  assert.match(app, /_subscription_missing/);
  assert.match(app, /Non configuré/);
  assert.match(app, /value="cancelled"/);
  assert.match(app, /value="expired"/);
  assert.doesNotMatch(app, /value="canceled"|value="paused"/);
});

test('Compta et Process sont conditionnés aux licences logicielles effectives du cabinet', () => {
  const app = source;
  const access = accessSource;
  assert.match(app, /'novacab-compta', 'novacab-process'/);
  assert.match(app, /novacab_cabinet_software_access_software_slug_fkey/);
  assert.match(app, /novacab_team_software_access_software_slug_fkey/);
  assert.match(access, /entitlements\.compta === true/);
  assert.match(access, /entitlements\.process === true/);
});

test('le catalogue exige une route interne avant de rendre un logiciel disponible', () => {
  const app = source;
  assert.match(app, /Un logiciel disponible doit disposer d’un chemin de lancement interne/);
  assert.match(app, /path\.startsWith\('\/'\) \|\| path\.startsWith\('\/\/'\)/);
  const migration = entitlementMigration;
  assert.match(migration, /novacab_guard_software_entitlement_lifecycle/);
  assert.match(migration, /lifecycle_status = 'available'/);
  assert.match(catalogueMigration, /novacab_platform_software_available_requires_path_check/);
});

test('les politiques RLS optimisent les fonctions de session sans modifier leur périmètre', async () => {
  const migration = await readFile(new URL('../../../supabase/migrations/20261216230013_novacab_rls_initplan_policy_performance_20261216.sql', import.meta.url), 'utf8');
  assert.match(migration, /create policy novacab_cabinet_meetings_read[\s\S]*?\(select auth\.uid\(\)\)/i);
  assert.match(migration, /create policy novacab_cabinet_resources_manage[\s\S]*?for all to authenticated/i);
  assert.match(migration, /create policy tax_audit_reports_insert_scope[\s\S]*?created_by = \(select auth\.uid\(\)\)/i);
  assert.equal((migration.match(/drop policy if exists/g) || []).length, 7);
});
