import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeEbics } from '../src/administration/adminHub.js';
import { buildFrameReport } from '../src/administration/adminReports.js';

const sample = [{ key:'c1', client:{id:'c1',nom:'Client test'}, cdm:'CDM test', covered:false, clientRefusal:false, bankRejected:false, inProgress:true, hasReason:true, reason:null, banks:[
 {id:'b1',name:'Banque A',active:true,status:'in_progress',clientSigned:false,expertSigned:true},
 {id:'b2',name:'Banque B',active:true,status:'validated',clientSigned:true,expertSigned:false},
 {id:'b3',name:'Banque C',active:false,status:'removed',clientSigned:false,expertSigned:false},
]}];

test('EBICS compte séparément les signatures client et expert encore attendues',()=>{
 const s=summarizeEbics(sample);
 assert.equal(s.remainingClientSignatures,1);
 assert.equal(s.remainingExpertSignatures,1);
});

test('rapport EBICS sépare les deux restes à signer dans les indicateurs et le tableau',()=>{
 const report=buildFrameReport({frame:'ebics',rows:sample});
 const labels=report.kpis.map(x=>x.label);
 assert.ok(labels.includes('Mandats restant à signer — clients'));
 assert.ok(labels.includes('Mandats restant à signer — experts-comptables'));
 assert.ok(report.sections[0].head.includes('Reste à signer — client'));
 assert.ok(report.sections[0].head.includes('Reste à signer — expert-comptable'));
});
