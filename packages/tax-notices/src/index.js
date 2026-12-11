const text = value => String(value ?? '').trim();
const amount = value => {
  if (value === undefined || value === null || value === '') return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

/** Validate and normalize a Suivi Avis JSON export without persisting or transmitting it. */
export function parseTaxNoticeExport(input) {
  let payload = input;
  if (typeof input === 'string') {
    try { payload = JSON.parse(input); }
    catch { throw new Error('Le fichier sélectionné ne contient pas un JSON valide.'); }
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Format invalide : un objet JSON est attendu.');
  }
  if (payload.schema !== 'suivi-avis/1') {
    throw new Error('Version de fichier non prise en charge. Format attendu : suivi-avis/1.');
  }
  if (!Array.isArray(payload.dossiers)) {
    throw new Error('Le fichier ne contient pas de liste de dossiers valide.');
  }
  const seen = new Set();
  const dossiers = payload.dossiers.map((row, index) => {
    const siren = text(row?.siren).replace(/\s/g, '');
    if (!/^\d{9}$/.test(siren)) throw new Error(`SIREN invalide à la ligne ${index + 1}.`);
    if (seen.has(siren)) throw new Error(`Le SIREN ${siren} apparaît plusieurs fois dans le fichier.`);
    seen.add(siren);
    const avis = Array.isArray(row.avis) ? row.avis.map(item => ({
      ...item,
      montant: amount(item.montant),
      montantAPayer: amount(item.montantAPayer),
      taxe: text(item.taxe),
      annee: text(item.annee),
    })) : [];
    const creances = Array.isArray(row.creances) ? row.creances.map(item => ({ ...item, solde: amount(item.solde), montantDu: amount(item.montantDu) })) : [];
    const actions = Array.isArray(row.actions) ? row.actions.map(item => ({ ...item, urgence: amount(item.urgence), montant: amount(item.montant) })) : [];
    return { ...row, siren, nom: text(row.nom) || `Dossier ${siren}`, avis, creances, actions, amr: Array.isArray(row.amr) ? row.amr : [] };
  });
  return {
    schema: payload.schema,
    generePar: text(payload.generePar),
    genereLe: text(payload.genereLe),
    annee: text(payload.annee),
    totaux: payload.totaux && typeof payload.totaux === 'object' ? payload.totaux : {},
    calendrier: Array.isArray(payload.calendrier) ? payload.calendrier : [],
    dossiers,
  };
}

export function summarizeTaxNotices(data) {
  const dossiers = Array.isArray(data?.dossiers) ? data.dossiers : [];
  const avis = dossiers.flatMap(row => row.avis || []);
  const actions = dossiers.flatMap(row => row.actions || []);
  const creances = dossiers.flatMap(row => row.creances || []);
  const amr = dossiers.flatMap(row => row.amr || []);
  return {
    dossiers: dossiers.length,
    avis: avis.length,
    actionsOuvertes: actions.length,
    actionsUrgentes: actions.filter(row => amount(row.urgence) >= 7).length,
    montantCreances: creances.reduce((sum, row) => sum + amount(row.solde), 0),
    montantAmr: amr.reduce((sum, row) => sum + amount(row.montant), 0),
    avisImpayes: avis.filter(row => row.etatPaiement === 'impaye').length,
  };
}

export function matchTaxNoticeClients(noticeDossiers = [], clients = []) {
  const byId = new Map();
  const bySiren = new Map();
  const ambiguousSirens = new Set();
  for (const client of clients || []) {
    byId.set(String(client.id), client);
    const siren = text(client.siren || client.data?.siren).replace(/\s/g, '');
    if (!/^\d{9}$/.test(siren)) continue;
    if (bySiren.has(siren)) {
      bySiren.delete(siren);
      ambiguousSirens.add(siren);
    } else if (!ambiguousSirens.has(siren)) {
      bySiren.set(siren, client);
    }
  }
  return noticeDossiers.map(row => {
    const client = row.novacabClientId
      ? (byId.get(String(row.novacabClientId)) || null)
      : (ambiguousSirens.has(row.siren) ? null : (bySiren.get(row.siren) || null));
    return { ...row, client, matchStatus: client ? 'matched' : 'unmatched' };
  });
}

/** SHA-256 fingerprint used to make shared imports idempotent. */
export async function fingerprintTaxNoticeExport(rawText) {
  if (typeof rawText !== 'string') throw new Error('Contenu du fichier invalide.');
  if (!globalThis.crypto?.subtle) throw new Error('Le navigateur ne permet pas de sécuriser l’empreinte de cet import. Utilisez une connexion HTTPS à jour.');
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawText));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}
