/** Shared AGE / AGO eligibility and deadline rules for Process and Compta. */
function toLocalDateOnly(date = new Date()) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) throw new TypeError('Une date valide est requise.');
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Règles métier reprises de Novacab src/services/dossierRules.js.
const CIVIL_FORMS = new Set(['SCI','SC','SCM','SCP','SCCV','SCPI']);
const NO_ANNUAL_ASSEMBLY_FORMS = new Set(['EI','EIRL','MICRO-ENTREPRISE','MICRO ENTREPRISE']);
const isoDate = value => /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) ? String(value) : null;
export const normalizeLegalForm = client => String(client?.formeJuridique || client?.forme_juridique || '').trim().toUpperCase();
export function getAnnualAssemblyProfile(client) {
  const form = normalizeLegalForm(client);
  if (NO_ANNUAL_ASSEMBLY_FORMS.has(form)) return { annualAssemblyApplicable:false, assemblyLabel:'Pas d’AGO / décision annuelle à suivre', depositRequired:false, depositLabel:'Non applicable', depositNote:'La forme juridique ne prévoit pas ce suivi annuel d’assemblée.' };
  if (form === 'SCI') return { annualAssemblyApplicable:false, trackedInDashboard:true, forcedStatus:'non_concerne', assemblyLabel:'SCI — non concernée par le suivi AGE / AGO', depositRequired:false, depositLabel:'Non concerné', depositNote:'Le dossier SCI reste visible dans le tableau AGE / AGO à titre informatif, avec le statut « Non concernée ». Il est exclu des procédures à réaliser et des indicateurs de retard.' };
  if (CIVIL_FORMS.has(form)) return { annualAssemblyApplicable:true, assemblyLabel:'Décision / assemblée annuelle selon les statuts', depositRequired:false, depositLabel:'Dépôt au greffe non requis par principe', depositNote:'Le suivi annuel reste distinct du dépôt des comptes au greffe, qui n’est en principe pas requis pour les sociétés civiles. Vérifier les statuts et les obligations particulières du dossier.' };
  return { annualAssemblyApplicable:true, assemblyLabel:'AGO / décision annuelle', depositRequired:true, depositLabel:'Dépôt des comptes au greffe', depositNote:'Le dépôt annuel des comptes est suivi pour les formes commerciales concernées, sous réserve des règles et dispenses applicables.' };
}
export function getAnnualAssemblyClosureDate(client, year) {
  const y=Number(year), snap=client?.annualData?.[String(y)]||{};
  const snapshot=isoDate(snap.dateCloture||snap.date_cloture||snap.clotureExercice);
  if(snapshot && Number(snapshot.slice(0,4))===y) return snapshot;
  const current=isoDate(client?.dateCloture||client?.date_cloture||client?.clotureExercice);
  if(current && Number(current.slice(0,4))===y) return current;
  if(current && Number(current.slice(0,4))>y) { const [cy,m,d]=current.split('-').map(Number); const last=new Date(y,m,0).getDate(); return `${y}-${String(m).padStart(2,'0')}-${String(Math.min(d,last)).padStart(2,'0')}`; }
  return null;
}
export function isAgoEligibleForYear(client, year) {
  const y=Number(year); if(!Number.isInteger(y)||y<1900||y>2200) return false;
  const closure=getAnnualAssemblyClosureDate(client,y);
  if(closure!==`${y}-12-31`) return false;
  if(String(client?.typePremierExercice||'')==='long_personnalise') return false;
  const creation=isoDate(client?.dateCreation||client?.date_creation||client?.createdAt);
  if(creation && creation>`${y}-12-31`) return false;
  const exit=isoDate(client?.dateSortie||client?.dateDepart||client?.dateFinMission||client?.dateFinCabinet||client?.dateResiliation||client?.resiliationDate||client?.resiliation?.date||client?.resiliation?.dateResiliation||client?.resiliation?.echeance||client?.sortieMission?.date||client?.sortieMission?.dateSortie||client?.sortieMission?.dateFin||client?.sortieMission?.echeance);
  if(exit && exit<=`${y}-12-31`) return false;
  return true;
}
export function getAgoTargetYear(client, currentYear=new Date().getFullYear()) {
  // Une AGO porte sur un exercice clôturé : en année N, le dernier exercice
  // annuel normalement disponible est N-1. Les exercices N et suivants
  // ne doivent jamais être créés/présentés comme des AGO à réaliser.
  const latestClosedYear = Number(currentYear) - 1;
  const closure=client?.dateCloture||client?.date_cloture||client?.clotureExercice;
  const year=Number(String(closure||'').slice(0,4));
  if(!Number.isInteger(year)||year<1900) return latestClosedYear;
  if(year===Number(currentYear) && client?.typePremierExercice!=='long_personnalise') return latestClosedYear;
  return Math.min(year, latestClosedYear);
}
export function getAnnualAssemblyDeadline(client, year) {
  const closure=getAnnualAssemblyClosureDate(client,year); if(!closure)return null;
  const [y,m,d]=closure.split('-').map(Number), total=y*12+(m-1)+6, ty=Math.floor(total/12), tm=total%12+1, last=new Date(ty,tm,0).getDate();
  return `${ty}-${String(tm).padStart(2,'0')}-${String(Math.min(d,last)).padStart(2,'0')}`;
}
export function getAnnualAssemblyStatus(record={}) {
  if(record.ago===true || isoDate(record.agoDate)) return 'tenue';
  const raw=String(record.agoStatut||'').trim(); return raw==='non_applicable'?'non_concerne':['a_suivre','non_tenue','tenue','non_concerne'].includes(raw)?raw:'a_suivre';
}
export function isAnnualAssemblyLate(record, client, year, today=toLocalDateOnly()) {
  if(['tenue','non_concerne'].includes(getAnnualAssemblyStatus(record))) return false;
  const due=getAnnualAssemblyDeadline(client,year); return !!due && today>due;
}
