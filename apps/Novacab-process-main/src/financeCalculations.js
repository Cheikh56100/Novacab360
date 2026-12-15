/** Calculs du cockpit financier : fonctions pures, sans accès base, lecture seule des factures Novacab. */

export const EXPENSE_CATEGORIES = {
  salaires: 'Salaires et charges sociales', loyers: 'Loyers et frais immobiliers', logiciels: 'Logiciels et abonnements',
  telephonie: 'Téléphonie et Internet', materiel: 'Matériel informatique', prestataires: 'Prestataires externes',
  bancaire: 'Frais bancaires', ebics: 'EBICS', box: 'Box Internet / matériel', autre: 'Autres dépenses',
};
export const RECURRENCE_LABELS = { mensuelle: 'Mensuelle', trimestrielle: 'Trimestrielle', annuelle: 'Annuelle', ponctuelle: 'Ponctuelle' };

const OPEN_STATUSES = ['issued', 'sent', 'partially_paid', 'overdue'];
const BILLED_STATUSES = ['issued', 'sent', 'partially_paid', 'overdue', 'paid'];
const round = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

export const monthKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; };
const monthStart = (key) => new Date(`${key}-01T00:00:00`);
export function lastMonths(count, today = new Date()) {
  const out = [];
  for (let i = count - 1; i >= 0; i -= 1) out.push(monthKey(new Date(today.getFullYear(), today.getMonth() - i, 1)));
  return out;
}

/** Une charge est « active » dans un mois si elle a commencé et n'est pas terminée avant ce mois. */
export function expenseEnd(expense) {
  return expense.end_date || expense.cancellation_date || (expense.status === 'resilie' ? expense.start_date : null) || null;
}
export function expenseAmountForMonth(expense, key) {
  const amount = num(expense.amount_ht);
  const start = monthKey(expense.start_date);
  const endDate = expenseEnd(expense);
  if (key < start) return 0;
  if (expense.recurrence === 'ponctuelle') return key === start ? amount : 0;
  if (endDate && key > monthKey(endDate)) return 0;
  if (expense.recurrence === 'trimestrielle') return round(amount / 3);
  if (expense.recurrence === 'annuelle') return round(amount / 12);
  return amount;
}
/** Équivalent mensuel d'une charge encore engagée (pour l'inventaire des abonnements). */
export function monthlyEquivalent(expense) {
  const amount = num(expense.amount_ht);
  if (expense.recurrence === 'ponctuelle') return 0;
  if (expense.recurrence === 'trimestrielle') return round(amount / 3);
  if (expense.recurrence === 'annuelle') return round(amount / 12);
  return amount;
}

export const invoiceHt = (inv) => num(inv?.totals?.ht);
export const invoiceTtc = (inv) => num(inv?.totals?.ttc);
export const invoiceOutstanding = (inv) => Math.max(0, round(invoiceTtc(inv) - num(inv?.paid_amount)));
export function isInvoiceOverdue(inv, today = new Date()) {
  if (!OPEN_STATUSES.includes(inv.status) || invoiceOutstanding(inv) <= 0) return false;
  if (inv.status === 'overdue') return true;
  return !!inv.due_date && new Date(`${inv.due_date}T23:59:59`) < today;
}

export function revenueByMonth(invoices, months) {
  const map = Object.fromEntries(months.map(m => [m, 0]));
  for (const inv of invoices) {
    if (!BILLED_STATUSES.includes(inv.status) || !inv.issue_date) continue;
    const key = monthKey(inv.issue_date);
    if (key in map) map[key] = round(map[key] + invoiceHt(inv));
  }
  return months.map(m => ({ month: m, value: map[m] }));
}
export function expensesByMonth(expenses, months) {
  return months.map(m => ({ month: m, value: round(expenses.reduce((s, e) => s + expenseAmountForMonth(e, m), 0)) }));
}

