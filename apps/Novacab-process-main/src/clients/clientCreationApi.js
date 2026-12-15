import { supabase } from '../supabase';
import { DEFAULT_SETTINGS } from '../approvalSettings';

const need = () => { if (!supabase) throw new Error('Connexion Supabase non configurée.'); return supabase; };
/** PGRST205 / 42P01 : la migration SQL n'est pas encore appliquée. */
export const isMissingSchema = e => /PGRST205|42P01|does not exist|schema cache/i.test(`${e?.code || ''} ${e?.message || ''}`);

/** Recherche un dossier déjà créé avec ce SIREN dans le portefeuille cible. Le contrôle SQL d'insertion reste l'autorité finale. */
export async function findExistingClientBySiren(siren, portefeuilleId) {
  const normalized = String(siren || '').replace(/\D/g, '');
  if (normalized.length !== 9) throw new Error('Le SIREN doit comporter exactement 9 chiffres.');
  if (!portefeuilleId) throw new Error('Portefeuille introuvable pour vérifier les doublons.');
  const { data, error } = await need().rpc('pilotage_find_client_by_siren', {
    p_siren: normalized,
    p_portefeuille_id: portefeuilleId,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return row?.client_id ? { id: row.client_id, name: row.client_name || 'Dossier existant', siren: row.siren || normalized } : null;
}

/* ───────── Dossiers en préparation (table ldm_prospects, conservée) ───────── */
export async function listProspects() {
  const { data, error } = await need().from('ldm_prospects').select('*').order('updated_at', { ascending: false }).limit(500);
  if (error) throw error;
  return (data || []).map(r => ({
    id: r.id, portefeuilleId: r.portefeuille_id, name: r.company_name, contact: r.contact_name || '', email: r.email || '', phone: r.phone || '',
    address: r.address || '', postalCode: r.postal_code || '', city: r.city || '', siren: r.siren || '', siret: r.siret || '',
    activity: r.activity || '', legalForm: r.legal_form || '', vatRegime: r.vat_regime || '', vatPeriodicity: r.vat_periodicity || '', vatDueDay: r.vat_due_day ?? '', vatBillingRate: r.vat_billing_rate ?? 20, leaders: r.leaders || '', tradeName: r.trade_name || '', nafCode: r.naf_code || '', workforceBand: r.workforce_band || '', administrativeStatus: r.administrative_status || '', addressExtra: r.address_extra || '', country: r.country || 'France',
    payrollCount: r.payroll_count ?? '', payrollUnitPrice: r.payroll_unit_price ?? '', payrollHt: r.payroll_ht ?? '', accountingHt: r.accounting_ht ?? '', bilanHt: r.bilan_ht ?? '', agHt: r.ag_ht ?? '', bilanAgMonthlyHt: r.bilan_ag_monthly_ht ?? '', totalAccountingMonthlyHt: r.total_accounting_monthly_ht ?? '', totalPayrollAccountingMonthlyHt: r.total_payroll_accounting_monthly_ht ?? '', annualPayrollHt: r.annual_payroll_ht ?? '', annualAccountingHt: r.annual_accounting_ht ?? '', annualPayrollAccountingHt: r.annual_payroll_accounting_ht ?? '', annualAccountingTtc: r.annual_accounting_ttc ?? '', annualPayrollAccountingTtc: r.annual_payroll_accounting_ttc ?? '',
    companyCreationDate: r.company_creation_date || '', firstFiscalYearEnd: r.first_fiscal_year_end || '',
    firstFiscalYearType: r.first_fiscal_year_type || 'court_31_12', software: r.software || 'MYUNISOFT',
    teamAssignment: r.team_assignment || {}, openingStatus: r.opening_status || 'not_requested',
    openingNote: r.opening_note || '', openingRequestedByUserId: r.opening_requested_by_user_id || null,
    openingDecidedByUserId: r.opening_decided_by_user_id || null, openingDecidedAt: r.opening_decided_at || null,
    notes: r.notes || '', convertedClientId: r.converted_client_id, createdAt: r.created_at, updatedAt: r.updated_at,
  }));
}

/** Les anciennes colonnes commerciales (devis, barème, volumes) ne sont ni lues ni modifiées. */
export async function saveProspect({ id, data, userId, portefeuilleId }) {
  const row = {
    company_name: data.name.trim(), contact_name: data.contact || null, email: data.email || null, phone: data.phone || null,
    address: data.address || null, postal_code: data.postalCode || null, city: data.city || null, siren: data.siren || null, siret: data.siret || null,
    activity: data.activity || null, legal_form: data.legalForm || null, vat_regime: data.vatRegime || null, vat_periodicity: data.vatPeriodicity || null, vat_due_day: data.vatDueDay === '' || data.vatDueDay == null ? null : Number(data.vatDueDay), vat_billing_rate: data.vatBillingRate === '' || data.vatBillingRate == null ? 20 : Number(data.vatBillingRate), leaders: data.leaders || null, trade_name: data.tradeName || null, naf_code: data.nafCode || null, workforce_band: data.workforceBand || null, administrative_status: data.administrativeStatus || null, address_extra: data.addressExtra || null, country: data.country || 'France',
    payroll_count: data.payrollCount === '' ? null : Number(data.payrollCount), payroll_unit_price: data.payrollUnitPrice === '' ? null : Number(data.payrollUnitPrice), payroll_ht: data.payrollHt === '' ? null : Number(data.payrollHt), accounting_ht: data.accountingHt === '' ? null : Number(data.accountingHt), bilan_ht: data.bilanHt === '' ? null : Number(data.bilanHt), ag_ht: data.agHt === '' ? null : Number(data.agHt), bilan_ag_monthly_ht: data.bilanAgMonthlyHt === '' ? null : Number(data.bilanAgMonthlyHt), total_accounting_monthly_ht: data.totalAccountingMonthlyHt === '' ? null : Number(data.totalAccountingMonthlyHt), total_payroll_accounting_monthly_ht: data.totalPayrollAccountingMonthlyHt === '' ? null : Number(data.totalPayrollAccountingMonthlyHt), annual_payroll_ht: data.annualPayrollHt === '' ? null : Number(data.annualPayrollHt), annual_accounting_ht: data.annualAccountingHt === '' ? null : Number(data.annualAccountingHt), annual_payroll_accounting_ht: data.annualPayrollAccountingHt === '' ? null : Number(data.annualPayrollAccountingHt), annual_accounting_ttc: data.annualAccountingTtc === '' ? null : Number(data.annualAccountingTtc), annual_payroll_accounting_ttc: data.annualPayrollAccountingTtc === '' ? null : Number(data.annualPayrollAccountingTtc),
    company_creation_date: data.companyCreationDate || null, first_fiscal_year_end: data.firstFiscalYearEnd || null,
    first_fiscal_year_type: data.firstFiscalYearType || 'court_31_12', software: data.software || 'MYUNISOFT',
    team_assignment: data.teamAssignment || {}, notes: data.notes || null, updated_at: new Date().toISOString(),
  };
  if (id) { const { error } = await need().from('ldm_prospects').update(row).eq('id', id); if (error) throw error; return id; }
  const { data: created, error } = await need().from('ldm_prospects')
    .insert({ ...row, ...(portefeuilleId ? { portefeuille_id: portefeuilleId } : {}), created_by_user_id: userId }).select('id').single();
  if (error) throw error;
  return created.id;
}

export async function deleteProspect(prospectId) {
  const { data, error } = await need().rpc('pilotage_delete_prospect', { p_prospect_id: prospectId });
  if (error) throw error;
  return data;
}

/* ───────── Décision interne d'ouverture ───────── */
export async function listOpeningPortfolios() {
  const { data, error } = await need().rpc('pilotage_list_opening_portfolios');
  if (error) throw error;
  return data || [];
}
export async function listOpeningTeam(prospectId) {
  const { data, error } = await need().rpc('pilotage_list_opening_team', { p_prospect_id: prospectId });
  if (error) throw error;
  return (data || []).map(t => ({ id: String(t.id), name: t.nom, role: t.role, roles: t.roles || [] }));
}
export async function requestClientOpening(prospectId, note = '') {
  const { data, error } = await need().rpc('pilotage_request_client_opening', { p_prospect_id: prospectId, p_note: note || null });
  if (error) throw error;
  return data;
}
export async function createClientFromProspect(prospectId) {
  const clientResult = await need().rpc('pilotage_create_client_from_prospect', { p_prospect_id: prospectId });
  if (clientResult.error) throw clientResult.error;
  const budgetResult = await need().rpc('pilotage_sync_initial_client_budget', { p_prospect_id: prospectId });
  if (budgetResult.error) throw new Error(`Le dossier client est créé, mais la synchronisation de son budget a échoué : ${budgetResult.error.message || 'erreur inconnue'}. Relancez la validation pour réessayer.`);
  return clientResult.data;
}
export async function rejectClientOpening(prospectId, note) {
  const { data, error } = await need().rpc('pilotage_reject_client_opening', { p_prospect_id: prospectId, p_note: note });
  if (error) throw error;
  return data;
}

/* ───────── Règles de validation (rôles habilités, quatre yeux) ───────── */
export async function loadApprovalSettings() {
  const { data, error } = await need().from('ldm_settings').select('approver_roles,allow_self_approval').limit(1).maybeSingle();
  if (error) throw error;
  return data ? { approverRoles: data.approver_roles || DEFAULT_SETTINGS.approverRoles, allowSelfApproval: !!data.allow_self_approval, stored: true } : { ...DEFAULT_SETTINGS, stored: false };
}
export async function saveApprovalSettings(s) {
  const row = { approver_roles: s.approverRoles, allow_self_approval: !!s.allowSelfApproval, updated_at: new Date().toISOString() };
  const { data: existing, error: readError } = await need().from('ldm_settings').select('portefeuille_id').limit(1).maybeSingle();
  if (readError) throw readError;
  const query = existing ? need().from('ldm_settings').update(row).eq('portefeuille_id', existing.portefeuille_id) : need().from('ldm_settings').insert(row);
  const { error } = await query;
  if (error) throw error;
}
