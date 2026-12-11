// Correspondance de secours pour les réponses qui ne fournissent qu'un code.
// Le libellé retourné par le service public (libelle_nature_juridique) reste prioritaire.
// Référentiel INSEE : catégories juridiques, niveau III (millésime publié 09/2022).
const LEGAL_FORM_CODES = {
  '0000': 'Organisme de placement collectif en valeurs mobilières sans personnalité morale',
  '1000': 'Entrepreneur individuel',
  '5202': 'Société en nom collectif (SNC)',
  '5306': 'Société en commandite simple (SCS)',
  '5308': 'Société en commandite par actions (SCA)',
  '5310': 'Société en libre partenariat (SLP)',
  '5410': 'SARL nationale',
  '5458': 'SARL coopérative de production (SCOP)',
  '5470': 'SPFPL SARL',
  '5499': 'Autre société à responsabilité limitée',
  '5485': 'Société d’exercice libéral à responsabilité limitée (SELARL)',
  '5510': 'Société anonyme à conseil d’administration',
  '5520': 'Fonds à forme sociétale à conseil d’administration',
  '5558': 'SA coopérative de production (SCOP) à conseil d’administration',
  '5570': 'SPFPL SA à conseil d’administration',
  '5610': 'Société anonyme à directoire',
  '5620': 'Fonds à forme sociétale à directoire',
  '5658': 'SA coopérative de production (SCOP) à directoire',
  '5670': 'SPFPL SA à directoire',
  '5710': 'Société par actions simplifiée (SAS)',
  '5770': 'Société de participations financières de profession libérale (SPFPL SAS)',
  '5785': 'Société d’exercice libéral par actions simplifiée (SELAS)',
  '5800': 'Société européenne',
  '6540': 'Société civile immobilière (SCI)',
  '6544': 'Société civile immobilière d’accession progressive à la propriété',
  '9220': 'Association déclarée',
  '9224': 'Association d’avocats à responsabilité professionnelle individuelle',
};

/** Convertit un code catégorie juridique Sirene en libellé lisible.
 * Les codes supprimés/inconnus ne sont jamais présentés comme des formes valides.
 */
export function normalizeLegalForm(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  if (/^\d{4}$/.test(raw)) return LEGAL_FORM_CODES[raw] || '';
  return raw;
}

export const EMPTY_PROFILE = {
  legal: {}, activity: {}, leaders: [], shareholders: [], beneficial_owners: [],
  financials: [], contacts: [], relationship: {}, source_meta: {},
};

export function completeness(profile = EMPTY_PROFILE, client = {}) {
  // Une seule règle de calcul pour le registre et la fiche détaillée.
  // Les anciennes données de clients.data servent de repli lorsque le profil
  // structuré n'a pas encore été entièrement migré.
  const p = profile && typeof profile === 'object' ? profile : EMPTY_PROFILE;
  const raw = client.raw_data && typeof client.raw_data === 'object' ? client.raw_data : {};
  const l = p.legal || {};
  const a = p.activity || {};
  const r = p.relationship || {};
  const first = (...values) => values.find(value => value !== undefined && value !== null && String(value).trim() !== '');
  const meaningful = value => {
    if (value === undefined || value === null) return false;
    const text = String(value).trim();
    if (!text) return false;
    const normalized = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[—–-]/g, ' ').replace(/\s+/g, ' ').trim();
    return !['a renseigner','non renseigne','non renseignee','a confirmer','auto detection','—','-','aucun','aucune'].includes(normalized);
  };
  const hasRows = rows => Array.isArray(rows) && rows.some(row => row && typeof row === 'object' && Object.values(row).some(meaningful));
  const checks = [
    first(client.nom, client.raison_sociale, raw.nom, raw.raisonSociale, l.legal_name),
    first(client.siren, raw.siren, l.siren),
    first(client.siret, raw.siret, l.siret),
    first(l.legal_form, client.formeJuridique, client.forme_juridique, raw.formeJuridique, raw.legalForm),
    first(l.capital, raw.capital, client.capital),
    first(l.head_office, raw.headOffice, raw.adresseSiege, raw.adresse),
    first(l.postal_code, raw.codePostal, raw.postal_code),
    first(l.city, raw.ville, raw.city),
    first(l.tax_regime, raw.taxRegime, raw.regimeFiscal),
    first(l.tax_imposition, raw.taxImposition),
    first(l.tax_category, raw.taxCategory),
    first(l.vat_regime, raw.tvaRegime, raw.vat_regime),
    first(l.vat_periodicity, raw.tvaPeriodicite, raw.vat_periodicity),
    first(l.vat_due_day, raw.tvaExig, raw.vat_due_day),
    first(l.accounting_regime, raw.regimeBilan, raw.accountingRegime),
    first(l.fiscal_year_start, raw.dateOuvertureExercice, raw.fiscalYearStart),
    first(l.fiscal_year_end, raw.dateClotureExercice, raw.fiscalYearEnd),
    first(l.creation_date, raw.companyCreationDate, raw.dateCreation),
    first(a.main_activity, a.naf_label, raw.activity, client.activity),
    first(a.naf_code, a.naf, raw.nafCode, raw.codeNaf, client.naf, client.nafCode),
    hasRows(p.contacts) ? 'yes' : '',
    hasRows(p.leaders) ? 'yes' : '',
    first(r.owner, r.account_owner, raw.responsableDossier),
    first(r.status, r.relationship_status, raw.statutRelation),
  ];
  return Math.round(checks.filter(meaningful).length / checks.length * 100);
}

