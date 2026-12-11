import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const main=fs.readFileSync(new URL('../main.jsx',import.meta.url),'utf8');
const budget=fs.readFileSync(new URL('../src/strategic/StrategicDashboard.jsx',import.meta.url),'utf8');
const checklist=fs.readFileSync(new URL('../tax/TaxChecklistPage.jsx',import.meta.url),'utf8');
const migration=fs.readFileSync(new URL('../supabase/migrations/20261127_novacab_compta_prospects_and_tax_checklists.sql',import.meta.url),'utf8');
test('le menu Budget Compta utilise exactement le tableau stratégique de Process',()=>{
 assert.match(main,/import StrategicDashboard from '\.\/src\/strategic\/StrategicDashboard'/);
 assert.match(main,/id:'process-budget', label:'Budget'/);
 assert.match(main,/active==='process-budget'\?\(processWorkspace\?<StrategicDashboard workspace=\{processWorkspace\} onRefresh=\{refreshProcessWorkspace\} loading=\{processWorkspaceLoading\}\/>/);
 assert.match(budget,/<h1><Wallet size=\{27\}\/> Budget<\/h1>/);
});
test('checklists fiscales prévues pour IS, IR, CFE, CVAE et autres déclarations',()=>{
 for(const key of ["is: [","ir: [","cfe: [","cvae: [","autres: ["]) assert.ok(checklist.includes(key),`template manquant: ${key}`);
 assert.match(checklist,/Acompte IS n° 1/);
 assert.match(checklist,/Non concerné/);
});
test('la migration corrige les droits prospects et sécurise les checklists par portefeuille',()=>{
 assert.match(migration,/grant select, insert, update, delete on public\.ldm_prospects to authenticated/);
 assert.match(migration,/pilotage_my_portefeuille\(\)/);
 assert.match(migration,/create table if not exists public\.tax_checklist_items/);
 assert.match(migration,/pilotage_can_access_client_id\(portefeuille_id, client_id\)/);
});
