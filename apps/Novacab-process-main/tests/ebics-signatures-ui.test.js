import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../src/procedures/ProceduresPage.jsx', import.meta.url), 'utf8');

test('EBICS : les deux cases de signature sont visibles et utilisables même sans étape préexistante', () => {
  assert.match(page, /Mandat signé par le client/);
  assert.match(page, /Mandat signé par l’expert-comptable/);
  assert.match(page, /onChange=\{e=>setEbicsSignature\(current,item\.key,e\.target\.checked\)\}/);
  assert.doesNotMatch(page, /disabled=\{!step\}/);
});

test('EBICS : les deux signataires sont suivis séparément et restent obligatoires avant validation', () => {
  assert.match(page, /!\/expert\/i\.test\(step\.title\|\|''\)/);
  assert.match(page, /!\/client\/i\.test\(step\.title\|\|''\)/);
  assert.match(page, /Enregistrez séparément la signature du client et celle de l’expert-comptable/);
  assert.match(page, /Mandats restant à signer par les clients/);
  assert.match(page, /Mandats restant à signer par l’expert-comptable/);
});


test('EBICS : les deux signatures sont cochables directement depuis le registre principal', () => {
  const table = page.slice(page.indexOf('<section className=\"panel proc-ebics-summary-panel\">'));
  assert.match(table, /<th>Signature client<\/th>/);
  assert.match(table, /<th>Signature expert-comptable<\/th>/);
  assert.match(table, /setEbicsSignature\(bank,'client',e\.target\.checked\)/);
  assert.match(table, /setEbicsSignature\(bank,'expert',e\.target\.checked\)/);
  assert.match(page, /current\.category===\'ebics\'/);
});