export function receivables(invoices, today = new Date()) {
  const open = invoices.filter(i => OPEN_STATUSES.includes(i.status) && invoiceOutstanding(i) > 0);
  const overdue = open.filter(i => isInvoiceOverdue(i, today));
  const total = (list) => round(list.reduce((s, i) => s + invoiceOutstanding(i), 0));
  return { open, overdue, openTotal: total(open), overdueTotal: total(overdue) };
}

/** Prévisionnel d'encaissement : solde restant dû, classé par mois d'échéance (retards regroupés sur le mois courant). */
export function collectionsForecast(invoices, today = new Date(), horizon = 3) {
  const months = Array.from({ length: horizon }, (_, i) => monthKey(new Date(today.getFullYear(), today.getMonth() + i, 1)));
  const map = Object.fromEntries(months.map(m => [m, 0]));
  let later = 0;
  for (const inv of receivables(invoices, today).open) {
    const due = inv.due_date ? monthKey(inv.due_date) : months[0];
    const key = due < months[0] ? months[0] : due;
    if (key in map) map[key] = round(map[key] + invoiceOutstanding(inv)); else later = round(later + invoiceOutstanding(inv));
  }
  return { months: months.map(m => ({ month: m, value: map[m] })), later };
}

/** Rentabilité par client = honoraires HT (12 mois glissants) – coûts directs rattachés au client.
 *  Les montants mensuels sont moyennés depuis le premier mois d'activité du client dans la fenêtre. */
export function clientProfitability(invoices, expenses, clients, today = new Date()) {
  const window = lastMonths(12, today);
  const names = new Map(clients.map(c => [String(c.id), c.nom]));
  const rows = new Map();
  const slot = (id) => { if (!rows.has(id)) rows.set(id, { clientId: id, nom: names.get(id) || 'Client inconnu', fees: 0, direct: 0, firstIndex: 11 }); return rows.get(id); };
  for (const inv of invoices) {
    if (!BILLED_STATUSES.includes(inv.status) || !inv.issue_date || !inv.client_id) continue;
    const index = window.indexOf(monthKey(inv.issue_date));
    if (index < 0) continue;
    const row = slot(String(inv.client_id));
    row.fees = round(row.fees + invoiceHt(inv));
    row.firstIndex = Math.min(row.firstIndex, index);
  }
  for (const exp of expenses) {
    if (!exp.client_id) continue;
    const row = slot(String(exp.client_id));
    window.forEach((m, index) => {
      const amount = expenseAmountForMonth(exp, m);
      if (amount > 0) { row.direct = round(row.direct + amount); row.firstIndex = Math.min(row.firstIndex, index); }
    });
  }
  return [...rows.values()].map(({ firstIndex, ...row }) => {
    const months = 12 - firstIndex;
    const monthlyFees = round(row.fees / months);
    const monthlyDirect = round(row.direct / months);
    return { ...row, months, monthlyFees, monthlyDirect, margin: round(monthlyFees - monthlyDirect) };
  }).sort((a, b) => a.margin - b.margin);
}

