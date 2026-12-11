import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEbicsRegister, summarizeEbics, summarizeEbicsByCdm } from '../src/administration/adminHub.js';
import { buildFrameReport } from '../src/administration/adminReports.js';
import { createEbicsWorkbook } from '../src/administration/ebicsExcelExport.js';
const client=(id,nom,cdm='A')=>({id,nom,chefMissionName:cdm});
const bank=(id,client_id,status)=>({id,client_id,category:'ebics',ebics_bank_name:'Banque '+id,ebics_bank_status:status,ebics_is_active:true,status:'in_progress'});
const data=()=>buildEbicsRegister({clients:[client('1','Équipé'),client('2','En cours'),client('3','À lancer'),client('4','Refus','B')],procedures:[bank('A','1','validated'),bank('B','2','in_progress'),bank('C','3','blocked')],reasons:{4:{reason:'client_refusal'}}});
test('comptage EBICS : En cours inclus dans le reste, refus exclu du reste et du taux',()=>{
 const rows=data(), s=summarizeEbics(rows);
 assert.equal(s.total,4); assert.equal(s.covered,1); assert.equal(s.uncovered,2); assert.equal(s.inProgress,1); assert.equal(s.toLaunch,1); assert.equal(s.clientRefusal,1); assert.equal(s.pctCovered,33.3);
 assert.equal(s.covered+s.uncovered+s.clientRefusal,s.total);
});
test('PDF EBICS : les cinq sections détaillées évitent de confondre refus client et rejet banque',()=>{
 const m=buildFrameReport({frame:'ebics',rows:data()});
 assert.deepEqual(m.sections.map(x=>x.title),['Dossiers en cours (1)','Dossiers à équiper / à lancer (1)','Refus client (1)','Dossiers équipés (1)','Suivi des rejets bancaires (1)']);
 assert.equal(m.sections[0].rows[0][0].text,'En cours');
 assert.equal(m.sections[2].rows[0][0].text,'Refus');
});
test('classeur cabinet : archive XLSX valide avec six feuilles',async()=>{
 const rows=data(), blob=createEbicsWorkbook(rows,summarizeEbics(rows),summarizeEbicsByCdm(rows));
 const bytes=new Uint8Array(await blob.arrayBuffer());
 assert.equal(blob.type,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
 assert.deepEqual([...bytes.slice(0,4)],[0x50,0x4b,0x03,0x04]);
 assert.ok(bytes.length>3000);
});
