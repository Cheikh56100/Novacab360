// Suivi Avis — service d'arrière-plan : range sur le poste ce que la collecte transmet, suit l'avancement, met à jour la pastille.
'use strict';
// Code INSEE d'un bien lu dans GMBI (pour le cadastre) : département de la fiche + code commune des paramètres RVLLP
const _rvllp = {};
async function inseeDe(b) {
  try {
    const dep = ACVL.depCode((b.fiche || {}).departement) || ACVL.depCode(((b.ville || '').match(/\(([^)]+)\)/) || [])[1]); if (!dep) return '';
    if (!_rvllp[dep]) _rvllp[dep] = await ACVL.charger(dep);
    return ACCAD.insee(dep, ACVL.communeCode(_rvllp[dep], b.ville));
  } catch { return ''; }
}
importScripts('lib/db.js', 'lib/analyse.js', 'lib/export.js', 'lib/messages.js', 'lib/avistf.js', 'lib/vl.js', 'lib/cadastre.js', 'lib/mcp.js');

const HOST = 'https://cfspro.impots.gouv.fr/';
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});

// ---- État de la mise à jour en cours (gardé aussi en session pour survivre à une mise en veille du service) ----
const fresh = () => ({ running: false, phase: '', done: 0, total: 0, dejaLus: 0, aFaire: 0, faits: 0, label: '', eta: null, feed: [], logs: [], startedAt: 0, lastAt: 0, vuAt: 0, tabId: 0, nouveaux: 0, error: '', session: false, interrompu: false, retablir: null, retablis: 0, retabliAt: 0, vuAilleurs: 0, opts: null, last: null });
// Comptes impots.gouv (n° d'abonné) vus sur ce poste : enregistrés dans les réglages, nommables par l'utilisateur
const union = (a, b) => [...new Set([...(a || []), ...(b || [])].filter(Boolean))];
async function voirCompte(compte) {
  if (!compte) return;
  const S = await ACDB.settings(), c = { ...(S.comptes || {}) };
  if (c[compte] && Date.now() - (c[compte].vuAt || 0) < 3600e3) return;
  c[compte] = { ...(c[compte] || { nom: '' }), vuAt: Date.now() };
  await ACDB.saveSettings({ comptes: c, ...(S.abonne ? {} : { abonne: compte }) });
}
let RUN = fresh();
const ready = chrome.storage.session.get('run').then((o) => { if (o && o.run) RUN = { ...fresh(), ...o.run }; }).catch(() => {});
let saveT = null;
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => chrome.storage.session.set({ run: RUN }).catch(() => {}), 300); };
const broadcast = () => chrome.runtime.sendMessage({ type: 'ac:state', run: RUN }).catch(() => {});

const fromB64 = (s) => { const bin = atob(s); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return u8; };
const eur = (n) => Math.round(n || 0).toLocaleString('fr-FR') + ' €';

// Valeur locative : analyse des locaux professionnels en fin de mise à jour, résumé écrit dans meta/vlResume (lu par la liste de travail, le volet et le bandeau)
async function recalculerVl() {
  try {
    const data = await ACDB.loadAll();
    if (!(data.biens || []).length) return;
    const L = await ACVL.portefeuille({ biens: data.biens, avis: data.avis, saisies: data.vl || {}, annee: ACA.anneeCampagne(), correspondance: (data.settings || {}).correspondance || {}, cache: _rvllp, erreurs: {}, cadastre: data.cadastre || {} });
    await ACDB.put('meta', { key: 'vlResume', at: Date.now(), annee: String(ACA.anneeCampagne()), locaux: L.map(ACVL.resume) });
  } catch (e) { console.warn('Valeur locative : résumé non calculé', e); }
}
// Application de suivi des dossiers : envoi automatique (POST JSON local) en fin de mise à jour, si activé dans Réglages › Application de suivi
async function pousserPont(force) {
  try {
    const S = await ACDB.settings(); const p = S.pont || {};
    if (!p.url || (!p.actif && !force)) return { ok: false, off: true };
    const r = await ACX.pousser(await ACDB.loadAll(), p);
    await ACDB.saveSettings({ pont: { ...p, dernier: { ok: true, at: r.at, octets: r.octets } } });
    return r;
  } catch (e) {
    try { const S = await ACDB.settings(); await ACDB.saveSettings({ pont: { ...(S.pont || {}), dernier: { ok: false, at: Date.now(), erreur: e.message } } }); } catch {}
    return { ok: false, error: e.message };
  }
}
async function refreshBadge() {
  try {
    const data = await ACDB.loadAll();
    if (!data.avis.length) { await chrome.action.setBadgeText({ text: '' }); return 0; }
    const c = ACA.campagne(data, { annee: ACA.anneeCampagne() });
    const open = c.taches.filter((t) => !t.done && !t.snoozed).length;
    await chrome.action.setBadgeBackgroundColor({ color: '#0F766E' });
    await chrome.action.setBadgeText({ text: open ? String(open > 999 ? '999+' : open) : '' });
    return open;
  } catch (e) { return 0; }
}

