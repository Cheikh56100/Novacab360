import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../src/revision/RevisionPage.jsx',import.meta.url),'utf8');

test('la révision affiche les quatre cadres de statut du portefeuille',()=>{
  for(const label of ['Dossiers actifs','Dossiers inactifs','Dossiers en transfert','Dossiers archivés']) assert.ok(source.includes(`label:'${label}'`));
});
test('les quatre cadres filtrent le tableau de révision et affichent le nombre de dossiers',()=>{
  assert.ok(source.includes('setPortfolioStatus(card.id)'));
  assert.ok(source.includes('const statusClients = portfolioStatus===\'archive\'?archivedClients:portfolioStatus===\'inactif\'?inactiveClients:portfolioStatus===\'transfert\'?transferClients:activeClientsList'));
  assert.ok(source.includes('<b>{card.count}</b>'));
});
test('les statuts reprennent les mêmes règles que le portefeuille Clients Novacab',()=>{
  assert.ok(source.includes('c.isArchived'));
  assert.ok(source.includes("'en_transfert','en transfert','transfert','transfer','transferring'"));
  assert.ok(source.includes("'inactif','suspendu','inactive','suspended'"));
});
