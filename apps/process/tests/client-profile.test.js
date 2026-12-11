import test from 'node:test';
import assert from 'node:assert/strict';
import { completeness, mapSearchResult, mergeEnrichment, normalizeLegalForm } from '../src/clients/clientProfile.js';

test('complétude de la fiche reste comprise entre 0 et 100', () => {
  assert.equal(completeness({}, {}), 0);
  assert.ok(completeness({ legal: { legal_form: 'SAS', capital: '1000', head_office: '1 rue', postal_code: '75001', city: 'Paris' }, activity: { main_activity: 'Conseil' }, contacts: [{}], leaders: [{}], relationship: { owner: 'A', status: 'active' } }, { nom: 'ACME', siren: '123', siret: '123' }) <= 100);
});
test('mapping de la recherche publique extrait siège et identification', () => {
  const x = mapSearchResult({ nom_complet: 'ACME SAS', siren: '123456789', nature_juridique: '5710', activite_principale: '62.02A', siege: { siret: '12345678900011', libelle_commune: 'Lyon', code_postal: '69001' } });
  assert.equal(x.legal_name, 'ACME SAS'); assert.equal(x.siret, '12345678900011'); assert.equal(x.city, 'Lyon'); assert.equal(x.legal_form, 'Société par actions simplifiée (SAS)');
});
test('enrichissement ne remplace pas les valeurs manuelles et remonte les conflits', () => {
  const x = mergeEnrichment({ legal_name: 'Nom validé' }, { legal_name: 'Nom source', siren: '123' });
  assert.equal(x.merged.legal_name, 'Nom validé'); assert.equal(x.merged.siren, '123'); assert.equal(x.conflicts.length, 1);
});

test('migration fiche client conserve public.clients et cloisonne les données par portefeuille', async () => {
  const { readFile } = await import('node:fs/promises');
  const sql = await readFile(new URL('../supabase/migrations/20261120_pilotage_client_profiles.sql', import.meta.url), 'utf8');
  assert.match(sql, /alter table public\.pilotage_client_profiles enable row level security/i);
  assert.match(sql, /t\.portefeuille_id=pilotage_client_profiles\.portefeuille_id/i);
  assert.match(sql, /c\.id::text=pilotage_client_profiles\.client_id/i);
  assert.match(sql, /create policy pilotage_client_docs_storage_read/i);
  assert.doesNotMatch(sql, /alter table public\.clients/i);
  assert.doesNotMatch(sql, /drop table/i);
});

test('la forme juridique issue de Sirene est convertie en libellé et jamais affichée comme code brut', () => {
  assert.equal(normalizeLegalForm('5710'), 'Société par actions simplifiée (SAS)');
  assert.equal(normalizeLegalForm('5499'), 'Autre société à responsabilité limitée');
  assert.equal(normalizeLegalForm('5410'), 'SARL nationale');
  assert.equal(normalizeLegalForm('5498'), '');
  assert.equal(normalizeLegalForm('5720'), '');
  assert.equal(normalizeLegalForm('6540'), 'Société civile immobilière (SCI)');
  assert.equal(normalizeLegalForm('9999'), '');
  assert.equal(mapSearchResult({ nature_juridique: '5710', libelle_nature_juridique: 'SAS' }).legal_form, 'SAS');
  assert.equal(mapSearchResult({ nature_juridique: '5499', libelle_nature_juridique: 'SARL (autre)' }).legal_form, 'SARL (autre)');
  assert.equal(mapSearchResult({ nature_juridique: '5720' }).legal_form, '');
});

test('complétude identique avec les anciennes données clients et ignore les valeurs indicatives', () => {
  const client = { nom: 'AC INVEST', siren: '925320210', raw_data: { formeJuridique: 'SAS', taxRegime: 'À renseigner', tvaRegime: 'Auto-détection' } };
  const profile = { legal: { legal_form: 'SAS', tax_imposition: 'À renseigner' }, activity: {}, contacts: [{}], leaders: [{}] };
  assert.equal(completeness(profile, client), 9);
  assert.equal(completeness(profile, client), completeness(profile, client));
});

test('activité issue du code APE : libellé officiel si disponible, sinon mention à vérifier', () => {
  const codedOnly = mapSearchResult({ activite_principale: '62.02A' });
  assert.equal(codedOnly.naf_code, '62.02A');
  assert.equal(codedOnly.main_activity, '');
  assert.equal(codedOnly.naf_label, '');
  const official = mapSearchResult({ activite_principale: '62.02A', libelle_activite_principale: 'Conseil en systèmes et logiciels informatiques' });
  assert.equal(official.main_activity, 'Conseil en systèmes et logiciels informatiques');
  assert.equal(completeness({ activity: { main_activity: '', naf_code: '62.02A' } }, {}), 3);
});
