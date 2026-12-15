const clean = value => String(value ?? '').trim();
const normalize = value => clean(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr');

// NAF rév. 2 (codes APE numériques) et NAF 2025 (codes commençant par une lettre).
// Le regroupement est volontairement réalisé au niveau du secteur/section, pas au niveau
// d'un libellé de classe qui ne serait pas disponible dans la fiche client.
const NAF_SECTIONS = {
  A: 'Agriculture, sylviculture et pêche', B: 'Industries extractives',
  C: 'Industrie manufacturière', D: 'Énergie', E: 'Eau, assainissement et déchets',
  F: 'Construction', G: 'Commerce et réparation automobile', H: 'Transports et entreposage',
  I: 'Hébergement et restauration', J: 'Information et communication',
  K: 'Finance et assurance', L: 'Activités immobilières',
  M: 'Activités spécialisées, scientifiques et techniques',
  N: 'Services administratifs et de soutien', O: 'Administration publique',
  P: 'Enseignement', Q: 'Santé humaine et action sociale',
  R: 'Arts, spectacles et activités récréatives', S: 'Autres activités de services',
  T: 'Activités des ménages', U: 'Activités extra-territoriales',
};

function nafSectionFromCode(value) {
  const code = clean(value).toUpperCase();
  if (!code) return '';
  // NAF 2025 : la section est directement portée par la première lettre du code.
  const leadingLetter = code.match(/^([A-U])(?:[ .-]|\d)/);
  if (leadingLetter) return NAF_SECTIONS[leadingLetter[1]] || '';
  // NAF rév. 2 / code APE courant : les deux premiers chiffres identifient la division.
  const numeric = code.match(/^(\d{2})/);
  if (!numeric) return '';
  const division = Number(numeric[1]);
  if (division >= 1 && division <= 3) return NAF_SECTIONS.A;
  if (division >= 5 && division <= 9) return NAF_SECTIONS.B;
  if (division >= 10 && division <= 33) return NAF_SECTIONS.C;
  if (division === 35) return NAF_SECTIONS.D;
  if (division >= 36 && division <= 39) return NAF_SECTIONS.E;
  if (division >= 41 && division <= 43) return NAF_SECTIONS.F;
  if (division >= 45 && division <= 47) return NAF_SECTIONS.G;
  if (division >= 49 && division <= 53) return NAF_SECTIONS.H;
  if (division >= 55 && division <= 56) return NAF_SECTIONS.I;
  if (division >= 58 && division <= 63) return NAF_SECTIONS.J;
  if (division >= 64 && division <= 66) return NAF_SECTIONS.K;
  if (division === 68) return NAF_SECTIONS.L;
  if (division >= 69 && division <= 75) return NAF_SECTIONS.M;
  if (division >= 77 && division <= 82) return NAF_SECTIONS.N;
  if (division === 84) return NAF_SECTIONS.O;
  if (division === 85) return NAF_SECTIONS.P;
  if (division >= 86 && division <= 88) return NAF_SECTIONS.Q;
  if (division >= 90 && division <= 93) return NAF_SECTIONS.R;
  if (division >= 94 && division <= 96) return NAF_SECTIONS.S;
  if (division >= 97 && division <= 98) return NAF_SECTIONS.T;
  if (division === 99) return NAF_SECTIONS.U;
  return '';
}

export function clientActivity(client, followup) {
  // Priorité aux champs validés dans la fiche client ; le suivi FE ne sert qu'en repli.
  const raw = client?.raw_data || client?.rawData || client?.data || {};
  const profileActivity = client?.activity_profile || client?.profile?.activity || client?.clientProfile?.activity || {};
  const profileLegal = client?.legal_profile || client?.profile?.legal || client?.clientProfile?.legal || {};
  const activity = clean(
    profileActivity.main_activity || profileActivity.naf_label || profileActivity.activity_label ||
    client?.main_activity || client?.mainActivity || client?.naf_label || client?.activity_label ||
    (typeof client?.activity === 'string' ? client.activity : '') || client?.activite ||
    raw.main_activity || raw.mainActivity || raw.naf_label || raw.activity || raw.activite
  );
  if (activity) return activity;
  const sector = clean(profileActivity.sector || profileLegal.sector || client?.sector || client?.secteur || raw.sector || raw.secteur || followup?.sector);
  if (sector) return sector;
  const naf = clean(profileLegal.naf_code || profileLegal.naf || profileActivity.naf_code || profileActivity.naf || client?.nafCode || client?.naf_code || client?.codeApe || client?.code_ape || raw.nafCode || raw.codeNaf || raw.codeApe || raw.code_ape || followup?.nafCode);
  return nafSectionFromCode(naf) || (naf ? `Secteur à déterminer (APE ${naf})` : 'Activité non renseignée');
}

export function buildPlatformStatistics(rows = [], selectedClientIds = []) {
  const selected = [...new Set(selectedClientIds.map(String))];
  const byClient = new Map();
  for (const row of rows) {
    const clientId = String(row?.clientId ?? row?.client_id ?? '');
    if (clientId) byClient.set(clientId, row);
  }
  const byPlatform = new Map();
  let withChoice = 0;
  let withoutChoice = 0;
  for (const clientId of selected) {
    const row = byClient.get(clientId);
    const platforms = Array.isArray(row?.platforms) ? row.platforms : Array.isArray(row?.pa_platforms) ? row.pa_platforms : [];
    const names = [...new Set(platforms.map(item => clean(item?.name)).filter(Boolean))];
    const legacy = clean(row?.paName || row?.pa_name);
    if (!names.length && legacy) names.push(legacy);
    if (!names.length && row?.paChosenByClient === true) names.push('Plateforme choisie par le client (nom non renseigné)');
    if (!names.length) { withoutChoice++; continue; }
    withChoice++;
    for (const name of names) {
      const key = normalize(name);
      const item = byPlatform.get(key) || { name, clients: 0 };
      item.clients++;
      byPlatform.set(key, item);
    }
  }
  return { withChoice, withoutChoice, platforms: [...byPlatform.values()].sort((a,b) => b.clients-a.clients || a.name.localeCompare(b.name, 'fr')) };
}

// Référentiel central des secteurs budgétaires. L'activité détaillée de la fiche client
// reste inchangée ; seule l'agrégation des budgets utilise ce secteur stable.
const BUDGET_SECTOR_RULES = [
  ['BTP', /\b(btp|construction|maison(?:s)? individuelle|maconnerie|renovation|batiment|travaux publics|plomberie|electricite generale|couverture|charpente|menuiserie|peinture|terrassement|installation thermique)\b/],
  ['Restauration & Hôtellerie', /\b(restauration|restaurant|restauration rapide|hebergement|hotel|hotellerie|cafe|bar|traiteur)\b/],
  ['Transport & Logistique', /\b(transport|logistique|livraison|messagerie|fret|entreposage|demenagement|taxi|ambulance)\b/],
  ['Automobile', /\b(automobile|automotive|garage|reparation auto|entretien auto|vehicule|carrosserie)\b/],
  ['Commerce', /\b(commerce|vente|boutique|magasin|distribution|negoce|detail|gros|e commerce)\b/],
  ['Industrie & Fabrication', /\b(industrie|manufactur|fabrication|production|usine|metallurgie|mecanique industrielle)\b/],
  ['Immobilier', /\b(immobilier|immobiliere|agence immobiliere|gestion locative|promotion immobiliere)\b/],
  ['Services aux entreprises', /\b(conseil|consult|comptabil|expertise comptable|audit|nettoyage|securite|administratif|recrutement|publicite|marketing|ingenierie|bureau d etudes)\b/],
  ['Informatique & Numérique', /\b(informatique|numerique|digital|programmation|logiciel|developpement web|telecommunication|cybersecurite)\b/],
  ['Santé & Social', /\b(sante|medical|medecin|infirmier|soin|social|pharmacie|dentaire|paramedical)\b/],
  ['Agriculture & Agroalimentaire', /\b(agriculture|agricole|elevage|culture|peche|foret|agroalimentaire|viticulture)\b/],
  ['Professions libérales', /\b(profession liberale|avocat|juridique|notaire|architecte|psychologue|consultant independant)\b/],
  ['Artisanat & Services aux particuliers', /\b(coiffure|esthetique|beaute|artisan|services a la personne|reparation|pressing|blanchisserie)\b/],
];

const NAF_TO_BUDGET_SECTOR = {
  'Agriculture, sylviculture et pêche': 'Agriculture & Agroalimentaire',
  'Industries extractives': 'Industrie & Fabrication',
  'Industrie manufacturière': 'Industrie & Fabrication',
  'Énergie': 'Industrie & Fabrication',
  'Eau, assainissement et déchets': 'Services aux entreprises',
  'Construction': 'BTP',
  'Commerce et réparation automobile': 'Commerce',
  'Transports et entreposage': 'Transport & Logistique',
  'Hébergement et restauration': 'Restauration & Hôtellerie',
  'Information et communication': 'Informatique & Numérique',
  'Finance et assurance': 'Services aux entreprises',
  'Activités immobilières': 'Immobilier',
  'Activités spécialisées, scientifiques et techniques': 'Services aux entreprises',
  'Services administratifs et de soutien': 'Services aux entreprises',
  'Administration publique': 'Autres activités',
  'Enseignement': 'Services aux entreprises',
  'Santé humaine et action sociale': 'Santé & Social',
  'Arts, spectacles et activités récréatives': 'Autres activités',
  'Autres activités de services': 'Artisanat & Services aux particuliers',
  'Activités des ménages': 'Autres activités',
  'Activités extra-territoriales': 'Autres activités',
};

export function clientBudgetSector(client, followup) {
  const activity = clientActivity(client, followup);
  const normalized = normalize(activity);
  for (const [sector, pattern] of BUDGET_SECTOR_RULES) if (pattern.test(normalized)) return sector;
  if (NAF_TO_BUDGET_SECTOR[activity]) return NAF_TO_BUDGET_SECTOR[activity];
  // Un libellé déjà large et reconnu est mappé directement ; les activités isolées
  // ne créent pas une nouvelle ligne dans le tableau de référence.
  return 'Autres activités';
}

export function buildActivityBudgetStatistics(rows = [], followups = new Map()) {
  const groups = new Map();
  for (const item of rows) {
    const activity = clientBudgetSector(item.client, followups.get(String(item.client?.id)));
    const amount = Number(item.budget?.annual_total_ht);
    const hasBudget = item.budget && item.budget.annual_total_ht != null && item.budget.annual_total_ht !== '' && Number.isFinite(amount);
    const group = groups.get(activity) || { activity, dossiers: 0, budgeted: 0, totalHT: 0, amounts: [] };
    group.dossiers++;
    if (hasBudget && !item.client?.billingSuspended) { group.budgeted++; group.totalHT += amount; group.amounts.push(amount); }
    groups.set(activity, group);
  }
  return [...groups.values()].map(group => {
    const sorted = group.amounts.slice().sort((a,b)=>a-b);
    const n = sorted.length;
    const medianHT = n ? (n % 2 ? sorted[(n-1)/2] : (sorted[n/2-1]+sorted[n/2])/2) : 0;
    return { ...group, averageHT: n ? group.totalHT/n : 0, medianHT };
  }).sort((a,b)=>b.totalHT-a.totalHT || a.activity.localeCompare(b.activity,'fr'));
}
