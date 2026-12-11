/** Adaptateur Compta : conserve le contrat historique de cet espace. */
import { normalizeNovacabClientRow as normalizeSharedClientRow, normalizeNovacabTeamRow, normalizeClientProfile } from '@novacab/clients/novacabClientMapping';
import { filterDossiersForMember, hasFullDossierAccess } from '@novacab/permissions';
export { normalizeNovacabTeamRow, normalizeClientProfile };
/** Filtrage UI complémentaire ; la RLS Supabase reste l'autorité de sécurité. */
export function hasFullNovacabDossierAccess(member) { return hasFullDossierAccess(member); }
export function filterNovacabClientsForMember(clients, member) { return filterDossiersForMember(clients, member, 'direction'); }
export function normalizeNovacabClientRow(row = {}) { return normalizeSharedClientRow(row); }
