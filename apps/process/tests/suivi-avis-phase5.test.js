import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const page = await readFile(new URL('../src/tax-notices/SuiviAvisPage.jsx', import.meta.url), 'utf8');
const migration = await readFile(new URL('../../../supabase/migrations/20261211160000_novacab_suivi_avis_workflow.sql', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/tax-notices/suivi-avis.css', import.meta.url), 'utf8');
const notificationsMigration = await readFile(new URL('../../../supabase/migrations/20261211170000_novacab_suivi_avis_assignment_notifications.sql', import.meta.url), 'utf8');

test('phase 5 ajoute le suivi opérationnel et conserve les trois onglets', () => {
  assert.match(page, /novacab_tax_notice_work_items/);
  assert.match(page, /Actions, affectations et commentaires/);
  assert.match(page, /Vue d'ensemble/);
  assert.match(page, />Dossiers/);
  assert.match(page, />Imports/);
  assert.equal((page.match(/className="tax-notices-tabs"/g) || []).length, 1);
});

test('les écritures passent par les deux RPC et non par des insertions directes', () => {
  assert.match(page, /rpc\('pilotage_upsert_tax_notice_work_item'/);
  assert.match(page, /rpc\('pilotage_add_tax_notice_work_comment'/);
  assert.doesNotMatch(page, /from\('novacab_tax_notice_work_items'\)\.insert/);
  assert.doesNotMatch(page, /from\('novacab_tax_notice_work_comments'\)\.insert/);
});

test('migration active RLS, lecture par dossier et révocation des écritures directes', () => {
  assert.match(migration, /ENABLE ROW LEVEL SECURITY/g);
  assert.match(migration, /pilotage_can_access_client_data/g);
  assert.match(migration, /REVOKE ALL ON public\.novacab_tax_notice_work_items, public\.novacab_tax_notice_work_comments FROM PUBLIC, anon, authenticated/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.pilotage_upsert_tax_notice_work_item/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.pilotage_add_tax_notice_work_comment/);
});

test('affectation réservée aux profils portefeuille et limitée aux collaborateurs actifs', () => {
  assert.match(migration, /current_user_full_dossier_scope\(\)/);
  assert.match(migration, /FROM public\.team t WHERE t\.auth_user_id=p_assigned_to AND t\.portefeuille_id=v_portfolio/);
  assert.match(migration, /lower\(coalesce\(t\.statut,'actif'\)\)='actif'/);
});

test('les commentaires sont horodatés et les statuts sont contrôlés', () => {
  assert.match(migration, /created_at timestamptz NOT NULL DEFAULT now\(\)/);
  assert.match(migration, /'a_traiter','en_cours','en_attente','terminee'/);
  assert.match(styles, /tax-notices-workflow/);
});

test('les actions restent liées au dossier client/SIREN et survivent aux nouveaux imports', () => {
  assert.match(migration, /client_id text NOT NULL REFERENCES public\.clients\(id\)/);
  assert.match(migration, /siren text NOT NULL CHECK/);
  assert.doesNotMatch(migration, /record_id uuid NOT NULL REFERENCES public\.novacab_tax_notice_records/);
  assert.match(page, /\.eq\('portefeuille_id', String\(portefeuilleId\)\)/);
});

test('pilotage transverse : mes actions, retards, non affectées et statuts', () => {
  assert.match(page, /Mes actions \/ Pilotage/);
  assert.match(page, /workStats\.overdue/);
  assert.match(page, /workStats\.unassigned/);
  assert.match(page, /workFilter === 'mine'/);
  assert.match(page, /workFilter === 'overdue'/);
  assert.match(page, /workFilter === 'unassigned'/);
  assert.match(page, /novacab_tax_notice_work_items', filter: `portefeuille_id=eq\./);
});

test('répertoire dossiers : responsable, statut, filtres, tri et pagination', () => {
  assert.match(page, /Responsable/);
  assert.match(page, /getDossierResponsible\(row\)/);
  assert.match(page, /Statut traitement/);
  assert.match(page, /responsibleFilter/);
  assert.match(page, /debtFilter/);
  assert.match(page, /Trier les dossiers/);
  assert.match(page, /tax-notices-pagination/);
  assert.match(page, /pageSize = 20/);
});

test('la fiche et le calendrier sont repliables pour éviter une page interminable', () => {
  assert.match(page, /tax-notices-detail-disclosure/);
  assert.match(page, /<details className="tax-notices-calendar">/);
});

test('la feuille de style Suivi Avis utilise les tokens NOVACAB sans couleurs hexadécimales en dur', () => {
  assert.match(styles, /var\(--nc-brand-700\)/);
  assert.match(styles, /var\(--nc-border\)/);
  assert.doesNotMatch(styles, /#[0-9a-fA-F]{3,8}\b/);
});

test('les affectations produisent une notification personnelle et le Realtime ne publie pas les avis détaillés', () => {
  assert.match(notificationsMigration, /process_admin_notifications/);
  assert.match(notificationsMigration, /tax_notice\.action_assigned/);
  assert.match(notificationsMigration, /NEW\.assigned_to IS DISTINCT FROM NEW\.updated_by/);
  assert.match(notificationsMigration, /ALTER PUBLICATION supabase_realtime ADD TABLE public\.novacab_tax_notice_work_items/);
  assert.doesNotMatch(notificationsMigration, /ADD TABLE public\.novacab_tax_notice_work_comments/);
  assert.match(page, /table: 'process_admin_notifications'/);
  assert.match(page, /table: 'novacab_tax_notice_work_items'/);
});
