import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const main = fs.readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
const page = fs.readFileSync(new URL('../src/procedures/PilotageDashboard.jsx', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../src/procedures/procedures.css', import.meta.url), 'utf8');
const migrations = fs.readdirSync(new URL('../supabase/migrations/', import.meta.url));

test('le tableau de pilotage est accessible depuis le menu principal', () => {
  assert.match(main, /active==='performance'&&<PilotagePerformancePage/);
  assert.match(main, /go\('performance'\)/);
  assert.match(main, /performance:'Pilotage & Performance'/);
});

test('le rapport propose les filtres, indicateurs et exports attendus', () => {
  for (const label of ['Période de création', 'Statut', 'Type de procédure', 'Collaborateur', 'Taux de clôture', 'Dossiers nécessitant une attention']) assert.ok(page.includes(label), label);
  assert.match(page, /text\/csv;charset=utf-8/);
  assert.match(page, /window\.print\(\)/);
});

test('les données sont lues via Supabase client et restent sous RLS, sans migration ajoutée en phase 5', () => {
  assert.match(page, /from\('pilotage_procedures'\)\.select/);
  assert.match(page, /supabase\.rpc\('pilotage_list_portfolio_collaborators'\)/);
  assert.doesNotMatch(page, /service_role|SUPABASE_SERVICE_ROLE/);
  assert.equal(migrations.filter(name => name.includes('pilotage_dashboard')).length, 0);
});

test('les styles du tableau de bord sont responsives et imprimables', () => {
  assert.match(css, /pilotage-chart-grid/);
  assert.match(css, /@media print/);
  assert.match(css, /body:has\(\.pilotage-dashboard\)/);
  assert.match(css, /visibility:visible!important/);
  assert.match(css, /@media\(max-width:600px\)/);
});
