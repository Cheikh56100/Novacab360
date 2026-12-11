import test from 'node:test';
import assert from 'node:assert/strict';
import { clientActivity, clientBudgetSector, buildActivityBudgetStatistics } from './budgetStatistics.js';

test('les budgets par activité lisent le profil client partagé et son libellé principal', () => {
  assert.equal(clientActivity({ id: '1', activity_profile: { main_activity: 'Programmation informatique' }, legal_profile: { naf_code: '62.01Z' } }), 'Programmation informatique');
  assert.equal(clientActivity({ id: '2', activity_profile: { sector: 'Conseil' }, legal_profile: { naf_code: '56.10A' } }), 'Conseil');
  assert.equal(clientActivity({ id: '3', legal_profile: { naf_code: '43.21A' } }), 'Construction');
});

test('les statistiques regroupent les budgets sous l’activité du profil partagé', () => {
  const rows = buildActivityBudgetStatistics([
    { client: { id: '1', activity_profile: { main_activity: 'Programmation informatique' } }, budget: { annual_total_ht: 1200 } },
    { client: { id: '2', activity_profile: { main_activity: 'Programmation informatique' } }, budget: { annual_total_ht: 1800 } },
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].activity, 'Informatique & Numérique');
  assert.equal(rows[0].dossiers, 2);
  assert.equal(rows[0].averageHT, 1500);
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
