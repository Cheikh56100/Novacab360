import { downloadBilanWorkbook } from '../bilans/bilanExports.js';

const value = item => item == null ? '' : item;
const money = item => item == null || item === '' ? '' : Number(item);
const dossierName = row => row?.client?.nom || row?.nom || '';

export function buildTaxNoticeWorkbook(rows = [], metadata = {}) {
  const selected = Array.isArray(rows) ? rows : [];
  const avisRows = [];
  const creanceRows = [];
  const amrRows = [];
  const actionRows = [];
  const localRows = [];

  for (const row of selected) {
    for (const item of row.avis || []) avisRows.push([
      dossierName(row), value(row.siren), value(item.taxe), value(item.annee), value(item.commune), value(item.nic),
      value(item.reference || item.numeroAvis), money(item.montant), money(item.montantAPayer), value(item.etatPaiement),
      value(item.paiement), value(item.dateLimite), value(item.prelevement), money(item.montantN1),
      value(item.variation?.verdict), value(item.variation?.pct),
    ]);
    for (const item of row.creances || []) creanceRows.push([
      dossierName(row), value(row.siren), value(item.impot), value(item.annee), value(item.nature),
      money(item.montantDu), money(item.solde), value(item.commune), value(item.dateLimite),
    ]);
    for (const item of row.amr || []) amrRows.push([
      dossierName(row), value(row.siren), value(item.numero), value(item.siret), money(item.montant),
    ]);
    for (const item of row.actions || []) actionRows.push([
      dossierName(row), value(row.siren), value(item.categorie), value(item.libelle), value(item.urgence),
      value(item.echeance), value(item.jours), value(item.lieu), money(item.montant),
    ]);
    for (const item of row.locauxVl || []) localRows.push([
      dossierName(row), value(row.siren), value(item.adresse), value(item.ville), value(item.statut),
      value(item.invariant), money(item.enjeu), value(item.phrase),
    ]);
  }

  const dossierRows = selected.map(row => [
    dossierName(row), value(row.code || row.client?.code), value(row.siren), value(row.collaborateur || row.collab),
    value(row.email), (row.comptes || []).join(', '), (row.avis || []).length,
    (row.avis || []).filter(item => item.etatPaiement === 'impaye').length,
    (row.actions || []).length, (row.actions || []).filter(item => Number(item.urgence) >= 7).length,
    (row.creances || []).length, (row.amr || []).length,
    (row.creances || []).reduce((sum, item) => sum + Number(item.solde || 0), 0)
      + (row.amr || []).reduce((sum, item) => sum + Number(item.montant || 0), 0),
    row.client ? 'Rapproché' : 'À rapprocher',
  ]);

  return {
    sheets: [
      { name: 'Synthèse', filter: false, rows: [
        ['Suivi fiscal — export des résultats filtrés'],
        ['Campagne', value(metadata.campaignYear)],
        ['Import enregistré le', value(metadata.importedAt)],
        ['Fichier source généré le', value(metadata.sourceGeneratedAt)],
        ['Dossiers exportés', selected.length],
        ['Avis fiscaux', avisRows.length],
        ['Créances', creanceRows.length],
        ['AMR', amrRows.length],
        ['Actions', actionRows.length],
        ['Locaux fonciers', localRows.length],
        ['Périmètre', 'Uniquement les dossiers correspondant aux filtres actifs au moment de l’export.'],
        ['Précaution', 'Les montants reproduisent les données de la source ; leur présence ne prouve pas à elle seule une dette exigible.'],
      ] },
      { name: 'Dossiers', rows: [[
        'Dossier', 'Code dossier', 'SIREN', 'Collaborateur source', 'E-mail', 'Comptes fiscaux',
        'Nombre avis', 'Avis impayés source', 'Nombre actions', 'Actions urgence ≥ 7',
        'Nombre créances', 'Nombre AMR', 'Total créances + AMR importés (€)', 'Rapprochement NOVACAB',
      ], ...dossierRows] },
      { name: 'Avis fiscaux', rows: [[
        'Dossier', 'SIREN', 'Taxe', 'Année', 'Commune', 'NIC', 'Référence avis', 'Montant (€)',
        'Montant à payer (€)', 'État paiement source', 'Paiement', 'Date limite', 'Prélèvement',
        'Montant année précédente (€)', 'Variation', 'Variation (%)',
      ], ...avisRows] },
      { name: 'Créances et AMR', rows: [['Type', 'Dossier', 'SIREN', 'Impôt / numéro AMR', 'Année / SIRET', 'Nature', 'Montant dû (€)', 'Solde / montant (€)', 'Commune', 'Date limite'], ...creanceRows.map(row => ['Créance', row[0], row[1], row[2], row[3], row[4], row[5], row[6], row[7], row[8]]), ...amrRows.map(row => ['AMR', row[0], row[1], row[2], row[3], '', '', row[4], '', ''])] },
      { name: 'Actions', rows: [['Dossier', 'SIREN', 'Catégorie', 'Libellé', 'Urgence source', 'Échéance', 'Jours', 'Lieu', 'Montant (€)'], ...actionRows] },
      { name: 'Locaux fonciers', rows: [['Dossier', 'SIREN', 'Adresse', 'Ville', 'Statut', 'Invariant', 'Enjeu déclaré (€)', 'Précision source'], ...localRows] },
    ],
  };
}

export function downloadTaxNoticeWorkbook(rows, metadata = {}, dateStamp = new Date().toISOString().slice(0, 10)) {
  if (!Array.isArray(rows) || rows.length === 0) return false;
  downloadBilanWorkbook(buildTaxNoticeWorkbook(rows, metadata), `Suivi_Avis_NOVACAB_${dateStamp}.xlsx`);
  return true;
}
