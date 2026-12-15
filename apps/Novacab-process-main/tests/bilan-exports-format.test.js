import test from 'node:test';
import assert from 'node:assert/strict';
import {createBilanWorkbook,createBilanPdfHtml} from '../src/bilans/bilanExports.js';

test('l’export Excel produit un vrai classeur XLSX multi-onglets',async()=>{
 const blob=createBilanWorkbook({sheets:[{name:'Synthèse',rows:[['Exercice','Dossiers'],[2025,12]]},{name:'Dossiers',rows:[['Client'],['ACME']]}]});
 const bytes=new Uint8Array(await blob.arrayBuffer());
 assert.equal(bytes[0],0x50);assert.equal(bytes[1],0x4b);
 const content=new TextDecoder().decode(bytes);
 for(const token of ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','xl/workbook.xml','Synthèse','Dossiers','autoFilter'])assert.ok(content.includes(token),token);
});

test('le rapport PDF présente synthèse annuelle, date de sortie, CDM et périmètre',()=>{
 const html=createBilanPdfHtml({portfolio:'AXE',stamp:'21/11/2026',years:[2024,2025],sums:[{year:2024,total:10,done:7,pending:2,unknown:1},{year:2025,total:8,done:4,pending:3,unknown:1}],tableRows:[{client:'ACME',number:'D-01',exitDate:'10/10/2025',statuses:{2024:'NON',2025:'Hors périmètre'}}],cdmRows:[{name:'CDM 1',total:8,2024:{done:7,pending:2,unknown:1},2025:{done:4,pending:3,unknown:1}}],filterLabel:'Tous les statuts',count:1});
 for(const token of ['A3 landscape','Synthèse annuelle','Répartition par chef de mission','Répartition par collaborateur','Situation des budgets','Registre détaillé des dossiers','Date de sortie','10/10/2025','2024','2025','Tous les statuts','window.print()'])assert.ok(html.includes(token),token);
});

test('le PDF sépare le rattachement budgétaire et la répartition par collaborateur',()=>{
 const html=createBilanPdfHtml({years:[2025],selectedYear:2025,tableRows:[{client:'ACME',payment:'Inclus dans la mensualisation',statuses:{2025:'OUI'}}],collaboratorRows:[{name:'Collab 1',total:1,withBudget:1,withoutBudget:0,2025:{done:1,pending:0,unknown:0}}]});
 for(const token of ['Situation des budgets','Budget rattaché','Sans budget','Bilan inclus dans la mensualisation','Répartition par collaborateur','Collab 1']) assert.ok(html.includes(token),token);
});
