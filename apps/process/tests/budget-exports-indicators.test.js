import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createBudgetWorkbook, createBudgetPdfHtml } from '../src/strategic/budgetExports.js';

const page = fs.readFileSync('src/strategic/StrategicDashboard.jsx', 'utf8');

test('Budget : les trois espaces Tableau, Exports et Indicateurs sont disponibles', () => {
  assert.match(page, /Tableau des budgets/);
  assert.ok(page.includes('Exports</button>'));
  assert.ok(page.includes('Indicateurs</button>'));
});

test('Budget : les exports PDF et Excel sont filtrables par cabinet ou collaborateur', () => {
  assert.match(page, /value="cabinet">Ensemble du cabinet/);
  assert.match(page, /value="collaborator">Un collaborateur/);
  assert.match(page, /downloadBudgetWorkbook/);
  assert.match(page, /openBudgetPdf/);
});

test('Budget : les indicateurs couvrent portefeuille, complétude, répartition et alertes', () => {
  for (const label of ['Budget annuel HT','Budget moyen / dossier','Budgets à compléter','Budget par chef de mission','Répartition par collaborateur','Complétude budgétaire','Alertes budgétaires']) assert.ok(page.includes(label), `Indicateur manquant : ${label}`);
  assert.match(page, /isExcludedFromCabinetBudget/);
  assert.match(page, /responsableName/);
});

test('Export Excel : classeur XLSX avec synthèse CDM, détail et les colonnes historiques et les prestations versionnées', async () => {
  const blob = createBudgetWorkbook({ rows: [{ client: { nom: 'CLIENT TEST', responsableName: 'Collaborateur A' }, budget: { annual_total_ht: 1200, annual_total_ttc: 1440 } }] });
  assert.equal(blob.type, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  assert.deepEqual([...bytes.slice(0,4)], [0x50,0x4b,0x03,0x04]);
  assert.ok(bytes.length > 1000);
  const xml = Buffer.from(bytes).toString('utf8');
  for (const heading of ['NB PAIE','P.U','PAIE HT','COMPTA HT','BILAN+AG MENSUEL HT','TOTAL COMPTA MENSUEL','TOTAL PRESTATIONS MENSUEL','ANNUEL PAIE HT','ANNUEL COMPTA HT','TOTAL PRESTATIONS HT / AN','ANNUEL COMPTA TTC','TOTAL PRESTATIONS TTC / AN']) assert.ok(xml.includes(heading), `Colonne absente : ${heading}`);
  assert.ok(xml.includes('Synthèse CDM'));
});

test('Export PDF : reprend les colonnes historiques et les prestations versionnées et la hiérarchie CDM puis collaborateurs', () => {
  const html = createBudgetPdfHtml({ rows: [{ client: { nom: 'Dossier Démo', chefMissionName: 'CDM A', responsableName: 'Collab B' }, budget: { payroll_count: 3, unit_price_ht: 20, payroll_ht: 60, accounting_ht: 150, bilan_ag_monthly_ht: 10, total_accounting_monthly_ht: 160, total_monthly_ht: 220, annual_payroll_ht: 720, annual_accounting_ht: 1920, annual_total_ht: 2640, annual_accounting_ttc: 2304, annual_total_ttc: 3168 } }] });
  for (const heading of ['NB PAIE','P.U','PAIE HT','COMPTA HT','BILAN+AG MENSUEL HT','TOTAL COMPTA MENSUEL','TOTAL PRESTATIONS MENSUEL','ANNUEL PAIE HT','ANNUEL COMPTA HT','TOTAL PRESTATIONS HT / AN','ANNUEL COMPTA TTC','TOTAL PRESTATIONS TTC / AN']) assert.ok(html.includes(heading), `Colonne absente du PDF : ${heading}`);
  assert.ok(html.includes('CDM A'));
  assert.ok(html.includes('Collab B'));
  assert.ok(html.includes('Dossier Démo'));
  assert.ok(html.includes('@page{size:A3 landscape'));
});

test('Cockpit : budget vs facturé/encaissé relié aux factures Novacab, sans estimation si la lecture échoue', () => {
  assert.match(page, /fetchFinanceInvoices\(portfolioId\)/);
  assert.match(page, /Facturé HT/);
  assert.match(page, /Encaissé enregistré · TTC/);
  assert.match(page, /Les montants facturés et encaissés ne sont pas estimés/);
  assert.match(page, /Projection linéaire fondée sur les factures émises/);
});

test('Cockpit : exercice, CDM, collaborateur et statut filtrent les indicateurs', () => {
  for (const value of ['indicatorYear','indicatorCdm','indicatorCollaborator','indicatorStatus']) assert.ok(page.includes(value), `Filtre absent : ${value}`);
  assert.match(page, /Tous les CDM/);
  assert.match(page, /Tous les collaborateurs/);
  assert.match(page, /Actifs uniquement/);
  assert.match(page, /Inactifs/);
});

test('Cockpit : N/N-1, nouveaux dossiers, concentration, charge, médiane et alertes', () => {
  for (const value of ['previousTotal','newDossiers','lostDossiers','top10','paretoCount','collaborators','median','updated_at','TTC inférieur au HT']) assert.ok(page.includes(value), `Calcul manquant : ${value}`);
  assert.match(page, /Aucun historique budgétaire/);
  assert.match(page, /Médiane budgétaire par dossier/);
  assert.match(page, /Nombre de dossiers représentant 80 % du budget/);
});

test('Cockpit : les volumes CDM et collaborateurs ouvrent le détail des dossiers et des 12 champs budgétaires', () => {
  assert.match(page, /showIndicatorDetail\(`\$\{x\.name\} · \$\{x\.count\} dossier\(s\)`/);
  assert.match(page, /indicator-number-link/);
  assert.match(page, /indicator-cdm-open/);
  assert.match(page, /indicator-detail-dialog/);
  for (const key of ['payroll_count','unit_price_ht','annual_total_ht','annual_total_ttc']) assert.ok(page.includes(key));
});

test('Export PDF : les libellés et les valeurs des quatre indicateurs sont visuellement espacés', () => {
  const html = createBudgetPdfHtml({ rows: [{ client: { nom: 'Dossier Démo' }, budget: { annual_total_ht: 2640, annual_total_ttc: 3168 } }] });
  assert.match(html, /class="card-label"/);
  assert.match(html, /class="card-value"/);
  assert.match(html, /gap:10px/);
  assert.match(html, /padding-top:7px/);
});

test('Export : Bilan et AG/AGO restent deux colonnes distinctes pour les prestations versionnées', async () => {
  const budget = { budget_source: 'versioned_services', annual_total_ht: 450, annual_total_ttc: 540, service_breakdown: { comptabilite: 100, box: 20, paie: 80, bilan: 150, ag_ago: 100 } };
  const xlsx = createBudgetWorkbook({ rows: [{ client: { nom: 'Dossier versionné' }, budget }] });
  const xml = Buffer.from(new Uint8Array(await xlsx.arrayBuffer())).toString('utf8');
  const pdf = createBudgetPdfHtml({ rows: [{ client: { nom: 'Dossier versionné' }, budget }] });
  for (const heading of ['COMPTABILITÉ VERSIONNÉE HT / AN','BOX VERSIONNÉE HT / AN','PAIE VERSIONNÉE HT / AN','BILAN VERSIONNÉ HT / AN','AG / AGO VERSIONNÉE HT / AN']) {
    assert.ok(xml.includes(heading), `Colonne Excel absente : ${heading}`);
    assert.ok(pdf.includes(heading), `Colonne PDF absente : ${heading}`);
  }
});
