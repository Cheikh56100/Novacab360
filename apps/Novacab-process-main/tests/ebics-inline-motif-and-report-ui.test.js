import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const admin = readFileSync(new URL('../src/administration/AdministrationHubPage.jsx', import.meta.url), 'utf8');
const profile = readFileSync(new URL('../src/clients/ClientProfilePage.jsx', import.meta.url), 'utf8');
const api = readFileSync(new URL('../src/administration/administrationApi.js', import.meta.url), 'utf8');
const reports = readFileSync(new URL('../src/administration/adminReports.js', import.meta.url), 'utf8');
const excel = readFileSync(new URL('../src/administration/ebicsExcelExport.js', import.meta.url), 'utf8');

test('EBICS : les colonnes de signature sont directement dans le registre sans colonne motif', () => {
  assert.match(admin, /<th>Signature client<\/th>/);
  assert.match(admin, /<th>Signature expert-comptable<\/th>/);
  assert.doesNotMatch(admin, /Motif d’absence \(dossiers non équipés\)/);
});
test('EBICS : le motif d’absence est géré depuis la fiche client', () => {
  assert.match(profile, /Motif d’absence EBICS/);
  assert.match(profile, /saveEbicsCoverageReason/);
  assert.match(api, /saveEbicsReason/);
});
test('EBICS : rapports PDF et Excel distinguent les deux restes à signer', () => {
  assert.match(reports, /Mandats restant à signer — clients/);
  assert.match(reports, /Mandats restant à signer — experts-comptables/);
  assert.match(excel, /Reste à signer — client/);
  assert.match(excel, /Reste à signer — expert-comptable/);
});
