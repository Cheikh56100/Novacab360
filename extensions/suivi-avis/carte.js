// Suivi Avis — page « Carte » (6.3) : plan IGN avec les rues, secteurs d'évaluation des locaux professionnels section par section,
// recherche par adresse, par client du cabinet et, sur demande, dans l'annuaire public des entreprises.
//
// Ce qui sort du poste :
// - vers l'IGN (Géoplateforme, data.geopf.fr) : la zone de carte affichée, l'adresse tapée, le point cliqué. Jamais le nom ni le SIREN
//   d'un client : les clients sont cherchés dans les données du poste, et leurs locaux placés par la référence cadastrale déjà lue ;
// - vers l'Annuaire des entreprises (recherche-entreprises.api.gouv.fr), seulement si l'utilisateur l'a activé et lance la recherche :
//   le texte tapé dans la recherche publique.
// Les tarifs, secteurs et coefficients sont ceux embarqués dans l'extension (data/rvllp), calculés sur le poste.
'use strict';
const CARTE = {
  map: null, el: null, couches: {}, feuilles: new Map(), jeton: 0, z: 13,
  mode: 'adresse', q: '', point: null, etabs: null, jq: 0, sp: '',
};
const CARTE_GEO = 'https://data.geopf.fr';
const CARTE_ANNUAIRE = 'https://recherche-entreprises.api.gouv.fr';
const CARTE_PALETTE = ['#FFF3B0', '#FED976', '#FEB24C', '#FD8D3C', '#E8452C', '#B10026'];
const CARTE_TON = { bad: '#B42318', warn: '#9A6200', acc: '#1F3B6E', ok: '#2B6A43', '': '#6A6F7C' };
const CARTE_FAMILLES = [['MAG', 'Commerces'], ['BUR', 'Bureaux'], ['DEP', 'Dépôts et stationnement'], ['ATE', 'Ateliers'], ['HOT', 'Hôtels et hébergement'], ['SPE', 'Spectacles, sports, loisirs'], ['ENS', 'Enseignement'], ['CLI', 'Santé'], ['IND', 'Industrie'], ['EXC', 'Exceptionnels']];
const cartePrefs = () => ({ cat: 'MAG1', an: '', fond: 'plan', parcelles: true, clients: true, annuaire: false, ...((A.S && A.S.carte) || {}) });
async function carteSave(patch) { A.S = await ACDB.saveSettings({ carte: { ...cartePrefs(), ...patch } }); A.data.settings = A.S; }
const carteNorm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
const carteEur = (n) => n == null ? '—' : n.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' €/m²';

// ---- Données d'évaluation : département, secteur, couleur ----
const carteDep = (insee) => { const s = String(insee || '').toUpperCase(); return s.startsWith('97') ? s.slice(0, 3) : s.slice(0, 2); };
async function carteData(dep) { if (!dep) return null; try { return await ACVL.charger(dep); } catch { return null; } }
function carteAnnee(data) { const ks = Object.keys((data && data.tarifs) || {}).sort(); const p = cartePrefs().an; return ks.includes(p) ? p : ks[ks.length - 1] || ''; }
// Couleur d'un secteur : rang de son tarif parmi les secteurs du département pour la catégorie choisie (du moins cher au plus cher)
function carteRangs(data, an, cat) {
  data._rangs = data._rangs || {}; const k = an + '|' + cat; if (data._rangs[k]) return data._rangs[k];
  const t = ((data.tarifs[an] || {})[cat]) || [], vals = [...new Set(t.filter((v) => v != null))].sort((a, b) => a - b);
  const out = t.map((v) => v == null ? null : CARTE_PALETTE[vals.length < 2 ? 2 : Math.round(vals.indexOf(v) / (vals.length - 1) * (CARTE_PALETTE.length - 1))]);
  return (data._rangs[k] = out);
}
// Feuille cadastrale (WFS) ou parcelle → commune RVLLP : arrondissement pour Paris, Lyon et Marseille (code_arr), sinon code commune
function carteSecteur(data, { commune, section, prefixe, parcelle = '' }, an) {
  const sec = String(section || '').toUpperCase().replace(/^0+/, '');
  const s = data ? ACVL.secteur(data, commune, sec, prefixe) : null;
  if (!s) return { section: sec, commune };
  const cl = ACVL.coefLoc(data, Number(an), commune, sec, parcelle, prefixe);
  return { section: sec, commune, secteur: s.secteur, nom: s.commune, coef: cl, nbSecteurs: ((data.tarifs[an] || {}).MAG1 || []).length };
}

