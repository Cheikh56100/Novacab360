import test from 'node:test';
import assert from 'node:assert/strict';
import { buildClientRiskRows, getClientRiskFactors } from '../src/clients/clientRiskInsights.js';

test('les facteurs de risque reprennent les impayés sociaux et fiscaux et les difficultés de gestion', () => {
  const factors = getClientRiskFactors({
    financial: { fees_payment: 'impayes', health: 'fragile' },
    compliance: { urssaf_payment: 'impayes', vat_payment: 'retards_frequents' },
    accounting: { transmission: 'tres_tardive' }
  });
  assert.ok(factors.some(item => item.label.includes('Honoraires du cabinet impayés')));
  assert.ok(factors.some(item => item.label.includes('URSSAF')));
  assert.ok(factors.some(item => item.label.includes('TVA')));
  assert.ok(factors.some(item => item.label.includes('Transmission comptable très tardive')));
  assert.equal(factors[0].severity, 'critical');
});

test('le tableau de risques classe les dossiers et détecte une baisse entre deux évaluations', () => {
  const clients = [{ id: 'c1', nom: 'Société Alpha', chefMissionName: 'CDM A' }, { id: 'c2', nom: 'Société Beta' }];
  const profiles = [
    { client_id: 'c1', relationship: { healthProfile: { director: { involvement: 'peu_implique' }, financial: { fees_payment: 'impayes' } } } },
    { client_id: 'c2', relationship: { healthProfile: { director: { involvement: 'tres_implique' } } } }
  ];
  const history = [
    { client_id: 'c1', created_at: '2026-01-01T10:00:00Z', health_profile: { director: { involvement: 'tres_implique' }, financial: { fees_payment: 'a_jour' } } },
    { client_id: 'c1', created_at: '2026-02-01T10:00:00Z', health_profile: { director: { involvement: 'peu_implique' }, financial: { fees_payment: 'impayes' } } }
  ];
  const rows = buildClientRiskRows(clients, profiles, history);
  assert.equal(rows[0].id, 'c1');
  assert.equal(rows[0].trend, 'deteriorating');
  assert.equal(rows[0].risk, 'critical');
  assert.ok(rows[0].delta <= -0.5);
  assert.equal(rows[1].risk, 'incomplete');
});

test('la migration historise automatiquement les modifications et protège la lecture par RLS', async () => {
  const fs = await import('node:fs');
  const migration = fs.readFileSync(new URL('../supabase/migrations/20261201_pilotage_client_health_history.sql', import.meta.url), 'utf8');
  assert.match(migration, /after insert or update of relationship/i);
  assert.match(migration, /security definer/i);
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /pilotage_client_health_history_read/);
  assert.match(migration, /not exists\s*\(/i);
});
