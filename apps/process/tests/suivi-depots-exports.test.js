import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const page=fs.readFileSync(new URL('../src/bilans/SuiviBilansPage.jsx',import.meta.url),'utf8');
const main=fs.readFileSync(new URL('../src/main.jsx',import.meta.url),'utf8');
test('le suivi des bilans propose des exports Excel multi-onglets et PDF dédiés',()=>{
  for(const token of ['function exportExcel()','function exportPdf()','downloadBilanWorkbook','createBilanPdfHtml','Synthèse','Dossiers','Exercices','Par CDM','window.open','Export Excel','Export PDF']) assert.ok(page.includes(token),token);
});
test('les exports reprennent les filtres, statuts annuels, affectations et honoraires',()=>{
  for(const token of ['const dossiers=filtered','fmtYearStatus(getExercise(r.id,y))','paymentFor(r)','r.expert_name','r.cdm','r.collaborator_name','Bilan mensualisé','Date de sortie','Montant à prélever HT']) assert.ok(page.includes(token),token);
});
test('le menu Rapports est supprimé sans supprimer les autres passerelles',()=>{
  assert.doesNotMatch(main,/Rapports<\/span>/);
  assert.match(main,/active==='bilan'&&<SuiviBilansPage/);
  assert.match(main,/active==='administration'&&<AdministrationPage/);
});