const DETTES_VERIF_MIN = 2; // voir DETTES_VERIF dans lib/core.js
// Messages envoyés par la lecture en cours : chacun prouve qu'elle est vivante, et donne l'onglet où elle tourne
const DE_LA_LECTURE = new Set(['ac:progress', 'ac:log', 'ac:avis', 'ac:dossier', 'ac:dettes', 'ac:paiements', 'ac:biens', 'ac:dossierList', 'ac:getKnown']);
async function handle(msg, sender) {
  await ready;
  if (RUN.running && sender && sender.tab && DE_LA_LECTURE.has(msg.type)) {
    RUN.lastAt = RUN.vuAt = Date.now();
    if (RUN.tabId !== sender.tab.id) { RUN.tabId = sender.tab.id; garderOnglet(sender.tab.id, true); }
  }
  switch (msg.type) {
    case 'ac:getKnown': {
      // Un avis dont le PDF n'était pas le bon (autre dossier) n'est pas « connu » : il sera retéléchargé
      const lus = (await ACDB.all('avis')).filter((a) => { const c = (a.infos && a.infos.controle) || ''; return /SIREN PDF \d+ ≠|référence PDF \S+ ≠|référence .* absente du PDF|PDF non récupéré/.test(c) || (/dénomination .* non trouvée/.test(c) && /montant PDF/.test(c)); });
      const douteux = new Set(lus.map((a) => a.id));
      const ids = (await ACDB.keys('pdfs')).filter((id) => !douteux.has(id));
      const dossiers = Object.fromEntries((await ACDB.all('dossiers')).map((x) => [x.siren, { annees: x.annees, checkedAt: x.checkedAt, tfAt: x.tfAt, cfeAt: x.cfeAt, dettesAt: x.dettesAt, amrAt: x.amrAt, amrIndispo: x.amrIndispo, amrN: x.amrN, gmbiAt: x.gmbiAt, gmbiIndispo: x.gmbiIndispo }]));
      // … et la page de l'impôt concerné est relue dès la prochaine mise à jour, même rapide
      for (const a of lus) { const k = dossiers[a.siren]; if (k) k[a.taxe === 'TF' ? 'tfAt' : 'cfeAt'] = 0; }
      for (const x of await ACDB.all('dossiers')) if (dossiers[x.siren]) dossiers[x.siren].payAt = x.payAt;
      // Dettes enregistrées sans le contrôle du dossier (lues avant la 6.2, ou jamais vérifiées) : relues d'office, même par une mise à jour rapide
      // … de même pour les dettes retirées à la main (« Retirer ces dettes non contrôlées ») : si le dossier est bien dans l'espace, ses vraies dettes reviennent
      for (const x of await ACDB.all('dettes')) if ((!(x.verif >= DETTES_VERIF_MIN) || x.retireAt) && dossiers[x.siren]) dossiers[x.siren].dettesAt = 0;
      // Relecture adaptative des dettes et des paiements : dossiers où quelque chose reste ouvert (lus chaque jour) ; les autres une fois par semaine
      try {
        const S = await ACDB.settings();
        if (S.fraicheur !== 'quotidienne') {
          const { aPayer, dette } = ACA.suivi(await ACDB.loadAll());
          for (const [siren, k] of Object.entries(dossiers)) { k.payLent = !aPayer.has(siren); k.detLent = !aPayer.has(siren) && !dette.has(siren); }
        }
      } catch (e) { console.warn('Relecture adaptative non calculée', e); }
      const cycle = await ACDB.get('meta', 'cycle');
      return { ids, dossiers, cycleStart: cycle ? cycle.startedAt : 0 };
    }
    case 'ac:avis': {
      const r = msg.record, old = await ACDB.get('avis', r.id);
      const rec = { ...(old || {}), ...r, infos: r.infos || (old && old.infos) || null, firstSeenAt: (old && old.firstSeenAt) || Date.now(), hasPdf: !!((old && old.hasPdf) || msg.pdf), comptes: union(old && old.comptes, [r.compte]) };
      delete rec.compte;
      if (msg.rejet) { rec.hasPdf = false; await ACDB.del('pdfs', r.id); } // PDF d'un autre dossier : jamais conservé
      await ACDB.put('avis', rec);
      if (msg.pdf) await ACDB.put('pdfs', { id: r.id, blob: fromB64(msg.pdf), suite: msg.suite ? fromB64(msg.suite) : null, at: Date.now() });
      if (msg.nouveau) {
        RUN.nouveaux++;
        RUN.feed.unshift({ at: Date.now(), title: `${r.nom}`, sub: `${ACA.TAXE_LABEL[r.taxe]} ${r.annee}${r.acompte ? ' (acompte)' : ''} · ${r.commune || ''} · ${eur(r.infos && r.infos.montantImpot || r.montant)}` });
        RUN.feed = RUN.feed.slice(0, 8);
        save(); broadcast();
      }
      return { ok: true };
    }
    case 'ac:dettes':
    {
      const old = await ACDB.get('dettes', msg.siren);
      await ACDB.put('dettes', { siren: msg.siren, nom: msg.nom, rows: msg.rows || (old && old.rows) || [], total: msg.total ?? (old && old.total) ?? 0, amr: msg.amr || (msg.amr === null && old ? old.amr : []) || [], amrIndispo: msg.amrIndispo !== undefined ? msg.amrIndispo : (old && old.amrIndispo) || '', at: Date.now(), comptes: union(old && old.comptes, [msg.compte]),
        // niveau de contrôle des dettes (rows) : celui de cette lecture, sinon celui de la lecture conservée
        verif: msg.rows ? (msg.verif || 0) : ((old && old.verif) || 0) });
    }
      return { ok: true };
    case 'ac:paiements': {
      // Paiements d'impôts locaux de l'année (Compte fiscal › Synthèses) : remplacés en bloc pour l'année lue, les autres années conservées
      const old = await ACDB.get('paiements', msg.siren);
      const rows = [...((old && old.rows) || []).filter((r) => r.anneeLue !== String(msg.annee)), ...(msg.rows || []).map((r) => ({ ...r, anneeLue: String(msg.annee) }))];
      await ACDB.put('paiements', { siren: msg.siren, nom: msg.nom, rows, at: Date.now(), comptes: union(old && old.comptes, [msg.compte]) });
      return { ok: true };
    }
    case 'ac:biens': {
      // Biens immobiliers du dossier (fiches GMBI) : remplacés en bloc à chaque lecture ; les saisies de l'utilisateur (occupant, hypothèses) sont dans meta/vl, pas ici
      const oldB = await ACDB.get('biens', msg.siren);
      const recB = { siren: msg.siren, nom: msg.nom, biens: msg.biens || [], attendues: msg.attendues || [], indispo: msg.indispo || '', at: Date.now(), comptes: union(oldB && oldB.comptes, [msg.compte]) };
      await ACDB.put('biens', recB);
      // Cadastre (IGN) : parcelle et bâti de chaque local professionnel, en tâche de fond, sauf si désactivé dans Réglages
      ACDB.settings().then((S) => { if (S.cadastre === false) return; return ACCAD.completer([recB], { inseeDe: inseeDe }); }).catch(() => {});
      return { ok: true };
    }
    case 'ac:dossier': {
      const old = await ACDB.get('dossiers', msg.siren);
      const { type, compte, ...rest } = msg;
      await ACDB.put('dossiers', { ...(old || {}), ...rest, annees: { ...((old && old.annees) || {}), ...(msg.annees || {}) }, checkedAt: msg.checkedAt || Date.now(), comptes: union(old && old.comptes, [compte]) });
      return { ok: true };
    }
    case 'ac:dossierList': {
      // « complete » : la liste contient autant de dossiers que le site en annonce ; seule une liste complète permet de dire qu'un dossier a quitté l'espace.
      // Chute brutale du nombre annoncé par le site (constaté le 11/11/2026 : 490 au lieu de 880, revenu à 879 une heure après) : on prévient,
      // et cette liste n'est pas tenue pour complète.
      const old = await ACDB.get('meta', 'dossierList');
      const n = (msg.list || []).length, avant = old && old.list && (old.compte || '') === (msg.compte || '') ? old.list.length : 0;
      const chute = avant >= 20 && n < avant * 0.8;
      if (chute) { RUN.logs.unshift({ at: Date.now(), level: 'warn', text: `Le site annonce ${n} dossiers, contre ${avant} à la lecture précédente. Si vos habilitations n’ont pas changé, la liste rendue par le site est sans doute incomplète : relancez une mise à jour un peu plus tard.` }); RUN.listeChute = { n, avant }; save(); broadcast(); }
      await ACDB.put('meta', { key: 'dossierList', list: msg.list || [], at: Date.now(), compte: msg.compte || '', annonces: msg.annonces || 0, complete: msg.complete === true && !chute, precedent: avant });
      await voirCompte(msg.compte);
      return { ok: true };
    }
    case 'ac:started': {
      RUN = { ...fresh(), running: true, startedAt: Date.now(), lastAt: Date.now(), tabId: msg.tabId || 0, phase: 'liste', label: 'Démarrage…', last: RUN.last, opts: msg.opts || null, retablis: msg.retablis || 0, retabliAt: msg.retabliAt || 0 };
      if (msg.retablis) RUN.logs.unshift({ at: Date.now(), level: 'info', text: 'Session rétablie par un simple retour à l’accueil, sans identifiants : la mise à jour reprend' });
      if (RUN.tabId) garderOnglet(RUN.tabId, true);
      // Cycle de mise à jour : ouvert au premier lancement, fermé quand une mise à jour du cabinet va au bout ; une interruption laisse le cycle ouvert (reprise sans relecture).
      // « Tout relire » ouvre un nouveau cycle : si elle est interrompue, la reprise ne relit que ce qu'elle n'a pas encore lu.
      if (!(msg.opts && msg.opts.unique) && ((msg.opts && msg.opts.complet) || !(await ACDB.get('meta', 'cycle')))) await ACDB.put('meta', { key: 'cycle', startedAt: Date.now() });
      save(); broadcast();
      return { ok: true };
    }
    case 'ac:progress':
      Object.assign(RUN, { running: true, error: '', interrompu: false, phase: msg.phase, done: msg.done, total: msg.total, dejaLus: msg.dejaLus || 0, aFaire: msg.aFaire || 0, faits: msg.faits || 0, label: msg.label, eta: msg.eta ?? null, ralenti: msg.ralenti || 0 });
      if (!RUN.startedAt) RUN.startedAt = Date.now();
      if (msg.compte && RUN.compte !== msg.compte) { RUN.compte = msg.compte; voirCompte(msg.compte); }
      save(); broadcast();
      return { ok: true };
    case 'ac:log':
      RUN.logs.unshift({ at: Date.now(), level: msg.level, text: msg.text }); RUN.logs = RUN.logs.slice(0, 50);
      save();
      return { ok: true };
    case 'ac:done': {
      const run = { at: Date.now(), stats: msg.stats, duree: msg.duree, annee: msg.annee, scope: msg.scope ? msg.scope.length : null, stopped: !!msg.stopped, complet: !!msg.complet, compte: msg.compte || '', dejaLus: msg.dejaLus || 0, unique: msg.unique || '', logs: RUN.logs.slice(0, 50) };
      await ACDB.put('runs', run);
      // mise à jour allée au bout : le prochain lancement ouvre un nouveau cycle (règle des 20 h) ; l'actualisation d'un seul client ne touche pas au cycle
      if (!msg.stopped && !msg.unique) await ACDB.del('meta', 'cycle');
      await voirCompte(msg.compte);
      await recalculerVl();
      const open = await refreshBadge();
      if (!msg.unique) pousserPont(false);
      garderOnglet(RUN.tabId, false);
      RUN = { ...RUN, running: false, done: RUN.total, eta: null, opts: null, session: false, last: { ...run, open } };
      if ((msg.duree || 0) > 60 && !msg.unique) notify('fin', 'Mise à jour terminée', `${run.stats.dossiers} dossiers lus · ${open} action${open > 1 ? 's' : ''} dans votre liste de travail.`, 'a-traiter');
      save(); broadcast();
      return { ok: true };
    }
    case 'ac:error': {
      // Session expirée : les réglages du lancement sont gardés, la mise à jour repart dès que la session est de nouveau active
      garderOnglet(RUN.tabId, false);
      RUN = { ...RUN, running: false, error: msg.text || 'Erreur', eta: null, session: !!msg.session, opts: msg.session ? RUN.opts : null };
      if (msg.stats && msg.stats.dossiers) await ACDB.put('runs', { at: Date.now(), stats: msg.stats, error: msg.text, stopped: true });
      if (msg.session && RUN.opts && !RUN.opts.unique) {
        // Souvent, le site affiche « session expirée » alors qu'un simple retour à l'accueil suffit, sans ressaisir d'identifiants.
        // Suivi Avis fait ce retour à l'accueil une fois, dans l'onglet de lecture, comme le ferait l'utilisateur d'un clic :
        // si le site rend la main, la mise à jour reprend ; s'il demande les identifiants, Suivi Avis s'arrête et prévient.
        // Jamais plus de 6 fois par mise à jour, et jamais deux fois en moins de 2 minutes (le site ne rend alors pas vraiment la main).
        const possible = RUN.tabId && (RUN.retablis || 0) < RETABLIS_MAX && Date.now() - (RUN.retabliAt || 0) > 2 * 60e3;
        if (possible) {
          RUN.retablir = { at: Date.now(), essai: (RUN.retablis || 0) + 1 };
          RUN.error = 'Session expirée : Suivi Avis retourne à l’accueil de l’espace professionnel pour voir si le site rend la main sans identifiants…';
          const id = RUN.tabId;
          setTimeout(() => chrome.tabs.update(id, { url: HOST + 'mire/accueil.do' }).catch(() => abandonRetablir('onglet impots.gouv introuvable')), 1500);
          setTimeout(() => { if (RUN.retablir) abandonRetablir('pas de réponse du site'); }, 45e3);
        } else prevenirSession();
      }
      await refreshBadge();
      save(); broadcast();
      return { ok: true };
    }
    case 'ac:siteInfo': {
      const hidden = (await chrome.storage.session.get('hideBanner')).hideBanner || {};
      if (hidden[msg.siren]) return { n: 0 };
      const data = await ACDB.loadAll();
      if (data.settings.banner === false || !data.avis.length) return { n: 0 };
      const c = ACA.campagne(data, { annee: ACA.anneeCampagne() });
      const open = c.taches.filter((t) => t.siren === msg.siren && !t.done && !t.snoozed);
      const lib = Object.fromEntries(c.CATS.map((k) => [k.key, k.titre.toLowerCase()]));
      const cnt = {}; open.forEach((t) => { cnt[t.cat] = (cnt[t.cat] || 0) + 1; });
      return { n: open.length, resume: Object.entries(cnt).map(([k, v]) => `${v > 1 ? v + ' × ' : ''}${lib[k]}`).join(' · ') };
    }
    case 'ac:hideBanner': {
      const hidden = (await chrome.storage.session.get('hideBanner')).hideBanner || {};
      hidden[msg.siren] = true; await chrome.storage.session.set({ hideBanner: hidden });
      return { ok: true };
    }
    case 'ac:openApp':
      await openApp(msg.hash || '');
      return { ok: true };
    case 'ac:gotoSite': {
      // Sélectionne le dossier dans l'onglet impots.gouv (ouvert ou à ouvrir), puis affiche la page demandée
      // Jamais pendant une mise à jour : changer de dossier sur le site fausserait la lecture en cours
      if (RUN.running) return { ok: false, error: 'Mise à jour en cours : ouvrez le dossier sur impots.gouv une fois la mise à jour terminée.' };
      let [tab] = await chrome.tabs.query({ url: HOST + '*' });
      if (!tab) { tab = await chrome.tabs.create({ url: HOST + 'mire/accueil.do' }); return { ok: false, error: 'Espace professionnel ouvert : connectez-vous puis cliquez à nouveau.' }; }
      await chrome.tabs.update(tab.id, { active: true }); chrome.windows.update(tab.windowId, { focused: true }).catch(() => {});
      const ask = () => chrome.tabs.sendMessage(tab.id, { type: 'ac:goto', siren: msg.siren, page: msg.page });
      try { return await ask(); } catch {}
      try { await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.bundle.js'] }); return await ask(); } catch (e) { return { ok: false, error: 'Onglet impots.gouv injoignable : rechargez-le.' }; }
    }
    case 'ac:majClient': {
      // Actualiser un seul client depuis sa fiche : toutes ses pages relues (avis, dettes, documents à payer, paiements, biens), en quelques secondes
      if (RUN.running) return { ok: false, error: 'Une mise à jour est déjà en cours : attendez la fin.' };
      const tabs = await chrome.tabs.query({ url: HOST + '*' });
      const tab = tabs.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0))[0];
      if (!tab) return { ok: false, error: 'Ouvrez votre espace professionnel impots.gouv et connectez-vous, puis cliquez à nouveau.' };
      const ask = (m) => chrome.tabs.sendMessage(tab.id, m);
      let st = null;
      try { st = await ask({ type: 'ac:ping' }); } catch { try { await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.bundle.js'] }); st = await ask({ type: 'ac:ping' }); } catch { return { ok: false, error: 'Onglet impots.gouv injoignable : rechargez-le.' }; } }
      if (!st || st.login || st.expired) return { ok: false, error: 'Session impots.gouv expirée : reconnectez-vous dans l’onglet impots.gouv, puis cliquez à nouveau.' };
      if (st.running) return { ok: false, error: 'Une lecture est déjà en cours dans l’onglet impots.gouv.' };
      const S = await ACDB.settings();
      const opts = { annee: ACA.anneeCampagne(), taxes: ['TF', 'CFE'], delay: 60, complet: true, dettes: true, amr: S.amr !== false, biens: S.biens !== false, paiements: true, scope: [msg.siren], unique: { siren: msg.siren, nom: msg.nom || '' } };
      RUN = { ...fresh(), running: true, startedAt: Date.now(), lastAt: Date.now(), tabId: tab.id, phase: 'dossiers', total: 1, aFaire: 1, label: 'Actualisation de ' + (msg.nom || msg.siren), last: RUN.last, opts };
      save(); broadcast();
      try { await ask({ type: 'ac:start', opts }); } catch (e) { RUN = { ...RUN, running: false, opts: null }; save(); broadcast(); return { ok: false, error: 'Onglet impots.gouv injoignable : rechargez-le.' }; }
      return { ok: true };
    }
    case 'ac:habilRun': {
      // Lecture des habilitations dans l'onglet impots.gouv (jamais pendant une mise à jour)
      if (RUN.running) return { ok: false, error: 'Mise à jour en cours : lisez les habilitations une fois terminée.' };
      const [tab] = await chrome.tabs.query({ url: HOST + '*' });
      if (!tab) return { ok: false, error: 'Ouvrez d’abord votre espace professionnel impots.gouv et connectez-vous.' };
      const ask = () => chrome.tabs.sendMessage(tab.id, { type: 'ac:habilitations' });
      try { return await ask(); } catch {}
      try { await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.bundle.js'] }); return await ask(); } catch (e) { return { ok: false, error: 'Onglet impots.gouv injoignable : rechargez-le.' }; }
    }
    case 'ac:habil': {
      // Habilitations conservées par compte impots.gouv (meta habil:<abonné>), puis fusionnées dans meta habil (lignes [siren, service, rôle, état, compte, détail])
      const d = msg.data || {}, ab = d.abonne || 'inconnu';
      await ACDB.put('meta', { key: 'habil:' + ab, at: d.at || Date.now(), abonne: ab, noms: d.noms || {}, echecs: d.echecs || [], rows: d.rows || [] });
      await fusionnerHabil();
      await voirCompte(d.abonne);
      chrome.runtime.sendMessage({ type: 'ac:habilDone', n: (d.rows || []).length, echecs: d.echecs || [] }).catch(() => {});
      return { ok: true };
    }
    case 'ac:oublierCompte': {
      // Retire un compte impots.gouv : ses données ne sont gardées que si un autre compte les a aussi lues
      const ab = msg.compte; if (!ab) return { ok: false };
      let n = 0;
      for (const st of ['avis', 'dossiers', 'dettes', 'biens', 'paiements']) {
        for (const r of await ACDB.all(st)) {
          if (!(r.comptes || []).includes(ab)) continue;
          const reste = r.comptes.filter((x) => x !== ab);
          if (reste.length) await ACDB.put(st, { ...r, comptes: reste });
          else { await ACDB.del(st, st === 'avis' ? r.id : r.siren); if (st === 'avis') await ACDB.del('pdfs', r.id); n++; }
        }
      }
      await ACDB.del('meta', 'habil:' + ab); await fusionnerHabil();
      const S = await ACDB.settings(), c = { ...(S.comptes || {}) }; delete c[ab];
      await ACDB.saveSettings({ comptes: c, compte: S.compte === ab ? '' : S.compte });
      await recalculerVl(); await refreshBadge();
      return { ok: true, supprimes: n };
    }
    case 'ac:pousser':
      return await pousserPont(true);
    case 'ac:mcpToggle':
      if (msg.on) await ACMCP.connect(true); else ACMCP.disconnect('off');
      return ACMCP.status();
    case 'ac:mcpStatus':
      return ACMCP.status();
    case 'ac:getState':
      verifierLecture(false);
      return { run: RUN };
    case 'ac:verifierLecture':
      await verifierLecture(true);
      return { run: RUN };
    case 'ac:resetState':
      RUN = { ...fresh(), last: RUN.last }; save(); broadcast();
      return { ok: true };
    case 'ac:refreshBadge':
      return { open: await refreshBadge() };
    case 'ac:pageSeen':
      if (RUN.retablir && !RUN.running && sender && sender.tab && sender.tab.id === RUN.tabId) reprendreApresRetour(sender.tab.id, msg.state || {});
      // Une page de l'espace professionnel vient de s'afficher dans un AUTRE onglet que celui qui lit : l'utilisateur consulte le site.
      // Le site ne retient qu'un dossier à la fois pour toute la session : la mise à jour se met en pause (voir ac:peutLire) et l'onglet consulté affiche un bandeau.
      if (RUN.running && RUN.tabId && sender && sender.tab && sender.tab.id !== RUN.tabId) { RUN.vuAilleurs = Date.now(); save(); return { ok: true, lecture: true, calmeMin: Math.max(1, Math.round(calme() / 60e3)) }; }
      return { ok: true };
    case 'ac:peutLire': {
      // Demandé par la lecture avant chaque dossier : attendre tant que l'utilisateur a chargé une page du site dans un autre onglet depuis moins de « calme »
      const reste = (RUN.vuAilleurs || 0) + calme() - Date.now();
      return { attendre: reste > 0 ? reste : 0 };
    }
    default:
      return undefined;
  }
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || typeof msg.type !== 'string' || !msg.type.startsWith('ac:')) return;
  if (['ac:ping', 'ac:detect', 'ac:start', 'ac:stop', 'ac:state', 'ac:goto', 'ac:mcpState', 'ac:dataChanged'].includes(msg.type)) return; // destinés à l'onglet ou au volet
  handle(msg, sender).then((r) => reply(r), (e) => reply({ ok: false, error: e.message }));
  return true;
});

