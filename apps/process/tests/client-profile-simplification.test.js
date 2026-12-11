import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const page = fs.readFileSync(path.join(root, 'src/clients/ClientProfilePage.jsx'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src/clients/client-profile.css'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

test('fiche client : identification juridique allégée et établissements secondaires retirés de l’interface', () => {
  assert.match(page, /const LEGAL_ID_FIELDS =/);
  assert.match(page, /const LEGAL_ADDRESS_FIELDS =/);
  assert.doesNotMatch(page, /\['trade_name','Nom commercial'\]|\['acronym','Sigle'\]|\['vat_number','TVA intracommunautaire'\]|\['rcs_number','Numéro RCS'\]|\['registry_city','Ville du greffe'\]|\['rm_number','Numéro RM'\]|\['registration_date','Date d’immatriculation'\]|\['fiscal_year_end','Clôture de l’exercice'\]|\['company_duration','Durée de la société'\]/);
  assert.doesNotMatch(page, /title="Établissements secondaires"|title="Etablissements secondaires"/);
  assert.match(page, /visibleLegalKeys/);
});

test('fiche AXE-EXPERTS : nouvelle présentation en cartes responsive et exports conservés', () => {
  assert.match(page, /knowledge-cover/);
  assert.match(page, /knowledge-grid/);
  assert.match(page, /knowledge-identity-grid/);
  assert.match(page, /generateKnowledgeDocument\('pdf'\)/);
  assert.match(page, /generateKnowledgeDocument\('docx'\)/);
  assert.match(page, /generateKnowledgeDocument\('xlsx'\)/);
  assert.match(css, /\.knowledge-cover/);
  assert.match(css, /\.knowledge-grid/);
  assert.equal(pkg.version, '0.6.341');
});


test('fiche client : activité et positionnement retirée, NAF déplacé et onglet renommé', () => {
  assert.match(page, /\['naf_code','Code NAF \/ APE'\]/);
  assert.doesNotMatch(page, /Section title="Activité et positionnement"/);
  assert.match(page, /\['documents','Fiche client',FileText\]/);
  assert.match(page, /visibleLegalKeys=new Set\(\[[^\]]*'naf_code'/);
  assert.doesNotMatch(page, /activityKeys=\['naf_code'/);
});
