import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const main = read('../src/main.jsx');
const creation = read('../src/clients/ClientCreationPage.jsx');
const docs = read('../src/documentary/DocumentaryChecklistPage.jsx');
const integrations = read('../src/integrations/ApiIntegrationsPage.jsx');
const migration = read('../supabase/migrations/20270107_process_api_integrations.sql');
const hub = read('../src/administration/AdministrationHubPage.jsx');
const ebicsCss = read('../src/procedures/procedures.css');

test('un dossier nouvellement créé ouvre directement la checklist du dossier permanent', () => {
  assert.match(creation, /onOpenPermanentDocs/);
  assert.match(main, /onOpenPermanentDocs=\{id=>\{selectClient\(id\);go\('documentary',\{permanentOnly:true\}\);\}\}/);
  assert.match(docs, /permanentOnly = false/);
  assert.match(docs, /!permanentOnly&&.*Dossier annuel/);
  for (const key of ['kbis','statuts','cni_dirigeants','cni_associes']) assert.ok(docs.includes(key));
});

test('inventaire et départ collaborateur sont regroupés sous un seul menu', () => {
  assert.match(main, /Gestion des collaborateurs/);
  assert.match(main, /function CollaboratorsHub/);
  assert.match(main, /Inventaire & équipements/);
  assert.match(main, /Départ & restitution/);
  assert.doesNotMatch(main, /<span>Inventaire collaborateur<\/span>/);
});

test('les reprises et fins de mission sont renommées cycle de vie des dossiers', () => {
  assert.match(main, /title: 'Cycle de vie des dossiers'/);
  assert.match(main, /<h1>Cycle de vie des dossiers<\/h1>/);
});

test('l’espace applications distingue la liaison Novacab interne des connecteurs externes à développer', () => {
  for (const provider of ['MyUnisoft','Quadra / Cegid','JeDéclare.com']) assert.ok(integrations.includes(provider));
  assert.match(integrations, /Novacab Compta/);
  assert.match(integrations, /Connecté/);
  assert.match(integrations, /Edge Functions/);
  assert.match(integrations, /aucun échange automatique/);
});

test('l’écran de gestion des banques et la couverture EBICS ont un style dédié', () => {
  assert.match(hub, /adm-bank-management/);
  assert.match(ebicsCss, /refonte visuelle de la couverture et de la gestion des banques/);
  assert.match(ebicsCss, /proc-ebics-report-kpis/);
});
