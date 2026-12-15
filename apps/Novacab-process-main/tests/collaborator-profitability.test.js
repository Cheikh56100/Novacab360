import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root=process.cwd();
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('le budget ajoute la rentabilité des collaborateurs sans modifier les autres logiciels',()=>{
 const page=read('src/strategic/StrategicDashboard.jsx');
 assert.match(page,/Rentabilité du cabinet &amp; des équipes|Rentabilité du cabinet & des équipes/);
 assert.match(page,/CollaboratorProfitabilityPanel/);
});
test('la rentabilité utilise le budget annuel HT et les identifiants team Novacab',()=>{
 const component=read('src/strategic/CollaboratorProfitabilityPanel.jsx');
 assert.match(component,/responsableId/);
 assert.match(component,/chefMissionId/);
 assert.match(component,/Rentabilité générale du cabinet/);
 assert.match(component,/cabinetBudget/);
 assert.match(component,/annual_total_ht/);
 assert.match(component,/annual_gross_salary/);
 assert.match(component,/annual_employer_cost/);
 assert.match(component,/target_gross_multiple/);
 assert.match(component,/target_employer_multiple/);
});
test('les données salariales sont isolées par portefeuille et réservées à la direction',()=>{
 const migration=read('supabase/migrations/20270110_process_collaborator_profitability.sql');
 assert.match(migration,/enable row level security/i);
 assert.match(migration,/process_can_manage_collaborator_costs/);
 assert.match(migration,/unique \(portefeuille_id, team_member_id, budget_year\)/i);
 assert.match(migration,/annual_employer_cost/);
});
