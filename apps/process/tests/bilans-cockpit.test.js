import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const page=fs.readFileSync(new URL('../src/bilans/SuiviBilansPage.jsx',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../src/bilans/bilans.css',import.meta.url),'utf8');
test('le cockpit permet de filtrer un exercice, les chefs de mission, collaborateurs et budgets',()=>{
  for(const token of ['Exercice','Chef de mission','Collaborateur','Budget','availableYears','dashboardRows','Dossiers encore au portefeuille']) assert.ok(page.includes(token),token);
  assert.match(page,/Par chef de mission/);
  assert.match(page,/Par collaborateur/);
  assert.match(page,/bilans-budget-line/);
  assert.match(page,/breakdownMode/);
});
test('TDFC OK est actionnable depuis le tableau et met à jour l’exercice ciblé',()=>{
  assert.match(page,/quickTdfc\(r,y,ex\?\.tdfc_ok!=='Oui'\)/);
  assert.match(page,/tdfcOk:checked\?'Oui':'Non'/);
  assert.match(page,/bilanSorti:checked/);
});
test('le montant à prélever distingue la mensualisation et le budget annuel',()=>{
  assert.match(page,/bilan_ag_monthly_ht/);
  assert.match(page,/Bilan à prélever/);
  assert.match(page,/Inclus dans la mensualisation/);
  assert.match(page,/bilans-payment-tag/);
});
test('les nouvelles cartes et statuts disposent de styles clair et sombre',()=>{
  assert.match(css,/bilans-dashboard-filters/);
  assert.match(css,/bilans-responsible-panel/);
  assert.match(css,/:root\[data-theme="dark"\] \.bilans-year-card/);
  assert.match(css,/bilans-tdfc-quick/);
});

test('le filtre annuel prend aussi en charge les exercices historiques et le tableau suit le même périmètre',()=>{
  assert.match(page,/availableYears=useMemo/);
  assert.match(page,/inScope\(r,Number\(selectedYear\)\)/);
  assert.match(page,/const exportYears=\[\.\.\.new Set\(\[\.\.\.years,Number\(selectedYear\)\]\)/);
});
