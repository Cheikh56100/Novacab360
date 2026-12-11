import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlatformStatistics, buildActivityBudgetStatistics, clientActivity, clientBudgetSector } from './budgetStatistics.js';

test('compte chaque client une seule fois par plateforme, même avec plusieurs usages', () => {
  const result = buildPlatformStatistics([
    { client_id: '1', pa_platforms: [{name:'Pennylane',usage:'reception'},{name:'Pennylane',usage:'emission'},{name:'Tiime'}] },
    { client_id: '2', pa_platforms: [{name:'Pennylane'}] },
    { client_id: '3', pa_name: 'Sage' },
  ], ['1','2','3']);
  assert.equal(result.withChoice, 3);
  assert.deepEqual(result.platforms.map(x => [x.name,x.clients]), [['Pennylane',2],['Sage',1],['Tiime',1]]);
});

test('calcule moyenne et médiane des budgets annuels HT par activité', () => {
  const rows = [
    { client:{id:'1',activity:'Commerce'}, budget:{annual_total_ht:1200} },
    { client:{id:'2',activity:'Commerce'}, budget:{annual_total_ht:2400} },
    { client:{id:'3',activity:'BTP'}, budget:{annual_total_ht:3000} },
    { client:{id:'4',activity:'BTP'}, budget:null },
  ];
  const stats = buildActivityBudgetStatistics(rows);
  assert.equal(stats.find(x=>x.activity==='Commerce').averageHT,1800);
  assert.equal(stats.find(x=>x.activity==='Commerce').medianHT,1800);
  assert.equal(stats.find(x=>x.activity==='BTP').dossiers,2);
  assert.equal(stats.find(x=>x.activity==='BTP').budgeted,1);
});

test('gère les suivis normalisés en camelCase et compte les clients sans ligne de suivi', () => {
  const result = buildPlatformStatistics([
    { clientId: '1', platforms: [{ name: 'Pennylane' }, { name: 'Pennylane' }] },
    { client_id: '2', pa_platforms: [{ name: 'Tiime' }] },
  ], ['1', '2', '3']);
  assert.equal(result.withChoice, 2);
  assert.equal(result.withoutChoice, 1);
  assert.deepEqual(result.platforms.map(x => [x.name, x.clients]), [['Pennylane', 1], ['Tiime', 1]]);
});

test('distingue un choix client sans nom de plateforme d’une absence de choix', () => {
  const result = buildPlatformStatistics([{ clientId: '1', paChosenByClient: true }], ['1', '2']);
  assert.equal(result.withChoice, 1);
  assert.equal(result.withoutChoice, 1);
  assert.equal(result.platforms[0].name, 'Plateforme choisie par le client (nom non renseigné)');
});

test('détermine le secteur à partir du code APE/NAF de la fiche client', () => {
  assert.equal(clientActivity({ id: '1', raw_data: { nafCode: '56.10A' } }), 'Hébergement et restauration');
  assert.equal(clientActivity({ id: '2', nafCode: '43.21A' }), 'Construction');
  assert.equal(clientActivity({ id: '3', raw_data: { nafCode: 'J62.01Z' } }), 'Information et communication');
});

test('privilégie l’activité et le secteur renseignés dans la fiche client au code APE', () => {
  assert.equal(clientActivity({ id: '1', activity: 'Programmation informatique', nafCode: '56.10A' }), 'Programmation informatique');
  assert.equal(clientActivity({ id: '2', raw_data: { sector: 'Conseil' }, nafCode: '56.10A' }), 'Conseil');
});

test('utilise le profil structuré de la fiche client pour les budgets par activité', () => {
  assert.equal(clientActivity({ id: '1', activity_profile: { main_activity: 'Programmation informatique' }, legal_profile: { naf_code: '62.01Z' } }), 'Programmation informatique');
  assert.equal(clientActivity({ id: '2', activity_profile: { sector: 'Conseil' }, legal_profile: { naf_code: '56.10A' } }), 'Conseil');
  assert.equal(clientActivity({ id: '3', legal_profile: { naf_code: '43.21A' } }), 'Construction');
});


test('regroupe les activités détaillées dans des secteurs budgétaires communs', () => {
  assert.equal(clientBudgetSector({ activity: 'Construction' }), 'BTP');
  assert.equal(clientBudgetSector({ activity: 'Construction de maisons individuelles' }), 'BTP');
  assert.equal(clientBudgetSector({ activity: 'Restauration de type rapide' }), 'Restauration & Hôtellerie');
  assert.equal(clientBudgetSector({ activity: 'Transport routier de fret de proximité' }), 'Transport & Logistique');
});

test('agrège les budgets des activités détaillées sous un seul secteur', () => {
  const rows = [
    { client:{id:'1',activity:'Construction'}, budget:{annual_total_ht:3000} },
    { client:{id:'2',activity:'Construction de maisons individuelles'}, budget:{annual_total_ht:5000} },
  ];
  const stats = buildActivityBudgetStatistics(rows);
  assert.equal(stats.length, 1);
  assert.equal(stats[0].activity, 'BTP');
  assert.equal(stats[0].dossiers, 2);
  assert.equal(stats[0].averageHT, 4000);
});
