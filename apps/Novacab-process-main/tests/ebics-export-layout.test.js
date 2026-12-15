import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const excel=readFileSync(new URL('../src/administration/ebicsExcelExport.js',import.meta.url),'utf8');
const reports=readFileSync(new URL('../src/administration/adminReports.js',import.meta.url),'utf8');
const printCss=readFileSync(new URL('../src/procedures/procedures.css',import.meta.url),'utf8');
test('export Excel EBICS : classeur structuré en six onglets métier',()=>{
 for(const name of ['Synthèse','Registre banques','Signatures clients','Signatures experts','Dossiers non équipés','Mode d’emploi']) assert.ok(excel.includes(name),`onglet manquant : ${name}`);
 assert.match(excel,/pageSetup orientation/);
 assert.match(excel,/state="frozen"/);
 assert.match(excel,/autoFilter/);
});
test('export EBICS : les signatures restent séparées et les états sont explicités',()=>{
 assert.match(excel,/Signature client/);
 assert.match(excel,/Signature expert-comptable/);
 assert.match(excel,/Mandats restant à signer — clients/);
 assert.match(excel,/Mandats restant à signer — experts-comptables/);
});
test('export PDF EBICS : mise en page paysage et compteurs de signature conservés',()=>{
 assert.match(reports,/@page\{size:A4 landscape/);
 assert.match(reports,/data-frame="\$\{esc\(m\.frame\)\}"/);
 assert.match(printCss,/proc-ebics-signature-overview/);
 assert.match(printCss,/@page\{size:landscape/);
});
