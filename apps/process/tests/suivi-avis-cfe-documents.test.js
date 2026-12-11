import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const page = await readFile(new URL('../src/tax-notices/SuiviAvisPage.jsx', import.meta.url), 'utf8');
const migration = await readFile(new URL('../../../supabase/migrations/20261211180000_novacab_suivi_avis_cfe_pdfs.sql', import.meta.url), 'utf8');
const extensionExport = await readFile(new URL('../../../extensions/suivi-avis/lib/export.js', import.meta.url), 'utf8');
const extensionApp = await readFile(new URL('../../../extensions/suivi-avis/app.js', import.meta.url), 'utf8');

test('la vue CFE filtre les dossiers sur les avis CFE et les créances explicitement CFE', () => {
  assert.match(page, /taxFilter === 'CFE'.*row\.creances/s);
  assert.match(page, /Créances CFE uniquement/);
  assert.match(page, /Aucune créance identifiée comme CFE/);
});

test('les AMR non typés ne sont pas assimilés à des créances CFE', () => {
  assert.match(page, /AMR masqué\(s\).*la source ne précise pas leur rattachement à la CFE/);
});

test('l’extension joint les PDF CFE locaux au JSON sans joindre les autres taxes', () => {
  assert.match(extensionExport, /buildWithCfePdfs/);
  assert.match(extensionExport, /includes\('CFE'\)/);
  assert.match(extensionApp, /ACX\.buildWithCfePdfs/);
});

test('les PDF sont stockés dans un bucket privé et soumis au périmètre dossier RLS', () => {
  assert.match(migration, /public = false/);
  assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /pilotage_can_access_client_id/);
  assert.match(migration, /bucket_id = 'novacab-tax-notice-pdfs'/);
  assert.match(migration, /REVOKE ALL ON public\.novacab_tax_notice_documents FROM PUBLIC, anon, authenticated/);
});

test('la fiche fiscale permet de créer une URL signée temporaire pour le PDF', () => {
  assert.match(page, /novacab_tax_notice_documents'\)\.select\('id'\)\.limit\(1\)/);
  assert.match(page, /Aucun import fiscal n’a été créé/);
  assert.match(page, /createSignedUrl\(documentRow\.object_path, 60\)/);
  assert.match(page, /Consulter le PDF CFE/);
});