// Fusion des habilitations de tous les comptes lus : services communs indexés, lignes [siren, service, rôle, état (1 actif, 2 veille, 3 supprimé), compte, détail]
async function fusionnerHabil() {
  const all = (await ACDB.all('meta')).filter((m) => String(m.key).startsWith('habil:'));
  if (!all.length) { await ACDB.del('meta', 'habil'); return; }
  const services = [...new Set(all.flatMap((h) => h.rows.map((r) => r.service)))].sort((a, b) => a.localeCompare(b, 'fr'));
  const ix = Object.fromEntries(services.map((x, i) => [x, i]));
  const comptes = all.map((h) => h.abonne), noms = Object.assign({}, ...all.map((h) => h.noms || {}));
  const rows = all.flatMap((h, ci) => h.rows.map((r) => [r.siren, ix[r.service], r.role, r.etat === 'Actif' ? 1 : r.etat === 'En veille' ? 2 : 3, ci, r.detail || 0]));
  await ACDB.put('meta', { key: 'habil', at: Math.max(...all.map((h) => h.at || 0)), abonne: all.length === 1 ? all[0].abonne : '', comptes, lectures: Object.fromEntries(all.map((h) => [h.abonne, h.at])), echecs: all.flatMap((h) => (h.echecs || []).map((e) => `${h.abonne} : ${e}`)), services, noms, rows });
}

