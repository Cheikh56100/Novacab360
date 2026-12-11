import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const page = await readFile(new URL('../src/tax-notices/SuiviAvisPage.jsx', import.meta.url), 'utf8');
const migration = await readFile(new URL('../../../supabase/migrations/20261211003500_novacab360_suivi_avis_persistence.sql', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/tax-notices/suivi-avis.css', import.meta.url), 'utf8');

test('Suivi Avis restaure le dernier import depuis Supabase et utilise la RPC sécurisée pour importer', () => {
  assert.match(page, /from\('novacab_tax_notice_imports'\)/);
  assert.match(page, /from\('novacab_tax_notice_records'\)/);
  assert.match(page, /rpc\('pilotage_import_tax_notices'/);
  assert.match(page, /fingerprintTaxNoticeExport/);
});

test('Suivi Avis indique clairement que Supabase est interne et qu’aucune API fiscale externe n’est utilisée', () => {
  assert.match(page, /Aucune API fiscale externe/);
  assert.match(page, /accès limité aux dossiers autorisés/);
});

test('migration Suivi Avis active RLS et réserve les écritures à la RPC', () => {
  assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /pilotage_can_access_client_data/);
  assert.match(migration, /SECURITY DEFINER/);
  assert.match(migration, /REVOKE ALL ON public\.novacab_tax_notice_records FROM PUBLIC, anon, authenticated/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.pilotage_import_tax_notices/);
});

test('migration Suivi Avis refuse les doublons SIREN ambigus pour les collaborateurs', () => {
  assert.match(migration, /v_match_count = 1/);
  assert.match(migration, /ELSIF NOT v_is_full_scope/);
  assert.match(migration, /source_fingerprint/);
});

test('Suivi Avis expose la fiche détaillée, les filtres fiscaux et les alertes temps réel', () => {
  assert.match(page, /setSelectedSiren/);
  assert.match(page, /tax-notices-detail/);
  assert.match(page, /yearFilter/);
  assert.match(page, /taxFilter/);
  assert.match(page, /postgres_changes/);
  assert.match(page, /novacab_tax_notice_imports/);
});

test('Les alertes temps réel ne publient que les métadonnées des imports, jamais les avis détaillés', async () => {
  const realtime = await readFile(new URL('../../../supabase/migrations/20261211010000_novacab_suivi_avis_realtime.sql', import.meta.url), 'utf8');
  assert.match(realtime, /ALTER PUBLICATION supabase_realtime ADD TABLE public\.novacab_tax_notice_imports/);
  assert.doesNotMatch(realtime, /ADD TABLE public\.novacab_tax_notice_records/);
});

test('phase 1 : navigation limitée à trois onglets et indicateurs du tableau de bord cliquables', () => {
  assert.match(page, /Vue d'ensemble/);
  assert.match(page, />Dossiers/);
  assert.match(page, />Imports/);
  assert.match(page, /tax-notices-tabs/);
  assert.match(page, /setActiveTab\('dossiers'\)/);
  assert.match(page, /setFilter\('urgent'\)/);
  assert.match(page, /setFilter\('unpaid'\)/);
  assert.match(page, /setFilter\('unmatched'\)/);
  assert.match(styles, /--nc-brand-500/);
});
