import { toLocalDateOnly } from '../strategic/dateOnly.js';
export const REVIEW_CATEGORIES = [
  { id: 'achats', label: 'Achats' }, { id: 'ventes', label: 'Ventes' },
  { id: 'banque', label: 'Banque' }, { id: 'salaires', label: 'Salaires' },
];
export function reviewCategoriesForClient(salaryTrackingEnabled) {
  return salaryTrackingEnabled ? REVIEW_CATEGORIES : REVIEW_CATEGORIES.filter(category => category.id !== 'salaires');
}
export const REVIEW_STATUSES = { a_preparer: 'À préparer', en_cours: 'En cours', a_valider: 'À valider', termine: 'Terminée' };
export const MONTHS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
const VALIDATOR_ROLES = ['admin','super_admin','expert','associe','associé','direction','directeur','directeur_mission','directeur_de_mission'];
const roleKeys = m => [m?.role, ...(Array.isArray(m?.roles) ? m.roles : [])].map(x => String(x || '').toLowerCase().replace(/[ -]+/g,'_'));
export function canValidate(member, review) {
  if (!member?.id) return false;
  const roles = roleKeys(member);
  if (roles.some(r => VALIDATOR_ROLES.includes(r))) return true;
  if (review?.relecteur_id) return String(review.relecteur_id) === String(member.id);
  return String(review?.responsable_id || '') !== String(member.id);
}
export function defaultPeriod(dateCloture, today = toLocalDateOnly()) {
  const p = /^\d{4}-\d{2}-\d{2}$/.test(String(dateCloture || '')) ? dateCloture : '12-31';
  const mmdd = p.length === 10 ? p.slice(5) : p;
  const [m,d] = mmdd.split('-').map(Number); const t = new Date(`${today}T12:00:00Z`);
  let y = t.getUTCFullYear(); const end = new Date(Date.UTC(y,m-1,d));
  if (end > t) y--;
  const fin = new Date(Date.UTC(y,m-1,d)); const debut = new Date(Date.UTC(y-1,m-1,d+1));
  return { date_debut: debut.toISOString().slice(0,10), date_fin: fin.toISOString().slice(0,10), period_label: `Exercice ${y}` };
}
export function cellStatus(rows = [], inPeriod = true) {
  if (!inPeriod) return 'hors_periode';
  const applicable = rows.filter(r => !r.na);
  if (!applicable.length) return 'valide';
  if (applicable.every(r => r.controle && r.traite)) return 'valide';
  if (applicable.some(r => r.traite || r.controle)) return 'en_cours';
  return 'non_valide';
}
export function cellFraction(rows = [], inPeriod = true) {
  if (!inPeriod) return '—';
  const applicable = rows.filter(r => !r.na);
  return `${applicable.filter(r => r.controle && r.traite).length}/${applicable.length}`;
}
export function normalizeProgressAction(row, field, checked, ctx = {}) {
  const patch = { updated_at: ctx.now || new Date().toISOString(), updated_by: ctx.userId || null };
  if (field === 'na') {
    patch.na = Boolean(checked); patch.traite = false; patch.controle = false;
    patch.traite_par = null; patch.traite_le = null; patch.controle_par = null; patch.controle_le = null;
  } else if (field === 'traite') {
    patch.na = false; patch.traite = Boolean(checked);
    patch.traite_par = checked ? ctx.userId : null; patch.traite_le = checked ? patch.updated_at : null;
    if (!checked) { patch.controle = false; patch.controle_par = null; patch.controle_le = null; }
  } else if (field === 'controle') {
    if (checked && !row?.traite) return { error: 'La ligne doit être cochée « Fait » avant validation.' };
    if (checked && !ctx.canValidate) return { error: 'La validation est réservée aux personnes autorisées.' };
    patch.controle = Boolean(checked); patch.controle_par = checked ? ctx.userId : null; patch.controle_le = checked ? patch.updated_at : null;
  } else return { error: 'Action inconnue.' };
  return { patch };
}
export function reviewGate(review, months = []) {
  const pending = months.filter(m => m.status !== 'valide');
  const conclusion = Boolean(String(review?.commentaire || '').trim());
  const blockers = [];
  if (pending.length) blockers.push(`${pending.length} mois non validé(s)`);
  if (!conclusion) blockers.push('conclusion générale non rédigée');
  return { canValidate: blockers.length === 0, blockers, pending };
}
export function reopenCompletedReview(review, patch) {
  if (review?.statut !== 'termine') return patch;
  return { ...patch, statut: 'en_cours', validated_at: null, validated_by: null };
}
export function allowedStatusMoves(review, months, member) {
  const gate = reviewGate(review, months); const cur = review?.statut || 'a_preparer';
  if (cur === 'a_preparer') return [{ to: 'en_cours', label: 'Démarrer la révision' }];
  if (cur === 'en_cours') return [{ to: 'a_valider', label: 'Soumettre à validation', blockers: gate.blockers }];
  if (cur === 'a_valider') return [
    { to: 'termine', label: 'Valider la révision', blockers: [...gate.blockers, ...(!canValidate(member, review) ? ['validation réservée au relecteur du dossier'] : [])] },
    { to: 'en_cours', label: 'Renvoyer en révision' },
  ];
  if (cur === 'termine') return [{ to: 'en_cours', label: 'Rouvrir la révision' }];
  return [];
}
export function monthKey(year, month) { return `${year}-${String(month).padStart(2,'0')}`; }
export function monthInPeriod(year, month, review) {
  if (!review?.date_debut || !review?.date_fin) return false;
  const start = `${monthKey(year,month)}-01`;
  const end = new Date(Date.UTC(year,month,0)).toISOString().slice(0,10);
  return start <= review.date_fin && end >= review.date_debut;
}
