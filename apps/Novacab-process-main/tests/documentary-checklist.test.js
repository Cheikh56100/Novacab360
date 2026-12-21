import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page=fs.readFileSync(new URL('../src/documentary/DocumentaryChecklistPage.jsx',import.meta.url),'utf8');
const app=fs.readFileSync(new URL('../src/main.jsx',import.meta.url),'utf8');
const sql=fs.readFileSync(new URL('../MIGRATION-0.6.193-DOSSIER-DOCUMENTAIRE.sql',import.meta.url),'utf8');

test('la passerelle documentaire est accessible depuis le menu et la fiche client',()=>{
  assert.match(app,/active==='documentary'&&<DocumentaryChecklistPage/);
  assert.match(app,/go\('documentary'\)/);
  assert.match(page,/Dossier permanent/);
  assert.match(page,/Dossier annuel/);
});

test('les checklists reprennent les éléments permanents et annuels demandés',()=>{
  for(const label of ['KBIS','STATUTS','CNI DIRIGEANTS','CNI ASSOCIÉS','ACCEPTATION DE LA MISSION','LETTRE DE MISSION À JOUR','FICHE CLIENT','DOSSIER DE TRAVAIL BILAN / DA','NOTE DE SYNTHÈSE','ATTESTATION SUR LES COMPTES ANNUELS','FICHIER DE SUIVI DES DÉCLARATIONS FISCALES ET SOCIALES','COURRIERS DE RELANCES CLIENTS','KPI CLIENTS : CA / SR / CF / PROJETÉ','AGO']) assert.ok(page.includes(label),`élément manquant : ${label}`);
});

test('le collaborateur peut renseigner lui-même les contrôles sans approbation finale du chef de mission',()=>{
  assert.match(page,/saveItem\(key,label/);
  assert.match(page,/Cocher \$\{label\} comme conforme/);
  assert.doesNotMatch(page,/validation finale du chef de mission|approbation du chef de mission/i);
  assert.match(sql,/documentary_checklist_audit_fn/);
});

test('la migration protège les données par portefeuille et conserve un historique',()=>{
  assert.match(sql,/enable row level security/i);
  assert.match(sql,/current_portefeuille_id\(\)/);
  assert.match(sql,/documentary_checklist_history/);
  assert.match(sql,/public = false/);
});

test('les exports PDF et Excel existent pour client et portefeuille',()=>{
  assert.match(page,/exportClientPdf/);
  assert.match(page,/exportExcel/);
  assert.match(page,/exportTeamReport\('pdf'\)/);
  assert.match(page,/exportTeamReport\('excel'\)/);
});
