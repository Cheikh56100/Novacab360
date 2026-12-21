import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMyUnisoftRows, buildMyUnisoftStyleRows, createXlsxWorkbook, readXlsxRows, resolveMissionCategory } from '../src/billing/myUnisoftExcel.js';
import { calculateCommercialTotals } from '../src/billing/calculations.js';

const rows = [
  ['Client','N° dossier','Date','N° Pièce','LDM','Mission','Millésime','Activité','Libellé Facturation','Type','Période','Qté','Total HT','TVA','Total TTC','PDF Facture'],
  ['DAVIDSEN','200604','','','','','','','','','','','3007.51','601.45','3608.96',''],
  ['','','Novembre 2025','','','','','','','','','','216.37','43.27','259.64',''],
  ['','','03/11/2025','2424939','n°239','','','','','','','','191.37','38.27','229.64','PDF Facture'],
  ['','','','','','ABO','2025/12','ABO1 — Box- Services','','1. LDM','Novembre 2025','1.00','5.00','1.00','6.00',''],
  ['','','','','','EC','2025/12','ECBI — Bilan','','1. LDM','Novembre 2025','1.00','55.12','11.02','66.14',''],
  ['','','','','','EC','2025/12','ECHM — Honoraires comptables mensuels','','1. LDM','Novembre 2025','1.00','131.25','26.25','157.50',''],
  ['','','18/11/2025','2425665','n°239','','','','','','','','25.00','5.00','30.00','PDF Facture'],
  ['','','','','','SO','2025/12','SBM — Etablissements des vos bulletins de paie','Social octobre 2025','1. LDM','Novembre 2025','1.00','25.00','5.00','30.00',''],
  ['Total','','','','','','','','','','','','216.37','43.27','259.64','']
];

test('MyUnisoft Excel groups client, invoice headers and detailed service rows', () => {
  const invoices = parseMyUnisoftRows(rows);
  assert.equal(invoices.length, 2);
  assert.equal(invoices[0].client_name, 'DAVIDSEN');
  assert.equal(invoices[0].dossier_number, '200604');
  assert.equal(invoices[0].invoice_number, '2424939');
  assert.equal(invoices[0].lines.length, 3);
  assert.deepEqual(invoices[0].lines.map(line => line.category), ['Expertise comptable','Expertise comptable','Abonnements & Services']);
  assert.deepEqual(invoices[0].lines.map(line => line.designation), ['Bilan','Honoraires comptables mensuels','Box- Services']);
  assert.equal(invoices[0].lines[0].vat_rate, 20);
  assert.equal(invoices[0].source_totals.ttc, 229.64);
  assert.equal(invoices[1].lines[0].designation, 'Etablissements des vos bulletins de paie — Social octobre 2025');
});

test('MyUnisoft Excel retains negative credit-note amounts', () => {
  const creditRows = [...rows.slice(0,4), ['','','01/04/2026','AV-1','n°239','','','','','','','', '-80.30','-16.06','-96.36','PDF Facture'], ['','','','','','EC','2025/12','Avoir de prestation','','1. LDM','Avril 2026','1','-80.30','-16.06','-96.36','']];
  const credit = parseMyUnisoftRows(creditRows).at(-1);
  assert.equal(credit.document_type, 'credit_note');
  assert.equal(credit.source_totals.ttc, -96.36);
  assert.equal(credit.lines[0].unit_price_ht, -80.3);
});

test('Excel export produces a workbook with invoice deep links in the PDF Facture column', () => {
  const { rows: output, hyperlinks } = buildMyUnisoftStyleRows([{id:'invoice-1',client_id:'client-1',invoice_number:'2424939',issue_date:'2025-11-03',totals:{ht:191.37,vat:38.27,ttc:229.64},lines:[{designation:'Bilan',quantity:1,unit_price_ht:55.12,total_ht:55.12,vat_amount:11.02,total_ttc:66.14}]}],[{id:'client-1',portefeuilleId:'cabinet-1',nom:'DAVIDSEN',codeClient:'200604'}]);
  assert.equal(output[0][15], 'PDF Facture');
  assert.equal(hyperlinks.length, 1);
  assert.match(hyperlinks[0].url, /\?invoice=invoice-1$/);
  const bytes=createXlsxWorkbook(output,hyperlinks);
  assert.equal(bytes[0],0x50); assert.equal(bytes[1],0x4b);
  assert.ok(bytes.length>1000);
});

test('generated XLSX can be read again by the import parser', async () => {
  const bytes=createXlsxWorkbook(rows);
  const file=new File([bytes],'roundtrip.xlsx');
  const parsed=await readXlsxRows(file);
  assert.deepEqual(parsed[0].slice(0,4), rows[0].slice(0,4));
  assert.equal(parsed[3][3], '2424939');
});

test('historical imported line totals stay exact despite rounded unit prices', () => {
  const totals=calculateCommercialTotals([{designation:'Honoraires',quantity:3,unit_price_ht:3.33,discount_rate:0,vat_rate:20,source_totals:{ht:10,vat:2,ttc:12}}]);
  assert.equal(totals.ht,10); assert.equal(totals.vat,2); assert.equal(totals.ttc,12);
});

test('MyUnisoft maps mission codes to the ten NOVACAB mission families', () => {
  const cases = [
    ['EC','Expertise comptable'], ['SO','Social & Paie RH'], ['ABO','Abonnements & Services'],
    ['JUR','Juridique'], ['FISC','Fiscalité'], ['AUD','Audit'], ['CONS','Conseil'],
    ['FIN','Finance'], ['GEST','Gestion'], ['ORG','Organisation']
  ];
  for (const [code, expected] of cases) assert.equal(resolveMissionCategory(code), expected);
});
test('MyUnisoft identifies a mission family from its activity label when code is absent', () => {
  assert.equal(resolveMissionCategory('', 'Facture électronique — Diagnostic et analyse de l’existant'), 'Gestion');
  assert.equal(resolveMissionCategory('', 'Audit légal'), 'Audit');
});
