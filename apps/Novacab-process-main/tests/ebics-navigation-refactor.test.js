import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const procedures = readFileSync(new URL('../src/procedures/ProceduresPage.jsx', import.meta.url), 'utf8');
const ebics = readFileSync(new URL('../src/procedures/EbicsPage.jsx', import.meta.url), 'utf8');

test('le suivi EBICS par banque est centralisé dans Gestion EBICS et absent des filtres Procédures', () => {
  assert.doesNotMatch(procedures, /onClick=\{\(\)=>setView\('ebics'\)\}/);
  assert.match(procedures, /<h3>Suivi EBICS par banque<\/h3>/);
  assert.match(ebics, /mode="ebics"/);
});

test('le registre Gestion EBICS présente une seule ligne opérationnelle par banque', () => {
  assert.match(procedures, /ebicsRows\.filter\(p=>.*ebics_bank_name/);
  assert.match(procedures, /Statut EBICS/);
  assert.match(procedures, /Responsable/);
});