// Après installation ou mise à jour : injecter le script dans les onglets impots.gouv déjà ouverts (évite de devoir recharger la page)
chrome.runtime.onInstalled.addListener(async (d) => {
  try {
    const tabs = await chrome.tabs.query({ url: HOST + '*' });
    for (const t of tabs) chrome.scripting.executeScript({ target: { tabId: t.id }, files: ['content.bundle.js'] }).catch(() => {});
  } catch {}
  refreshBadge();
  if (d.reason === 'install') chrome.tabs.create({ url: chrome.runtime.getURL('app.html#bienvenue') });
});
chrome.runtime.onStartup.addListener(refreshBadge);

// ---- Ouvrir l'application (onglet déjà ouvert de préférence) ----
async function openApp(hash) {
  const url = chrome.runtime.getURL('app.html') + (hash ? '#' + hash : '');
  let ctx = []; try { ctx = await chrome.runtime.getContexts({ contextTypes: ['TAB'] }); } catch {}
  const c = ctx.find((x) => x.documentUrl && x.documentUrl.startsWith(chrome.runtime.getURL('app.html')));
  if (c) { await chrome.tabs.update(c.tabId, { active: true, url }); chrome.windows.update(c.windowId, { focused: true }).catch(() => {}); }
  else await chrome.tabs.create({ url });
}