const EXIT_TYPES = ['sortie_client', 'resiliation', 'sortie_mission'];
/** Alertes administratives et financières. `requests` = process_admin_requests, `clients` = clients Novacab normalisés. */
export function buildAlerts({ invoices = [], expenses = [], requests = [], clients = [], today = new Date(), isActiveClient = () => true }) {
  const alerts = [];
  const nameOf = (id) => clients.find(c => String(c.id) === String(id))?.nom || 'Cabinet';
  const exits = requests.filter(r => EXIT_TYPES.includes(r.type) && r.client_id);
  const exitedIds = new Set(exits.map(r => String(r.client_id)));
  for (const c of clients) if (!isActiveClient(c)) exitedIds.add(String(c.id));

  for (const e of expenses) {
    const live = e.status !== 'resilie' && e.recurrence !== 'ponctuelle' && !e.end_date;
    if (live && e.client_id && exitedIds.has(String(e.client_id))) {
      alerts.push({ id: `exp-exit-${e.id}`, level: 'danger', type: 'abonnement_apres_sortie', title: 'Abonnement actif après sortie', detail: `${e.label} (${nameOf(e.client_id)}) reste actif alors que le client est sorti.` });
    }
    if (live && e.renewal_date) {
      const days = Math.ceil((new Date(`${e.renewal_date}T00:00:00`) - today) / 86400000);
      if (days >= 0 && days <= 30) alerts.push({ id: `exp-renew-${e.id}`, level: e.status === 'a_resilier' ? 'info' : 'warn', type: 'echeance', title: 'Abonnement arrivant à échéance', detail: `${e.label} — renouvellement dans ${days} jour(s)${e.status === 'a_resilier' ? ' (résiliation demandée)' : ''}.` });
    }
  }
  for (const req of exits) {
    if (!['termine', 'termine_avec_reserves'].includes(req.status) || !req.completed_at) continue;
    const after = invoices.filter(i => String(i.client_id) === String(req.client_id) && ['issued', 'sent', 'partially_paid', 'overdue', 'paid'].includes(i.status) && i.issued_at && new Date(i.issued_at) > new Date(req.completed_at));
    if (after.length) alerts.push({ id: `inv-exit-${req.id}`, level: 'danger', type: 'facturation_apres_sortie', title: 'Facturation après clôture de sortie', detail: `${after.length} facture(s) émise(s) pour ${nameOf(req.client_id)} après la clôture de sa sortie.` });
  }
  const rec = receivables(invoices, today);
  if (rec.overdue.length) alerts.push({ id: 'inv-overdue', level: 'danger', type: 'impayes', title: 'Factures impayées en retard', detail: `${rec.overdue.length} facture(s) échue(s), ${fmtEuro(rec.overdueTotal)} TTC à recouvrer.` });

  const months = lastMonths(4, today);
  const totals = months.map(m => round(expenses.filter(e => e.recurrence !== 'ponctuelle').reduce((s, e) => s + expenseAmountForMonth(e, m), 0)));
  const prev = totals.slice(0, 3).reduce((s, v) => s + v, 0) / 3;
  if (prev > 0 && totals[3] > prev * 1.2 && totals[3] - prev >= 100) alerts.push({ id: 'charges-hausse', level: 'warn', type: 'hausse_charges', title: 'Hausse inhabituelle des charges récurrentes', detail: `${fmtEuro(totals[3])} ce mois contre ${fmtEuro(round(prev))} en moyenne sur les 3 mois précédents.` });

  for (const row of clientProfitability(invoices, expenses, clients, today)) {
    if (row.margin < 0) alerts.push({ id: `margin-${row.clientId}`, level: 'warn', type: 'marge_negative', title: 'Rentabilité client négative', detail: `${row.nom} : marge de ${fmtEuro(row.margin)} / mois (honoraires ${fmtEuro(row.monthlyFees)}, coûts directs ${fmtEuro(row.monthlyDirect)}).` });
  }
  const order = { danger: 0, warn: 1, info: 2 };
  return alerts.sort((a, b) => order[a.level] - order[b.level]);
}

export function fmtEuro(value) {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(num(value));
}
export function monthLabel(key) {
  return monthStart(key).toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '');
}

/** Synthèse du mois courant. */
export function summarize({ invoices, expenses, today = new Date() }) {
  const months = lastMonths(12, today);
  const revenue = revenueByMonth(invoices, months);
  const costs = expensesByMonth(expenses, months);
  const current = months[11];
  const rec = receivables(invoices, today);
  const ytdKeys = months.filter(m => m.slice(0, 4) === current.slice(0, 4));
  return {
    months, revenue, costs,
    monthRevenue: revenue[11].value, monthCosts: costs[11].value, monthMargin: round(revenue[11].value - costs[11].value),
    yearRevenue: round(ytdKeys.reduce((s, m) => s + revenue[months.indexOf(m)].value, 0)),
    yearCosts: round(ytdKeys.reduce((s, m) => s + costs[months.indexOf(m)].value, 0)),
    receivables: rec,
  };
}