// ---- Carte ----
function carteTuiles(layer, style, fmt) {
  return `${CARTE_GEO}/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=${encodeURIComponent(style)}&TILEMATRIXSET=PM&FORMAT=${encodeURIComponent(fmt)}&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`;
}
function carteCreer() {
  if (CARTE.map) return;
  const el = document.createElement('div'); el.className = 'cmap'; el.id = 'cmap';
  el.style.position = 'absolute'; // Leaflet impose « relative » à un conteneur encore hors de la page
  CARTE.el = el;
  const P = cartePrefs();
  const m = L.map(el, { preferCanvas: true, zoomControl: true, attributionControl: true, minZoom: 5, maxZoom: 19, zoomSnap: 0.5, worldCopyJump: false });
  m.attributionControl.setPrefix('');
  const attr = '<a href="https://geoservices.ign.fr/" target="_blank" rel="noopener">IGN – Géoplateforme</a>';
  CARTE.couches.plan = L.tileLayer(carteTuiles('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'normal', 'image/png'), { maxZoom: 19, maxNativeZoom: 19, attribution: attr, className: 'cgris' });
  CARTE.couches.photo = L.tileLayer(carteTuiles('ORTHOIMAGERY.ORTHOPHOTOS', 'normal', 'image/jpeg'), { maxZoom: 19, maxNativeZoom: 19, attribution: attr });
  CARTE.couches.parcelles = L.tileLayer(carteTuiles('CADASTRALPARCELS.PARCELLAIRE_EXPRESS', 'PCI vecteur', 'image/png'), { minZoom: 16, maxZoom: 19, maxNativeZoom: 19, opacity: 0.85, className: 'cgris' });
  m.createPane('secteurs'); m.getPane('secteurs').style.zIndex = 350;
  m.createPane('repere'); m.getPane('repere').style.zIndex = 650;
  CARTE.rendu = L.canvas({ pane: 'secteurs', padding: 0.3 });
  CARTE.couches.secteurs = L.layerGroup().addTo(m);
  CARTE.couches.clients = L.layerGroup();
  CARTE.couches.etabs = L.layerGroup().addTo(m);
  CARTE.couches.repere = L.layerGroup().addTo(m);
  CARTE.couches[P.fond === 'photo' ? 'photo' : 'plan'].addTo(m);
  if (P.parcelles) CARTE.couches.parcelles.addTo(m);
  if (P.clients) CARTE.couches.clients.addTo(m);
  m.setView([46.6, 2.4], 6);
  let t = 0;
  m.on('moveend', () => { clearTimeout(t); t = setTimeout(carteFeuilles, 250); carteLegende(); });
  m.on('click', (e) => carteFiche(e.latlng.lat, e.latlng.lng, {}));
  CARTE.map = m;
}
function carteVueInitiale() {
  const pts = carteLocaux().filter((l) => l.pos).map((l) => [l.pos[1], l.pos[0]]);
  if (pts.length) CARTE.map.fitBounds(pts, { padding: [40, 40], maxZoom: 14 });
}
// Feuilles cadastrales de la zone affichée (WFS de l'IGN), colorées selon le secteur et le tarif de la catégorie choisie
async function carteFeuilles() {
  const m = CARTE.map; if (!m) return;
  const info = $('#cZoom');
  if (m.getZoom() < CARTE.z) { if (info) info.hidden = false; return; }
  if (info) info.hidden = true;
  const b = m.getBounds().pad(0.1), jeton = ++CARTE.jeton;
  const bb = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map((v) => v.toFixed(5)).join(',');
  const u = `${CARTE_GEO}/wfs/ows?` + new URLSearchParams({ SERVICE: 'WFS', VERSION: '2.0.0', REQUEST: 'GetFeature', OUTPUTFORMAT: 'application/json', SRSNAME: 'EPSG:4326', TYPENAMES: 'CADASTRALPARCELS.PARCELLAIRE_EXPRESS:feuille', COUNT: 2500, BBOX: bb + ',EPSG:4326' });
  carteEtat('Chargement des sections…');
  let j;
  try { const r = await fetch(u, { credentials: 'omit' }); if (!r.ok) throw new Error('HTTP ' + r.status); j = await r.json(); }
  catch (e) { if (jeton === CARTE.jeton) carteEtat('Sections indisponibles (IGN) : ' + e.message, true); return; }
  if (jeton !== CARTE.jeton) return;
  if (CARTE.feuilles.size > 6000) { CARTE.couches.secteurs.clearLayers(); CARTE.feuilles.clear(); }
  const neuves = (j.features || []).filter((f) => f.properties && !CARTE.feuilles.has(f.properties.gid));
  const deps = [...new Set(neuves.map((f) => carteDep(f.properties.code_insee)))];
  const D = {}; for (const d of deps) D[d] = await carteData(d);
  if (jeton !== CARTE.jeton && !neuves.length) return;
  for (const f of neuves) {
    const p = f.properties, dep = carteDep(p.code_insee), data = D[dep];
    const commune = p.code_arr && p.code_arr !== '000' ? Number(p.code_arr) : Number(String(p.code_insee).slice(2));
    const an = carteAnnee(data);
    const inf = { dep, an, insee: p.code_insee, nomCom: p.nom_com, ...carteSecteur(data, { commune, section: p.section, prefixe: p.com_abs }, an), prefixe: p.com_abs && p.com_abs !== '000' ? p.com_abs : '' };
    const lay = L.geoJSON(f, { renderer: CARTE.rendu, pane: 'secteurs', style: () => carteStyle(inf, data), interactive: true });
    lay.bindTooltip(() => carteBulle(inf, data), { sticky: true, direction: 'top', className: 'cbulle', opacity: 1 });
    lay.addTo(CARTE.couches.secteurs);
    CARTE.feuilles.set(p.gid, { lay, inf, data });
  }
  const tronque = j.numberMatched && j.features && j.numberMatched > j.features.length;
  carteEtat(tronque ? 'Zone trop étendue : zoomez pour voir toutes les sections' : '');
}
function carteStyle(inf, data) {
  const P = cartePrefs();
  if (!inf.secteur || !data) return { color: '#6A6F7C', weight: 0.8, opacity: 0.6, dashArray: '3 3', fillColor: '#9AA0A6', fillOpacity: 0.12 };
  const col = carteRangs(data, inf.an, P.cat)[inf.secteur - 1];
  if (!col) return { color: '#6A6F7C', weight: 0.6, opacity: 0.5, fillColor: '#C9CCD1', fillOpacity: 0.15 };
  return { color: '#7A2E0E', weight: 0.7, opacity: 0.55, fillColor: col, fillOpacity: P.fond === 'photo' ? 0.42 : 0.45 };
}
function carteRestyler() { for (const { lay, inf, data } of CARTE.feuilles.values()) lay.setStyle(carteStyle(inf, data)); carteLegende(); }
function carteBulle(inf, data) {
  const P = cartePrefs(), t = data && inf.secteur ? ACVL.tarif(data, inf.an, P.cat, inf.secteur) : null;
  const com = esc(inf.nom || inf.nomCom || '');
  if (!inf.secteur) return `<b>${com} · section ${esc(inf.prefixe ? inf.prefixe + ' ' : '')}${esc(inf.section)}</b><br><span class="muted">Section absente des secteurs publiés (renumérotée après 2017 ?)</span>`;
  return `<b>${com} · section ${esc(inf.prefixe ? inf.prefixe + ' ' : '')}${esc(inf.section)}</b><br>Secteur ${inf.secteur} · ${esc(P.cat)} : <b>${t == null ? 'pas de tarif' : carteEur(t)}</b>${inf.coef && inf.coef !== 1 ? ` · coef. de localisation ${String(inf.coef).replace('.', ',')}` : ''}<br><span class="muted">Cliquez pour le détail du point</span>`;
}
function carteEtat(t, err) { const e = $('#cEtat'); if (!e) return; e.textContent = t || ''; e.hidden = !t; e.classList.toggle('err', !!err); }

// ---- Légende : secteurs du département au centre de la carte ----
async function carteLegende() {
  const e = $('#cLeg'); if (!e || !CARTE.map) return;
  const P = cartePrefs();
  let dep = '';
  const c = CARTE.map.getCenter();
  for (const { lay, inf } of CARTE.feuilles.values()) { if (lay.getBounds().contains(c)) { dep = inf.dep; break; } }
  if (!dep && CARTE.point) dep = CARTE.point.dep;
  if (!dep) { e.innerHTML = `<div class="tiny muted">${CARTE.map.getZoom() < CARTE.z ? 'Zoomez sur une commune pour colorer les sections par secteur.' : 'Légende : secteurs du département au centre de la carte.'}</div>`; return; }
  const data = await carteData(dep); if (!data) return;
  const an = carteAnnee(data), t = (data.tarifs[an] || {})[P.cat] || [], cols = carteRangs(data, an, P.cat);
  e.innerHTML = `<div class="tiny muted" style="margin-bottom:4px">${esc(ACVL.DEPARTEMENTS[dep] ? ACVL.DEPARTEMENTS[dep].toLowerCase().replace(/(^|[\s-])\S/g, (x) => x.toUpperCase()) : dep)} · ${esc(P.cat)} · ${esc(an)}</div>
    ${t.map((v, i) => `<div class="cleg-l"><i style="background:${cols[i] || '#C9CCD1'}"></i>Secteur ${i + 1}<span class="num">${carteEur(v)}</span></div>`).join('')}
    <div class="cleg-l"><i class="inc"></i>Secteur inconnu<span></span></div>`;
}

// ---- Locaux des clients (données du poste) ----
function carteLocaux() {
  const sc = scopeMoi() ? new Set(scopeSirens()) : null;
  return (VL.locaux || []).filter((l) => !sc || sc.has(l.siren)).map((l) => { l.pos = l.cadastre && l.cadastre.centre ? l.cadastre.centre : null; return l; });
}
function carteDessinerClients() {
  const g = CARTE.couches.clients; if (!g) return;
  g.clearLayers();
  for (const l of carteLocaux()) {
    if (!l.pos) continue;
    const st = l.st || ACVL.statut(l);
    const mk = L.circleMarker([l.pos[1], l.pos[0]], { pane: 'repere', radius: 7, weight: 2, color: '#fff', fillColor: CARTE_TON[st.ton] || CARTE_TON[''], fillOpacity: 1 });
    mk.bindTooltip(`<b>${esc(l.nom)}</b><br>${esc(l.adresse || '')} ${esc(l.ville || '')}<br>${esc(st.lib)}${st.enjeu ? ` · ${Math.round(st.enjeu).toLocaleString('fr-FR')} € / an` : ''}`, { direction: 'top', className: 'cbulle', opacity: 1 });
    mk.on('click', (ev) => { L.DomEvent.stop(ev); carteFiche(l.pos[1], l.pos[0], { local: l }); });
    g.addLayer(mk);
  }
}
// Position d'un local sans cadastre lu : lecture de sa parcelle à l'IGN (référence cadastrale seule), gardée sur le poste comme le fait la valeur locative
async function carteParcelleLocal(l) {
  if (l.pos) return l.pos;
  if (A.S.cadastre === false) return null; // lecture du cadastre désactivée dans les réglages
  if (!l.dep || !l.commune || !l.section || !l.parcelle) return null;
  const insee = ACCAD.insee(l.dep, String(l.commune)), k = ACCAD.cle(insee, l.section, l.parcelle, l.prefixe);
  try {
    const r = await ACCAD.lire(insee, l.section, l.parcelle, l.prefixe);
    await ACDB.put('cadastre', { cle: k, ...r });
    if (r.centre) { A.data.cadastre[k] = { cle: k, ...r }; l.cadastre = r; l.pos = r.centre; }
  } catch { /* parcelle non lue : le local reste non placé */ }
  return l.pos;
}

// ---- Fiche du point : parcelle, secteur, tarifs ----
async function carteFiche(lat, lon, ctx) {
  const g = CARTE.couches.repere; g.clearLayers();
  L.marker([lat, lon], { pane: 'repere', icon: L.divIcon({ className: 'cpin', html: '<i></i>', iconSize: [22, 30], iconAnchor: [11, 29] }), interactive: false }).addTo(g);
  const box = $('#cFiche'); if (box) { box.hidden = false; box.innerHTML = '<div class="small muted">Lecture de la parcelle…</div>'; }
  let pt;
  try {
    if (ctx.local && ctx.local.dep && ctx.local.commune && ctx.local.section) {
      const l = ctx.local;
      pt = { dep: l.dep, commune: Number(l.commune), section: l.section, prefixe: l.prefixe && !/^0*$/.test(l.prefixe) ? l.prefixe : '', numero: l.parcelle, adresse: [l.adresse, l.ville].filter(Boolean).join(' '), local: l };
    } else {
      const q = (index) => fetch(`${CARTE_GEO}/geocodage/reverse?` + new URLSearchParams({ lon: lon.toFixed(6), lat: lat.toFixed(6), index, limit: 1 }), { credentials: 'omit' }).then((r) => r.ok ? r.json() : null).catch(() => null);
      const [rp, ra] = await Promise.all([q('parcel'), ctx.adresse ? null : q('address')]);
      const p = rp && rp.features && rp.features[0] && rp.features[0].properties;
      if (!p || !p.id) throw new Error('aucune parcelle cadastrale à cet endroit');
      const id = String(p.id);
      const adr = ctx.adresse || (ra && ra.features && ra.features[0] && ra.features[0].properties.distance < 60 ? ra.features[0].properties.label : '');
      pt = { dep: String(p.departmentcode || carteDep(id)).toUpperCase(), commune: Number(id.slice(2, 5)), section: id.slice(8, 10), prefixe: /^0*$/.test(id.slice(5, 8)) ? '' : id.slice(5, 8), numero: id.slice(10, 14), adresse: adr, ville: p.city || '', etab: ctx.etab || null };
    }
  } catch (e) { if (box) box.innerHTML = `<div class="small" style="color:var(--bad)">${esc(e.message || 'IGN indisponible')}</div>`; return; }
  const data = await carteData(pt.dep), an = carteAnnee(data);
  Object.assign(pt, carteSecteur(data, { commune: pt.commune, section: pt.section, prefixe: pt.prefixe, parcelle: pt.numero }, an), { an, neut: data ? ACVL.neut(data, pt.commune) : null, lat, lon });
  CARTE.point = pt;
  carteFicheHtml();
  carteLegende();
}
function carteFicheHtml() {
  const box = $('#cFiche'), pt = CARTE.point; if (!box || !pt) return;
  box.hidden = false;
  const P = cartePrefs();
  carteData(pt.dep).then((D) => {
    const l = pt.local, st = l ? (l.st || ACVL.statut(l)) : null;
    const num = String(pt.numero || '').replace(/^0+/, '');
    const parc = `${pt.prefixe ? pt.prefixe + ' ' : ''}${pt.section} ${num}`.trim();
    const titre = l ? `<a href="#client/${esc(l.siren)}">${esc(l.nom)}</a>` : pt.etab ? esc(pt.etab.nom) : esc(pt.adresse || 'Point sélectionné');
    const sous = [l || pt.etab ? pt.adresse : '', pt.adresse && !l && !pt.etab ? '' : (pt.nom || pt.ville || ''), parc ? 'parcelle ' + parc : ''].filter(Boolean).map(esc).join(' · ');
    let corps;
    if (!D) corps = `<div class="small muted">Paramètres d’évaluation du département ${esc(pt.dep)} non disponibles.</div>`;
    else if (!pt.secteur) corps = `<div class="cverd warn small">Section ${esc(pt.section)} absente des secteurs publiés pour cette commune : section renumérotée après 2017 (remaniement du cadastre) ou commune non couverte. Le secteur figure sur le relevé de propriété.</div>`;
    else {
      const t = ACVL.tarif(D, pt.an, P.cat, pt.secteur), coef = pt.coef || 1, tc = t == null ? null : t * coef;
      const col = carteRangs(D, pt.an, P.cat)[pt.secteur - 1] || '#C9CCD1';
      const fam = CARTE_FAMILLES.map(([pre, lib]) => {
        const cats = Object.keys(ACVL.CATEGORIES).filter((c) => c.startsWith(pre) && (D.tarifs[pt.an] || {})[c]);
        if (!cats.length) return '';
        return `<tr class="cfam"><td colspan="2">${esc(lib)}</td></tr>` + cats.map((c) => { const v = ACVL.tarif(D, pt.an, c, pt.secteur); return `<tr class="${c === P.cat ? 'on' : ''}" data-ccat="${c}"><td><b>${c}</b> <span class="muted">${esc(ACVL.COURT[c] || '')}</span></td><td class="r num">${v == null ? '—' : carteEur(v * coef)}</td></tr>`; }).join('');
      }).join('');
      corps = `<div class="csect"><i style="background:${col}"></i><div><div class="tiny muted">Secteur d’évaluation</div><b class="csect-n">${pt.secteur}</b><span class="tiny muted"> sur ${pt.nbSecteurs || 6}</span></div>
        <div style="margin-left:auto;text-align:right"><div class="tiny muted">${esc(P.cat)} · ${esc(pt.an)}</div><b class="csect-t num">${carteEur(tc)}</b></div></div>
        ${coef !== 1 ? `<div class="small" style="margin-top:6px">Coefficient de localisation <b>${String(coef).replace('.', ',')}</b> appliqué (tarif de la grille : ${carteEur(t)}).</div>` : ''}
        <div class="ccalc"><label class="small">Surface pondérée <input id="cSp" type="number" min="0" step="1" inputmode="decimal" value="${esc(CARTE.sp || '')}" placeholder="m²"></label><div id="cCalc" class="small"></div></div>
        <details class="ctarifs"><summary class="small">Tarifs de toutes les catégories dans ce secteur</summary><table class="t"><tbody>${fam}</tbody></table></details>`;
    }
    box.innerHTML = `<div class="cfiche-hd"><div style="min-width:0"><div class="cfiche-t">${titre}</div><div class="tiny muted">${sous}</div></div><button class="btn ghost sm" id="cFermer" title="Fermer">✕</button></div>
      ${st ? `<div style="margin:6px 0">${vlPillHtml(st)}${l.categorie ? ` <span class="pill">${esc(l.categorie)}</span>` : ''}${st.enjeu ? ` <span class="small">${Math.round(st.enjeu).toLocaleString('fr-FR')} € par an en jeu</span>` : ''}</div>` : ''}
      ${pt.etab ? `<div class="tiny muted" style="margin:4px 0 6px">Établissement ${esc(pt.etab.siret || '')}${pt.etab.naf ? ' · NAF ' + esc(pt.etab.naf) : ''} : adresse publique ; la carte ne dit pas si l’entreprise y occupe un local taxé.</div>` : ''}
      ${corps}
      ${l ? `<div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap"><a class="btn sm" href="#client/${esc(l.siren)}">Fiche du client</a></div>` : ''}`;
    $('#cFermer').onclick = () => { box.hidden = true; CARTE.point = null; CARTE.couches.repere.clearLayers(); };
    $$('[data-ccat]', box).forEach((tr) => tr.onclick = async () => { await carteSave({ cat: tr.dataset.ccat }); const s = $('#cCat'); if (s) s.value = tr.dataset.ccat; carteRestyler(); carteFicheHtml(); });
    const sp = $('#cSp');
    if (sp && D && pt.secteur) {
      const calc = () => {
        CARTE.sp = sp.value; const v = Number(sp.value) || 0, t = ACVL.tarif(D, pt.an, P.cat, pt.secteur), c = pt.coef || 1, o = $('#cCalc');
        if (!v || t == null) { o.innerHTML = '<span class="muted">Saisissez la surface pondérée du local pour estimer sa valeur locative.</span>'; return; }
        const brute = v * t * c, n = pt.neut ? brute * pt.neut : null;
        o.innerHTML = `Valeur locative révisée : <b class="num">${Math.round(brute).toLocaleString('fr-FR')} €</b>${n ? `<br>Neutralisée (× ${pt.neut.toLocaleString('fr-FR', { maximumFractionDigits: 4 })}) : <b class="num">${Math.round(n).toLocaleString('fr-FR')} €</b>, base de taxe foncière ≈ <b class="num">${Math.round(n / 2).toLocaleString('fr-FR')} €</b>` : ''}<div class="tiny muted">Avant planchonnement et lissage ; catégorie ${esc(P.cat)}.</div>`;
      };
      sp.oninput = calc; calc();
    }
  });
}

// ---- Recherche ----
function carteChercher(immediat) {
  clearTimeout(CARTE.tq);
  const q = CARTE.q.trim(), out = $('#cRes'); if (!out) return;
  if (CARTE.mode === 'client') { out.innerHTML = carteResClients(q); carteBindRes(); return; }
  if (CARTE.mode === 'entreprise') { out.innerHTML = carteResEntreprisesLocal(q); carteBindRes(); if (immediat && q.length >= 3) carteAnnuaire(q); return; }
  if (q.length < 3) { out.innerHTML = '<div class="tiny muted cres-v">Tapez une adresse : numéro, rue, commune.</div>'; return; }
  CARTE.tq = setTimeout(async () => {
    const jeton = ++CARTE.jq;
    out.innerHTML = '<div class="tiny muted cres-v">Recherche…</div>';
    try {
      const r = await fetch(`${CARTE_GEO}/geocodage/search?` + new URLSearchParams({ q, limit: 7, index: 'address' }), { credentials: 'omit' });
      const j = await r.json(); if (jeton !== CARTE.jq) return;
      const F = (j.features || []);
      out.innerHTML = F.length ? F.map((f, i) => `<button class="cres-i" data-adr="${i}"><b>${esc(f.properties.label)}</b><span class="tiny muted">${esc(f.properties.context || '')}</span></button>`).join('') : '<div class="tiny muted cres-v">Aucune adresse trouvée.</div>';
      $$('[data-adr]', out).forEach((b) => b.onclick = () => { const f = F[Number(b.dataset.adr)], [x, y] = f.geometry.coordinates; CARTE.map.setView([y, x], f.properties.type === 'housenumber' ? 18 : f.properties.type === 'street' ? 17 : 15); carteFiche(y, x, { adresse: f.properties.label }); out.innerHTML = ''; });
    } catch (e) { if (jeton === CARTE.jq) out.innerHTML = `<div class="tiny cres-v" style="color:var(--bad)">Service d’adresses de l’IGN indisponible.</div>`; }
  }, immediat ? 0 : 300);
}
// Clients du poste : nom ou SIREN, parmi les dossiers lus (rien n'est envoyé)
function carteClientsTrouves(q) {
  const n = carteNorm(q), d = q.replace(/\s/g, '');
  if (n.length < 2) return [];
  const sc = scopeMoi() ? new Set(scopeSirens()) : null, vus = new Map();
  const ajoute = (siren, nom) => { if (!siren || (sc && !sc.has(siren))) return; if (!vus.has(siren)) vus.set(siren, nom || ''); else if (!vus.get(siren) && nom) vus.set(siren, nom); };
  for (const l of VL.locaux || []) ajoute(l.siren, l.nom);
  for (const x of [...(A.data.dossiers || []), ...(A.data.avis || []), ...(A.data.biens || [])]) ajoute(x.siren, x.nom);
  const out = [];
  for (const [siren, nom] of vus) { const nn = carteNorm(nom); if ((/^\d{3,}$/.test(d) && siren.startsWith(d)) || nn.includes(n)) out.push({ siren, nom: nom || siren, locaux: (VL.locaux || []).filter((l) => l.siren === siren) }); }
  return out.sort((a, b) => b.locaux.length - a.locaux.length || a.nom.localeCompare(b.nom)).slice(0, 40);
}
function carteResClients(q) {
  if (q.length < 2) {
    const L0 = carteLocaux(), places = L0.filter((l) => l.pos).length;
    return `<div class="tiny muted cres-v">Nom ou SIREN d’un client du cabinet. Recherche sur ce poste uniquement.<br>${plural(L0.length, 'local professionnel', 'locaux professionnels')} lus, ${plural(places, 'placé', 'placés')} sur la carte${L0.length > places ? (A.S.cadastre === false ? ' (lecture du cadastre désactivée dans les réglages)' : ` · <a href="#" id="cPlacer">placer les ${L0.length - places} autres</a>`) : ''}.</div>`;
  }
  const R = carteClientsTrouves(q);
  if (!R.length) return '<div class="tiny muted cres-v">Aucun client de ce nom sur ce poste.</div>';
  return R.map((c) => `<button class="cres-i" data-cli="${esc(c.siren)}"><b>${esc(c.nom)}</b><span class="tiny muted">${fmtSiren(c.siren)} · ${c.locaux.length ? plural(c.locaux.length, 'local professionnel', 'locaux professionnels') : 'aucun local professionnel lu'}</span></button>`).join('');
}
function carteResEntreprisesLocal(q) {
  const P = cartePrefs();
  if (!P.annuaire) return `<div class="cres-v small"><b>Recherche dans l’annuaire public des entreprises</b><p class="tiny muted" style="margin:4px 0 8px">Trouve n’importe quelle entreprise (nom, SIREN, enseigne) et ses établissements ouverts, avec leur adresse publique. Le texte tapé est envoyé à l’Annuaire des entreprises de l’État (api.gouv.fr) ; pour un client du cabinet, préférez l’onglet « Clients », qui reste sur ce poste.</p><button class="btn sm primary" id="cAnnuaireOn">Activer la recherche publique</button></div>`;
  const loc = q.length >= 2 ? carteClientsTrouves(q).slice(0, 3) : [];
  return (loc.length ? `<div class="tiny muted cres-v">Déjà dans vos dossiers :</div>${loc.map((c) => `<button class="cres-i" data-cli="${esc(c.siren)}"><b>${esc(c.nom)}</b><span class="tiny muted">${fmtSiren(c.siren)} · client du cabinet</span></button>`).join('')}` : '')
    + `<div id="cAnn">${q.length >= 3 ? '<div class="tiny muted cres-v">Appuyez sur Entrée pour chercher dans l’annuaire public.</div>' : '<div class="tiny muted cres-v">Nom, SIREN ou enseigne, puis Entrée. Le texte est envoyé à l’annuaire public de l’État.</div>'}</div>`;
}
async function carteAnnuaire(q) {
  const box = $('#cAnn'); if (!box) return;
  box.innerHTML = '<div class="tiny muted cres-v">Recherche dans l’annuaire public…</div>';
  try {
    const r = await fetch(`${CARTE_ANNUAIRE}/search?` + new URLSearchParams({ q, per_page: 10, limite_matching_etablissements: 30, etat_administratif: 'A' }), { credentials: 'omit' });
    if (r.status === 429) throw new Error('trop de recherches rapprochées, réessayez dans quelques secondes');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json(), R = j.results || [];
    CARTE.etabs = R;
    box.innerHTML = R.length ? R.map((e, i) => { const n = carteEtabs(e).length; return `<button class="cres-i" data-ent="${i}"><b>${esc(e.nom_complet)}</b><span class="tiny muted">${fmtSiren(e.siren)}${e.siege && e.siege.libelle_commune ? ' · siège à ' + esc(e.siege.libelle_commune) : ''} · ${plural(n, 'établissement placé', 'établissements placés')}${e.nombre_etablissements_ouverts > n ? ` sur ${e.nombre_etablissements_ouverts} ouverts` : ''}</span></button>`; }).join('') + `<div class="tiny muted cres-v">Source : Annuaire des entreprises (INSEE, Sirene).</div>` : '<div class="tiny muted cres-v">Aucune entreprise trouvée.</div>';
    $$('[data-ent]', box).forEach((b) => b.onclick = () => carteMontrerEntreprise(R[Number(b.dataset.ent)]));
  } catch (e) { box.innerHTML = `<div class="tiny cres-v" style="color:var(--bad)">Annuaire public indisponible : ${esc(e.message)}</div>`; }
}
function carteEtabs(e) {
  const vus = new Set(), out = [];
  for (const x of [e.siege, ...(e.matching_etablissements || [])]) {
    if (!x || x.etat_administratif === 'F' || vus.has(x.siret)) continue;
    const lat = Number(x.latitude), lon = Number(x.longitude); if (!lat || !lon) continue;
    vus.add(x.siret); out.push({ siret: x.siret, lat, lon, adresse: x.adresse || '', siege: !!x.est_siege, naf: x.activite_principale || '', enseigne: (x.liste_enseignes || [])[0] || '' });
  }
  return out;
}
function carteMontrerEntreprise(e) {
  const g = CARTE.couches.etabs; g.clearLayers();
  const E = carteEtabs(e);
  if (!E.length) { toast('Aucun établissement géolocalisé pour cette entreprise'); return; }
  for (const x of E) {
    const mk = L.circleMarker([x.lat, x.lon], { pane: 'repere', radius: x.siege ? 8 : 6, weight: 2, color: '#fff', fillColor: '#6D28D9', fillOpacity: 1 });
    mk.bindTooltip(`<b>${esc(x.enseigne || e.nom_complet)}</b>${x.siege ? ' (siège)' : ''}<br>${esc(x.adresse)}`, { direction: 'top', className: 'cbulle', opacity: 1 });
    mk.on('click', (ev) => { L.DomEvent.stop(ev); carteFiche(x.lat, x.lon, { etab: { nom: (x.enseigne ? x.enseigne + ' — ' : '') + e.nom_complet, siret: x.siret, naf: x.naf }, adresse: x.adresse }); });
    g.addLayer(mk);
  }
  if (E.length === 1) { CARTE.map.setView([E[0].lat, E[0].lon], 18); const x = E[0]; carteFiche(x.lat, x.lon, { etab: { nom: (x.enseigne ? x.enseigne + ' — ' : '') + e.nom_complet, siret: x.siret, naf: x.naf }, adresse: x.adresse }); }
  else CARTE.map.fitBounds(E.map((x) => [x.lat, x.lon]), { padding: [40, 40], maxZoom: 17 });
}
async function carteMontrerClient(siren) {
  const Ls = (VL.locaux || []).filter((l) => l.siren === siren), out = $('#cRes');
  if (!Ls.length) { toast('Aucun local professionnel lu pour ce client : « Gérer mes biens immobiliers » non délégué ou sans local professionnel'); return; }
  if (!CARTE.map.hasLayer(CARTE.couches.clients)) { CARTE.couches.clients.addTo(CARTE.map); await carteSave({ clients: true }); const c = $('#cCli'); if (c) c.checked = true; }
  if (out) out.innerHTML = `<div class="tiny muted cres-v"><a href="#" id="cRetour">← Résultats</a> · ${esc(Ls[0].nom)}</div>` + Ls.map((l, i) => `<button class="cres-i" data-loc="${i}"><b>${esc(l.adresse || 'Adresse non lue')}</b><span class="tiny muted">${esc(l.ville || '')} · ${esc(l.categorie || 'catégorie ?')} · ${esc((l.st || ACVL.statut(l)).lib)}</span></button>`).join('');
  const r = $('#cRetour'); if (r) r.onclick = (ev) => { ev.preventDefault(); carteChercher(); };
  $$('[data-loc]', out).forEach((b) => b.onclick = async () => { const l = Ls[Number(b.dataset.loc)]; const p = await carteParcelleLocal(l); if (!p) { toast('Parcelle de ce local non trouvée au cadastre'); return; } carteDessinerClients(); CARTE.map.setView([p[1], p[0]], 18); carteFiche(p[1], p[0], { local: l }); });
  for (const l of Ls) await carteParcelleLocal(l);
  carteDessinerClients();
  const pts = Ls.filter((l) => l.pos);
  if (!pts.length) { toast('Parcelles de ce client non trouvées au cadastre'); return; }
  if (pts.length === 1) { CARTE.map.setView([pts[0].pos[1], pts[0].pos[0]], 18); carteFiche(pts[0].pos[1], pts[0].pos[0], { local: pts[0] }); }
  else CARTE.map.fitBounds(pts.map((l) => [l.pos[1], l.pos[0]]), { padding: [40, 40], maxZoom: 17 });
}
function carteBindRes() {
  $$('[data-cli]').forEach((b) => b.onclick = () => carteMontrerClient(b.dataset.cli));
  const on = $('#cAnnuaireOn'); if (on) on.onclick = async () => { await carteSave({ annuaire: true }); carteChercher(); $('#cQ').focus(); };
  const pl = $('#cPlacer'); if (pl) pl.onclick = async (ev) => {
    ev.preventDefault(); pl.textContent = 'lecture du cadastre…';
    const todo = carteLocaux().filter((l) => !l.pos); let n = 0;
    for (const l of todo) { if (await carteParcelleLocal(l)) n++; await new Promise((r) => setTimeout(r, 120)); }
    carteDessinerClients(); carteChercher(); toast(`${plural(n, 'local placé', 'locaux placés')} sur la carte`);
  };
}

// ---- Page ----
function pageCarte() {
  const P = cartePrefs();
  const opts = CARTE_FAMILLES.map(([pre, lib]) => `<optgroup label="${esc(lib)}">${Object.keys(ACVL.CATEGORIES).filter((c) => c.startsWith(pre)).map((c) => `<option value="${c}"${c === P.cat ? ' selected' : ''}>${c} · ${esc(ACVL.COURT[c])}</option>`).join('')}</optgroup>`).join('');
  const modes = [['adresse', 'Adresse'], ['client', 'Clients'], ['entreprise', 'Entreprises']];
  return `<div class="ph"><div><h1>Carte des secteurs</h1><div class="sub">Plan IGN avec les rues, secteurs d’évaluation des locaux professionnels section par section, tarifs au m² de la grille officielle.</div></div></div>
  <div class="cwrap">
    <div class="cside card">
      <div class="seg cmodes" id="cModes">${modes.map(([k, t]) => `<button data-cm="${k}" class="${CARTE.mode === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <label class="search csearch">${IC.search}<input id="cQ" type="search" autocomplete="off" placeholder="${CARTE.mode === 'adresse' ? '12 avenue de Valescure, Saint-Raphaël' : CARTE.mode === 'client' ? 'Nom ou SIREN d’un client' : 'Nom, SIREN ou enseigne, puis Entrée'}" value="${esc(CARTE.q)}"></label>
      <div class="cres" id="cRes"></div>
      <div class="cfiche" id="cFiche" hidden></div>
    </div>
    <div class="cmain">
      <div class="cbar">
        <label class="small">Catégorie <select id="cCat">${opts}</select></label>
        <div class="seg" id="cFond"><button data-f="plan" class="${P.fond !== 'photo' ? 'on' : ''}">Plan</button><button data-f="photo" class="${P.fond === 'photo' ? 'on' : ''}">Photo</button></div>
        <label class="inl small"><input type="checkbox" id="cParc" ${P.parcelles ? 'checked' : ''}> Parcelles</label>
        <label class="inl small"><input type="checkbox" id="cCli" ${P.clients ? 'checked' : ''}> Locaux des clients</label>
      </div>
      <div class="chote" id="cHote"><div class="cetat" id="cEtat" hidden></div><div class="czoom" id="cZoom" hidden>Zoomez sur une commune pour voir les secteurs</div><div class="cleg card" id="cLeg"></div></div>
      <p class="tiny muted" style="margin:8px 0 0">Plan, adresses et cadastre : IGN (Géoplateforme). Seuls la zone affichée, l’adresse tapée ou le point cliqué sont envoyés à l’IGN, jamais le nom ni le SIREN d’un client. Tarifs, secteurs et coefficients : grilles de la DGFiP embarquées dans Suivi Avis. La couleur classe les secteurs du département du moins cher au plus cher pour la catégorie choisie.</p>
    </div>
  </div>`;
}
function bindCarte() {
  if (typeof L === 'undefined') { $('#cHote').innerHTML = '<div class="small" style="padding:20px">Module de carte non chargé.</div>'; return; }
  const neuve = !CARTE.map;
  carteCreer();
  const hote = $('#cHote'); hote.prepend(CARTE.el);
  CARTE.map.invalidateSize();
  if (neuve) carteVueInitiale();
  carteDessinerClients();
  const q = $('#cQ');
  q.oninput = () => { CARTE.q = q.value; carteChercher(); };
  q.onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); CARTE.q = q.value; carteChercher(true); } };
  $$('#cModes button').forEach((b) => b.onclick = () => { CARTE.mode = b.dataset.cm; $$('#cModes button').forEach((x) => x.classList.toggle('on', x === b)); q.placeholder = { adresse: '12 avenue de Valescure, Saint-Raphaël', client: 'Nom ou SIREN d’un client', entreprise: 'Nom, SIREN ou enseigne, puis Entrée' }[CARTE.mode]; carteChercher(); q.focus(); });
  $('#cCat').onchange = async (ev) => { await carteSave({ cat: ev.target.value }); carteRestyler(); if (CARTE.point) carteFicheHtml(); };
  $$('#cFond button').forEach((b) => b.onclick = async () => {
    const f = b.dataset.f; await carteSave({ fond: f }); $$('#cFond button').forEach((x) => x.classList.toggle('on', x === b));
    const [on, off] = f === 'photo' ? ['photo', 'plan'] : ['plan', 'photo'];
    CARTE.map.removeLayer(CARTE.couches[off]); CARTE.couches[on].addTo(CARTE.map); CARTE.couches[on].bringToBack(); carteRestyler();
  });
  $('#cParc').onchange = async (ev) => { await carteSave({ parcelles: ev.target.checked }); if (ev.target.checked) CARTE.couches.parcelles.addTo(CARTE.map); else CARTE.map.removeLayer(CARTE.couches.parcelles); };
  $('#cCli').onchange = async (ev) => { await carteSave({ clients: ev.target.checked }); if (ev.target.checked) CARTE.couches.clients.addTo(CARTE.map); else CARTE.map.removeLayer(CARTE.couches.clients); };
  carteChercher();
  if (CARTE.point) carteFicheHtml();
  carteFeuilles(); carteLegende();
}