// ---- Alertes (notifications du navigateur) ----
async function notify(id, title, message, hash) {
  try {
    const s = await ACDB.settings(); if (s.notif === false) return;
    await chrome.notifications.create('ac:' + id + ':' + Date.now(), { type: 'basic', iconUrl: 'icons/icon128.png', title, message, priority: 1 });
    const m = (await chrome.storage.local.get('notifHash')).notifHash || {}; m[id] = hash || ''; await chrome.storage.local.set({ notifHash: m });
  } catch {}
}
chrome.notifications.onClicked.addListener(async (nid) => {
  const id = nid.split(':')[1]; const m = (await chrome.storage.local.get('notifHash')).notifHash || {};
  openApp(m[id] || 'a-traiter'); chrome.notifications.clear(nid);
});
// Une fois par alerte : échéances proches (J-7 et J-1) pour les clients qui paient eux-mêmes, avis de solde de CFE attendus
async function verifierAlertes() {
  try {
    const data = await ACDB.loadAll(); if (!data.avis.length || data.settings.notif === false) return;
    const annee = ACA.anneeCampagne(), c = ACA.campagne(data, { annee, scope: data.settings.scope === 'moi' ? 'moi' : undefined });
    const sent = (await chrome.storage.local.get('notifSent')).notifSent || {};
    const once = async (key, title, text, hash) => { if (sent[key]) return; sent[key] = Date.now(); await notify(key.replace(/[^a-z0-9]/gi, ''), title, text, hash); };
    const rem = c.taches.filter((t) => t.cat === 'prevenir' && !t.done && !t.snoozed && t.avis && t.avis.jours !== null);
    const byDate = {}; rem.forEach((t) => { (byDate[t.avis.dateLimite] = byDate[t.avis.dateLimite] || []).push(t); });
    for (const [date, l] of Object.entries(byDate)) {
      const j = l[0].avis.jours, cl = new Set(l.map((t) => t.siren)).size;
      if (j >= 0 && j <= 1) await once(`ech1:${date}`, `Échéance du ${date} ${j === 0 ? 'aujourd’hui' : 'demain'}`, `${cl} client${cl > 1 ? 's' : ''} sans prélèvement automatique n’${cl > 1 ? 'ont' : 'a'} pas encore été prévenu${cl > 1 ? 's' : ''}.`, 'a-traiter/prevenir');
      else if (j >= 2 && j <= 7) await once(`ech7:${date}`, `Échéance du ${date} dans ${j} jours`, `${cl} client${cl > 1 ? 's' : ''} doi${cl > 1 ? 'vent' : 't'} payer eux-mêmes : prévenez-les en un clic.`, 'a-traiter/prevenir');
    }
    const auj = new Date(), d3 = new Date(annee, 10, 3), d15 = new Date(annee, 11, 15);
    const cfeN = c.N.filter((a) => a.taxe === 'CFE' && !a.acompte).length;
    if (auj >= d3 && auj <= d15 && !cfeN) { const k = `cfe:${annee}:${Math.floor((auj - d3) / (3 * 864e5))}`; await once(k, 'Avis de solde de CFE attendus', 'Les avis de solde de CFE sont mis en ligne début novembre : lancez une mise à jour depuis votre espace professionnel.', 'a-traiter'); }
    await chrome.storage.local.set({ notifSent: sent });
  } catch {}
}
// ---- Consultation du site pendant une mise à jour : durée sans page consultée avant de reprendre ----
const CALME_MS = 3 * 60e3;
const calme = () => (RUN.opts && RUN.opts.calme) || CALME_MS;

