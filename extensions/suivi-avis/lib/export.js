// Suivi Avis — export des données vers l'application de suivi des dossiers du cabinet.
// Fonctions pures (aucun accès au DOM ni au réseau) : utilisées par l'application (bouton « Exporter ») et par le service d'arrière-plan (envoi automatique).
// Format : voir SCHEMA.md. Un enregistrement par dossier (SIREN), avec ses avis de l'année, ses créances et ses actions ouvertes.
'use strict';
const ACX = (() => {
  const SCHEMA = 'suivi-avis/1';
  const { num } = ACA;
  const nonVide = (o) => { for (const k of Object.keys(o)) if (o[k] === undefined || o[k] === null || o[k] === '') delete o[k]; return o; };

  function avisExport(a) {
    const inf = a.infos || {};
    return nonVide({
      id: a.id, taxe: a.taxe, annee: a.annee, acompte: !!a.acompte,
      commune: a.commune, departement: a.departement, nic: a.nic, reference: a.reference, role: a.role,
      dateLimite: a.dateLimite, dateRecouvrement: a.dateRecouvrement,
      montant: a.m, montantAPayer: num(inf.montantAPayer) || undefined, acompteVerse: num(inf.acompteVerse) || undefined,
      prelevement: a.prel, // OUI | MENSUEL | NON
      etatPaiement: a.etatPaiement, // paye | impaye | inconnu | (absent : à venir ou prélevé)
      paiement: a.paiement,
      echeanceDepassee: a.delai === 'passée' ? true : a.delai === 'à venir' ? false : undefined,
      montantN1: a.n1 ? a.n1.m : undefined,
      variation: a.n1 ? nonVide({ delta: Math.round(a.d.delta * 100) / 100, pct: Math.round(a.d.pct * 10) / 10, hausse: !!a.hausse, baisse: !!a.baisse, verdict: a.d.verdict, verdictType: a.d.verdictType }) : undefined,
      cfe: a.cfe ? nonVide({ baseMinimum: a.cfe.bm, baseMinimumMontant: a.cfe.bmM || undefined, anomalies: a.cfe.anomalies.length ? a.cfe.anomalies.map((x) => x.texte) : undefined }) : undefined,
      pdf: !!a.hasPdf,
    });
  }

  function tacheExport(t) {
    return nonVide({ id: t.id, categorie: t.cat, libelle: t.quoi, lieu: t.lieu, montant: t.montant || undefined, echeance: t.echeance, urgence: t.urgence, snoozed: t.snoozed || undefined, note: t.note || undefined });
  }

  // data : résultat de ACDB.loadAll(). opts : { annee, compte, anonyme }
  function build(data, opts = {}) {
    const annee = String(opts.annee || ACA.anneeCampagne());
    const c = ACA.campagne({ ...data, settings: { ...(data.settings || {}), compte: '' } }, { annee, compte: opts.compte || '' });
    const S = data.settings || {};
    const corresp = S.correspondance || {};
    const par = new Map();
    const dossier = (siren, nom) => {
      if (!par.has(siren)) {
        const d = (data.dossiers || []).find((x) => x.siren === siren) || {};
        const i = corresp[siren] || {};
        par.set(siren, { siren, nom: nom || d.nom || '', code: i.code || undefined, collaborateur: i.collaborateur || undefined, email: i.email || undefined,
          comptes: (d.comptes || []).map((ab) => (S.comptes && S.comptes[ab] && S.comptes[ab].nom) || ab), avis: [], creances: [], amr: [], actions: [], locauxVl: [] });
      }
      const x = par.get(siren); if (nom && !x.nom) x.nom = nom; return x;
    };
    for (const d of data.dossiers || []) dossier(d.siren, d.nom);
    for (const a of c.N) dossier(a.siren, a.nom).avis.push(avisExport(a));
    for (const r of c.dettes) dossier(r.siren, r.nom).creances.push(nonVide({ impot: r.impot, annee: r.annee, commune: r.commune, nic: r.nic, reference: r.reference, nature: r.nature, dateLimite: r.dateLimite, montantDu: r.montantDu, solde: r.solde }));
    for (const r of c.amr) dossier(r.siren, r.nom).amr.push(nonVide({ numero: r.amr, siret: r.siret, montant: r.montant }));
    for (const t of c.taches) if (!t.done) dossier(t.siren, t.nom).actions.push(tacheExport(t));
    for (const l of (data.vlResume && data.vlResume.locaux) || []) if (par.has(l.siren) || l.siren) dossier(l.siren, l.nom).locauxVl.push(nonVide({ invariant: l.invariant, adresse: l.adresse, ville: l.ville, statut: l.statut, enjeu: l.enjeu || undefined, phrase: l.phrase }));

    let liste = [...par.values()];
    if (opts.compte) { const ok = new Set(c.avis.map((a) => a.siren).concat((data.dossiers || []).filter((d) => (d.comptes || []).includes(opts.compte)).map((d) => d.siren))); liste = liste.filter((d) => ok.has(d.siren)); }
    if (opts.anonyme) liste = liste.map((d) => ({ ...d, siren: ACA.pseudo(d.siren), nom: ACA.pseudo(d.siren), email: undefined, code: undefined, collaborateur: undefined }));
    liste.forEach((d) => { for (const k of ['avis', 'creances', 'amr', 'actions', 'locauxVl']) if (!d[k].length) delete d[k]; });
    liste.sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr'));

    const ouvertes = c.taches.filter((t) => !t.done).length;
    const out = {
      schema: SCHEMA, generePar: 'Suivi Avis ' + (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest ? chrome.runtime.getManifest().version : ''),
      genereLe: new Date().toISOString(), annee,
      totaux: { dossiers: liste.length, avis: c.N.length, actionsOuvertes: ouvertes, creancesSoldeTotal: Math.round(c.dettes.reduce((t, r) => t + (r.solde || 0), 0) * 100) / 100 },
      calendrier: c.calendrier.map((e) => ({ date: e.date, titre: e.titre, jours: e.jours })),
      dossiers: liste,
    };
    return JSON.parse(JSON.stringify(out)); // retire les valeurs undefined
  }


  // Export complémentaire des PDF CFE conservés dans IndexedDB sur le poste.
  // Les autres taxes restent dans l'export JSON, mais leurs PDF ne sont pas joints.
  async function buildWithCfePdfs(data, opts = {}) {
    const out = build(data, opts);
    // Inclure aussi les anciens avis CFE présents localement avec leur PDF,
    // même s'ils ne font pas partie de la campagne courante exportée par build().
    const outputDossiers = new Map((out.dossiers || []).map(d => [String(d.siren), d]));
    for (const localAvis of (data.avis || [])) {
      if (String(localAvis.taxe || '').toUpperCase() !== 'CFE' || !localAvis.siren) continue;
      const localPdf = await ACDB.get('pdfs', localAvis.id);
      if (!localPdf?.blob) continue;
      let target = outputDossiers.get(String(localAvis.siren));
      if (!target) {
        const sourceDossier = (data.dossiers || []).find(d => String(d.siren) === String(localAvis.siren)) || {};
        target = { siren: String(localAvis.siren), nom: localAvis.nom || sourceDossier.nom || '', avis: [], creances: [], amr: [], actions: [], locauxVl: [] };
        out.dossiers.push(target);
        outputDossiers.set(String(localAvis.siren), target);
      }
      if (!(target.avis || []).some(a => String(a.id) === String(localAvis.id))) {
        target.avis ||= [];
        target.avis.push(avisExport(localAvis));
      }
    }
    const avisCfe = (out.dossiers || []).flatMap(d => (d.avis || [])
      .filter(a => String(a.taxe || '').toUpperCase() === 'CFE' ||
        String(a.id || '').toUpperCase().startsWith('CFE|'))
      .map(a => ({ siren: d.siren, avis: a })));
    const documents = [];
    let skippedTooLarge = 0;
    let missingLocalPdf = 0;
    let eligibleCfe = 0;
    const toBase64 = async value => {
      if (!value) return '';
      const blob = value instanceof Blob ? value : new Blob([value], { type: 'application/pdf' });
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let binary = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
      }
      return btoa(binary);
    };
    // Lire le magasin PDF une seule fois : cela évite de dépendre d'un indicateur
    // hasPdf parfois absent sur des avis anciens alors que le fichier est bien conservé.
    const localPdfs = new Map((await ACDB.all('pdfs')).map(row => [String(row.id), row]));
    for (const { siren, avis } of avisCfe) {
      eligibleCfe++;
      const saved = localPdfs.get(String(avis.id));
      if (!saved?.blob) { if (avis.pdf || avis.id) missingLocalPdf++; continue; }
      const blob = saved.blob instanceof Blob ? saved.blob : new Blob([saved.blob], { type: 'application/pdf' });
      if (blob.size > 15 * 1024 * 1024) { skippedTooLarge++; continue; }
      documents.push({
        siren, avisId: avis.id, taxe: 'CFE', annee: avis.annee || '',
        fileName: `CFE_${avis.annee || 'annee'}_${siren}_${String(avis.reference || avis.id).replace(/[^a-zA-Z0-9_-]/g, '').slice(-24)}.pdf`,
        mimeType: 'application/pdf',
        base64: await toBase64(blob),
      });
    }
    out.documents = documents;
    out.documentsMeta = {
      included: documents.length,
      eligibleCfe,
      missingLocalPdf,
      skippedTooLarge,
      scope: 'CFE uniquement',
    };
    return out;
  }

  // L'adresse de l'application de suivi doit rester sur ce poste : http(s)://localhost ou 127.0.0.1 uniquement
  function urlAutorisee(u) {
    try { const x = new URL(String(u || '').trim()); return /^https?:$/.test(x.protocol) && ['localhost', '127.0.0.1'].includes(x.hostname) ? x.href : ''; } catch { return ''; }
  }

  // Envoi (POST JSON) à l'application de suivi. Réglages : S.pont = { actif, url, jeton }
  async function pousser(data, pont, opts = {}) {
    const url = urlAutorisee(pont && pont.url);
    if (!url) throw new Error('Adresse invalide : seule une adresse locale (http://localhost:… ou http://127.0.0.1:…) est acceptée.');
    const headers = { 'Content-Type': 'application/json' };
    if (pont.jeton) headers.Authorization = 'Bearer ' + pont.jeton;
    const body = JSON.stringify(build(data, opts));
    const r = await fetch(url, { method: 'POST', headers, body, credentials: 'omit', cache: 'no-store' });
    if (!r.ok) throw new Error('L’application a répondu HTTP ' + r.status);
    return { ok: true, octets: body.length, at: Date.now() };
  }

  return { SCHEMA, build, buildWithCfePdfs, pousser, urlAutorisee };
})();
if (typeof self !== 'undefined') self.ACX = ACX;