const sectorFromNaf = (code, official = '') => {
  const sections = {A:'Agriculture, sylviculture et pêche',B:'Industries extractives',C:'Industrie manufacturière',D:'Énergie',E:'Eau, assainissement et déchets',F:'Construction',G:'Commerce et réparation automobile',H:'Transports et entreposage',I:'Hébergement et restauration',J:'Information et communication',K:'Activités financières et d’assurance',L:'Activités immobilières',M:'Activités spécialisées, scientifiques et techniques',N:'Services administratifs et de soutien',O:'Administration publique',P:'Enseignement',Q:'Santé humaine et action sociale',R:'Arts, spectacles et activités récréatives',S:'Autres activités de services',T:'Activités des ménages',U:'Activités extra-territoriales'};
  const label = String(official || '').trim();
  if (label.length > 2) return label;
  return sections[label.toUpperCase()] || sections[String(code || '').trim().charAt(0).toUpperCase()] || '';
};

export function mapSearchResult(result = {}) {
  const h = result.siege || {};
  return {
    legal_name: result.nom_complet || result.nom_raison_sociale || '',
    capital: result.capital_social || '',
    trade_name: result.nom_commercial || '',
    siren: result.siren || '', siret: h.siret || '',
    legal_form: normalizeLegalForm(
      result.libelle_nature_juridique
      || result.nature_juridique_libelle
      || result.forme_juridique_libelle
      || result.forme_juridique
      || result.nature_juridique
    ),
    naf_code: result.activite_principale || h.activite_principale || '',
    naf_label: result.libelle_activite_principale || '',
    sector: sectorFromNaf(result.activite_principale || h.activite_principale, result.libelle_section_activite_principale || result.section_activite_principale),
    creation_date: result.date_creation || '',
    administrative_status: result.etat_administratif || h.etat_administratif || '',
    head_office: [h.numero_voie, h.type_voie, h.libelle_voie].filter(Boolean).join(' '),
    address_extra: h.complement_adresse || '', postal_code: h.code_postal || '',
    city: h.libelle_commune || '', country: 'France',
    workforce_band: result.tranche_effectif_salarie || '',
    main_activity: result.libelle_activite_principale || '',
    leaders: (result.dirigeants || []).map(d => ({ first_name: d.prenoms || '', last_name: d.nom || d.denomination || '', function: d.qualite || '', appointment_date: '', end_date: '', email: '', phone: '', mandate_status: 'À vérifier' })),
  };
}

export function mergeEnrichment(current = {}, incoming = {}) {
  const merged = { ...current }, conflicts = [], applied = [];
  Object.entries(incoming).forEach(([key, value]) => {
    if (value === '' || value === null || value === undefined) return;
    if (String(current[key] ?? '').trim() === '') { merged[key] = value; applied.push(key); }
    else if (String(current[key]).trim() !== String(value).trim()) conflicts.push({ key, current: current[key], proposed: value });
  });
  return { merged, conflicts, applied };
}