// ---- Session expirée : retour à l'accueil, puis reprise si le site rend la main sans identifiants ----
const RETABLIS_MAX = 6;
function prevenirSession() {
  notify('session' + Date.now(), 'Suivi Avis : reconnectez-vous à impots.gouv', `La session a expiré après ${(RUN.dejaLus || 0) + (RUN.faits || 0)} dossiers sur ${RUN.total || '?'}. Reconnectez-vous dans l’onglet impots.gouv : la mise à jour reprendra où elle s’est arrêtée.`, '');
}
function abandonRetablir(motif) {
  if (!RUN.retablir) return;
  RUN = { ...RUN, retablir: null, error: 'Session expirée : reconnectez-vous à l’espace professionnel' };
  RUN.logs.unshift({ at: Date.now(), level: 'warn', text: `Retour à l’accueil sans effet (${motif}) : le site demande de se reconnecter` });
  prevenirSession(); save(); broadcast();
}
let repriseEnCours = false;
async function reprendreApresRetour(tabId, state) {
  if (repriseEnCours) return; repriseEnCours = true;
  try {
    if (state.login || state.expired) return abandonRetablir('page de connexion');
    // La page d'accueil s'affiche : on vérifie que la session permet vraiment de lire (jeton et liste des dossiers) avant de relancer
    let d = null; try { d = await chrome.tabs.sendMessage(tabId, { type: 'ac:detect' }); } catch {}
    if (!RUN.retablir || RUN.running) return;
    if (!d || !d.ok) return abandonRetablir('session non rétablie');
    const opts = { ...RUN.opts, complet: false }, essai = RUN.retablir.essai;
    await handle({ type: 'ac:started', opts, tabId, retablis: essai, retabliAt: Date.now() });
    await chrome.tabs.sendMessage(tabId, { type: 'ac:start', opts });
  } catch (e) { abandonRetablir(e.message); } finally { repriseEnCours = false; }
}
// Le retour à l'accueil a mené hors de l'espace professionnel (page de connexion, sur un autre domaine) : il faut les identifiants, on s'arrête là
chrome.tabs.onUpdated.addListener((tabId, info, tab) => { if (RUN.retablir && tabId === RUN.tabId && info.status === 'complete' && !((tab && tab.url) || '').startsWith(HOST)) abandonRetablir('page de connexion'); }); // l'adresse d'une page hors de l'espace professionnel n'est pas visible de l'extension

