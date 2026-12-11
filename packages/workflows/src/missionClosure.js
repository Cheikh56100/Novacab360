export const MISSION_CLOSURE_REASONS = Object.freeze({
  client_request: 'Demande du client',
  cabinet_decision: 'Décision du cabinet',
  non_renewal: 'Non-renouvellement',
  cessation: 'Cessation d’activité',
  other: 'Autre motif',
});

export const MISSION_DEPARTURE_CATEGORIES = Object.freeze({
  client_dissatisfaction: 'Insatisfaction client',
  cabinet_dissatisfaction: 'Insatisfaction du cabinet',
  fee_disagreement: 'Désaccord sur les honoraires',
  service_disagreement: 'Désaccord sur les prestations',
  trust_breakdown: 'Rupture de confiance',
  communication_issues: 'Difficultés relationnelles ou de communication',
  missing_documents: 'Défaut de transmission des pièces',
  amicable_liquidation: 'Liquidation amiable',
  judicial_liquidation: 'Liquidation judiciaire',
  dissolution: 'Dissolution de la société',
  deregistration: 'Radiation de la société',
  business_closure: 'Cessation définitive d’activité',
  dormant_company: 'Mise en sommeil de la société',
  merger_absorption: 'Fusion ou absorption',
  universal_transfer: 'Transmission universelle de patrimoine (TUP)',
  company_sale: 'Cession de la société',
  accountant_change: 'Changement d’expert-comptable',
  transfer_other_firm: 'Transfert vers un autre cabinet',
  internal_accounting: 'Reprise de la comptabilité en interne',
  outsourcing_ended: 'Fin de l’externalisation comptable',
  retirement: 'Départ à la retraite du dirigeant',
  unpaid_fees: 'Impayés d’honoraires',
  contractual_breach: 'Non-respect des obligations contractuelles',
  regulatory_risk: 'Risque juridique ou réglementaire',
  cabinet_decision: 'Décision commerciale ou organisationnelle du cabinet',
  director_death: 'Décès du dirigeant',
  activity_change: 'Arrêt ou changement d’activité',
  other: 'Autres motifs (précisions obligatoires)',
  unknown: 'Motif à renseigner',
  // Valeur historique conservée pour l’affichage des dossiers déjà enregistrés.
  novacab_initiative: 'Initiative cabinet',
});

export const MISSION_CLOSURE_INITIATIVES = Object.freeze({
  client: 'Initiative client',
  cabinet: 'Initiative cabinet',
  joint: 'Décision commune',
  external: 'Événement extérieur / indépendant',
});

export const MISSION_CLOSURE_STATES = Object.freeze({
  draft: 'Préparation',
  in_progress: 'Clôture en cours',
  closed: 'Clôturée',
});
