// File « À traiter » : regroupe alertes, points à suivre, propositions et anomalies de révision
// en une seule liste, sans doublons. Fonction pure, testée dans actionQueue.test.js.

export const LEVEL_RANK = { critique: 0, important: 1, info: 2 };
export const LEVEL_LABEL = { critique: 'Critique', important: 'Important', info: 'À surveiller' };

const FLAG_LEVEL = { critique: 'critique', elevee: 'important', vigilance: 'info', info: 'info' };
const FINDING_LEVEL = { majeure: 'critique', significative: 'important', mineure: 'info' };
const worst = (a, b) => (LEVEL_RANK[a] <= LEVEL_RANK[b] ? a : b);

/** Un même sujet métier détecté par deux logiques (alerte ET point de suivi) ne doit apparaître qu'une fois. */
export function topicForSourceKey(clientId, sourceKey) {
  if (sourceKey === 'production:pieces') return `pieces:${clientId}`;
  if (sourceKey === 'production:bilan') return `bilan:${clientId}`;
  return null;
}

function alertTopic(a) {
  const c = String(a.client_id);
  switch (a.source) {
    case 'mission': return `mission:${a.ref}`;          // plusieurs alertes d'une même mission = un seul élément
    case 'anomalie': return `anomalie:${a.ref}`;
    case 'document': return `pieces:${c}`;
    case 'bilan': return `bilan:${c}`;
    case 'production': return `production:${c}`;
    default: return `alerte:${a.id}`;
  }
}

export function buildActionQueue({ alerts = [], flags = [], signals = [], findings = [], reviews = [] } = {}, today = new Date().toISOString().slice(0, 10)) {
  const items = new Map();
  const add = (topic, base, origin) => {
    const cur = items.get(topic);
    if (!cur) { items.set(topic, { key: topic, ...base, origins: [origin], details: base.detail ? [base.detail] : [] }); return; }
    if (LEVEL_RANK[base.niveau] < LEVEL_RANK[cur.niveau]) cur.titre = base.titre; // le titre suit l'origine la plus grave
    cur.niveau = worst(cur.niveau, base.niveau);
    if (base.detail && !cur.details.includes(base.detail)) cur.details.push(base.detail);
    if (!cur.responsable_id && base.responsable_id) cur.responsable_id = base.responsable_id;
    if (base.echeance && (!cur.echeance || base.echeance < cur.echeance)) cur.echeance = base.echeance;
    if (base.target?.type === 'dossier' || !cur.target) cur.target = base.target;
    cur.origins.push(origin);
  };

  for (const a of alerts) {
    add(alertTopic(a), { client_id: String(a.client_id), niveau: a.niveau, titre: a.titre, detail: `${a.type} : ${a.detail}`, responsable_id: a.responsable_id || null, echeance: null, target: { type: 'page', page: a.page } },
      { kind: 'alerte', label: a.type, ref: a.id });
  }
  for (const f of flags) {
    if (!['ouvert', 'plan_en_cours', 'surveille'].includes(f.statut)) continue;
    const topic = topicForSourceKey(f.client_id, f.source_key) || `point:${f.id}`;
    add(topic, { client_id: String(f.client_id), niveau: FLAG_LEVEL[f.gravite] || 'info', titre: f.titre, detail: f.description || '', responsable_id: f.responsable_id || null, echeance: f.echeance || null, target: { type: 'dossier' } },
      { kind: 'point', label: 'Point à suivre', ref: f.id });
  }
  for (const s of signals) {
    const topic = topicForSourceKey(s.client_id, s.source_key) || `proposition:${s.client_id}:${s.source_key}`;
    add(topic, { client_id: String(s.client_id), niveau: FLAG_LEVEL[s.gravite] || 'info', titre: s.titre, detail: s.description || '', responsable_id: null, echeance: null, target: { type: 'dossier' } },
      { kind: 'proposition', label: 'Proposition à valider', ref: s.source_key });
  }
  const reviewById = new Map(reviews.map(r => [String(r.id), r]));
  for (const x of findings) {
    if (!['ouverte', 'en_correction', 'corrigee'].includes(x.statut)) continue;
    const r = reviewById.get(String(x.review_id));
    if (!r) continue;
    const late = x.echeance && x.echeance < today;
    const base = FINDING_LEVEL[x.gravite] || 'important';
    const niveau = x.statut === 'corrigee' ? 'info' : late ? worst(base, 'important') : base;
    add(`revision:${x.id}`, { client_id: String(r.client_id), niveau, titre: x.titre, detail: x.statut === 'corrigee' ? 'Correction saisie, en attente de validation du relecteur.' : (x.description || ''), responsable_id: x.responsable_id || r.responsable_id || null, echeance: x.echeance || null, target: { type: 'page', page: 'review' } },
      { kind: 'revision', label: `Révision ${r.period_label || ''}`.trim(), ref: x.id });
  }

  return [...items.values()].map(({ details, ...it }) => ({ ...it, detail: details.join(' · '), duplicates: it.origins.length - 1 }))
    .sort((a, b) => LEVEL_RANK[a.niveau] - LEVEL_RANK[b.niveau] || String(a.echeance || '9999').localeCompare(String(b.echeance || '9999')) || a.key.localeCompare(b.key));
}

export function queueStats(items) {
  const by = l => items.filter(i => i.niveau === l).length;
  return { total: items.length, critique: by('critique'), important: by('important'), info: by('info'), fusionnes: items.reduce((s, i) => s + i.duplicates, 0) };
}