// ---- Garde de la mise à jour ----
// La lecture tourne dans l'onglet impots.gouv. Si cet onglet est rechargé, fermé ou endormi par le navigateur, ou si l'ordinateur
// se met en veille, elle s'arrête sans pouvoir prévenir : avant la 6.2, le volet restait alors sur « en cours » indéfiniment.
// On vérifie donc que l'onglet lit toujours : à chaque événement de l'onglet, à l'ouverture du volet, et chaque minute après 2 minutes de silence.
const SILENCE_MAX = 2 * 60e3, DEMARRAGE = 20e3;
const MSG_INTERRUPTION = 'la lecture s’est arrêtée dans l’onglet impots.gouv (page rechargée ou fermée, onglet mis en veille par le navigateur, ou ordinateur en veille)';
// L'onglet qui lit n'est pas « endormi » par le navigateur pour économiser la mémoire ; il redevient normal à la fin
function garderOnglet(tabId, garder) { if (tabId) chrome.tabs.update(tabId, { autoDiscardable: !garder }).catch(() => {}); }
const pingOnglet = (id) => Promise.race([chrome.tabs.sendMessage(id, { type: 'ac:ping' }).catch(() => null), new Promise((r) => setTimeout(() => r(undefined), 4000))]);
// true : une lecture tourne ; false : aucune ; null : impossible de savoir (onglet figé), on réessaiera
async function lectureVivante() {
  let tabs = []; try { tabs = await chrome.tabs.query({ url: HOST + '*' }); } catch { return null; }
  let incertain = false;
  for (const t of tabs) {
    const st = await pingOnglet(t.id);
    if (st && st.running) { if (RUN.tabId !== t.id) RUN.tabId = t.id; return true; }
    if (st === undefined) incertain = true;
  }
  return incertain ? null : false;
}
let verifEnCours = false;
async function verifierLecture(force) {
  await ready;
  if (!RUN.running || verifEnCours) return;
  const depuis = Date.now() - (RUN.lastAt || RUN.startedAt || 0);
  // La lecture démarre et l'onglet n'a encore rien envoyé : on lui laisse 20 s, puis on revérifie
  const age = Date.now() - (RUN.startedAt || 0);
  if (!RUN.vuAt && age < DEMARRAGE) { if (force) setTimeout(() => verifierLecture(true), DEMARRAGE - age + 500); return; }
  if (!force && depuis < SILENCE_MAX) return;
  verifEnCours = true;
  try {
    const vivante = await lectureVivante();
    if (!RUN.running) return;
    if (vivante === true) { RUN.lastAt = Date.now(); save(); return; } // lente mais vivante (longue page, attente du réseau)
    if (vivante === null && depuis < 10 * 60e3) return;
    const unique = RUN.opts && RUN.opts.unique;
    garderOnglet(RUN.tabId, false);
    RUN = { ...RUN, running: false, eta: null, error: MSG_INTERRUPTION, interrompu: true, session: false, opts: unique ? null : RUN.opts };
    if (RUN.faits) ACDB.put('runs', { at: Date.now(), stats: { dossiers: (RUN.dejaLus || 0) + (RUN.faits || 0) }, error: MSG_INTERRUPTION, stopped: true }).catch(() => {});
    refreshBadge();
    save(); broadcast();
  } finally { verifEnCours = false; }
}
chrome.tabs.onRemoved.addListener((tabId) => { if (RUN.running && (!RUN.tabId || RUN.tabId === tabId)) setTimeout(() => verifierLecture(true), 1000); });
// Page rechargée ou changée dans l'onglet qui lit : le script de lecture a disparu ; un simple changement d'ancre le laisse vivant (le ping le dira)
chrome.tabs.onUpdated.addListener((tabId, info) => { if (RUN.running && RUN.tabId === tabId && (info.status === 'loading' || info.discarded)) setTimeout(() => verifierLecture(true), 4000); });

chrome.alarms.create('ac-alertes', { delayInMinutes: 1, periodInMinutes: 360 });
// Connexion à Claude : tentative au démarrage puis chaque minute tant qu'elle est activée et absente
chrome.alarms.create('ac-mcp', { delayInMinutes: 1, periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'ac-alertes') verifierAlertes(); if (a.name === 'ac-mcp') { ACMCP.connect(); verifierLecture(false); } });
self.handleRun = (m) => handle(m);
self.getRun = () => RUN;
ACMCP.connect();
