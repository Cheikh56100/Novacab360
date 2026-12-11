import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const root=path.resolve('src');
test('AGE / AGO : tous les dossiers sont repliés par défaut et restent dépliables individuellement',()=>{
 const s=fs.readFileSync(path.join(root,'ageAgo/AgeAgoPage.jsx'),'utf8');
 assert.match(s,/const isExpanded=!!expanded\[r\.key\]/);
 assert.match(s,/setExpanded\(s=>\(\{\.\.\.s,\[r\.key\]:!isExpanded\}\)\)/);
});
test('fiche client : exports Excel, Word et PDF avec structure et styles',()=>{
 const s=fs.readFileSync(path.resolve(root,'../../../packages/clients/src/clientKnowledgeDocuments.js'),'utf8');
 assert.match(s,/export function makeClientXlsx/);
 assert.match(s,/export function makeClientDocx/);
 assert.match(s,/export function makeClientPdf/);
 assert.match(s,/SectionHeading/);
 assert.match(s,/autoFilter/);
 assert.match(s,/FICHE CLIENT/);
});
test('départ collaborateur : écran, navigation, droits et migration sont raccordés',()=>{
 const app=fs.readFileSync(path.join(root,'main.jsx'),'utf8');
 const page=fs.readFileSync(path.join(root,'closure/DepartCollaborateurPage.jsx'),'utf8');
 const sql=fs.readFileSync('supabase/migrations/20261118_pilotage_collaborator_inventory_departures.sql','utf8');
 assert.match(app,/DepartCollaborateurPage/);
 assert.match(app,/depart-collaborateur/);
 assert.match(app,/inventoryManager/);
 assert.match(page,/pilotage_collaborator_inventory/);
 assert.match(page,/pilotage_collaborator_inventory_events/);
 assert.match(page,/La clôture est bloquée/);
 assert.match(page,/inventory_snapshot/);
 assert.match(sql,/enable row level security/);
 assert.match(sql,/pilotage_inventory_is_manager/);
 assert.match(sql,/pilotage_validate_collaborator_departure/);
 assert.match(sql,/Un départ clôturé est définitif/);
});
