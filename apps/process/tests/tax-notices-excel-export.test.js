import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTaxNoticeWorkbook } from '../src/tax-notices/taxNoticesExcelExport.js';

test('builds a multi-sheet workbook from the filtered dossier set', () => {
  const workbook = buildTaxNoticeWorkbook([{
    nom: 'Société Exemple', siren: '123456789', code: 'D-01', collaborateur: 'Camille', email: 'c@example.fr', comptes: ['Compte pro'],
    avis: [{ taxe: 'CFE', annee: 2026, montant: 1200, montantAPayer: 900, etatPaiement: 'impaye', reference: 'REF-1', variation: { verdict: 'Hausse', pct: 5 } }],
    creances: [{ impot: 'CFE', annee: 2025, montantDu: 300, solde: 200 }],
    amr: [{ numero: 'AMR-1', montant: 50 }],
    actions: [{ libelle: 'Vérifier', urgence: 8, echeance: '2026-12-20' }],
    locauxVl: [{ adresse: '1 rue Exemple', ville: 'Paris', invariant: 'INV-1', enjeu: 100 }],
    client: { nom: 'Société Exemple' },
  }], { campaignYear: 2026 });
  assert.deepEqual(workbook.sheets.map(sheet => sheet.name), ['Synthèse', 'Dossiers', 'Avis fiscaux', 'Créances et AMR', 'Actions', 'Locaux fonciers']);
  assert.equal(workbook.sheets[1].rows.length, 2);
  assert.equal(workbook.sheets[1].rows[1][12], 250);
  assert.equal(workbook.sheets[2].rows[1][6], 'REF-1');
  assert.equal(workbook.sheets[3].rows.length, 3);
  assert.equal(workbook.sheets[3].rows[1][0], 'Créance');
  assert.equal(workbook.sheets[3].rows[2][0], 'AMR');
  assert.equal(workbook.sheets[4].rows[1][4], 8);
  assert.equal(workbook.sheets[5].rows[1][2], '1 rue Exemple');
});

test('exports only the rows passed by the active filters', () => {
  const workbook = buildTaxNoticeWorkbook([{ nom: 'Dossier filtré', siren: '111111111', avis: [] }]);
  assert.equal(workbook.sheets[1].rows.length, 2);
  assert.equal(workbook.sheets[1].rows[1][0], 'Dossier filtré');
});
