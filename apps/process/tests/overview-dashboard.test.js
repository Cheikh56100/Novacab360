import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const main=fs.readFileSync(new URL('../src/main.jsx',import.meta.url),'utf8');
const styles=fs.readFileSync(new URL('../src/styles.css',import.meta.url),'utf8');
test('la vue d’ensemble présente les indicateurs portefeuille et qualité du référentiel',()=>{
  for(const label of ['Dossiers actifs','Hors portefeuille actif','Dossiers archivés','Affectations à vérifier','Forme juridique non renseignée','Date de clôture absente','État des dossiers','Dossiers récemment créés']) assert.ok(main.includes(label),`label absent: ${label}`);
});
test('la vue d’ensemble propose des accès aux modules existants et conserve le diagnostic technique',()=>{
  for(const id of ["onNavigate('strategic')","onNavigate('bilan')","onNavigate('administration')","onNavigate('clients')",'Diagnostic de synchronisation Novacab']) assert.ok(main.includes(id),`élément absent: ${id}`);
});
test('la refonte possède des styles adaptatifs en mode clair uniquement',()=>{
  assert.ok(styles.includes('.overview-kpis')&&styles.includes('@media(max-width:650px)'));
});
