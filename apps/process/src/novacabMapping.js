/** Adaptateur Process : conserve les champs historiques propres à cet espace. */
import { normalizeNovacabClientRow as normalizeSharedClientRow, normalizeNovacabTeamRow, normalizeClientProfile } from '@novacab/clients/novacabClientMapping';
import { canSwitchDossierMode, filterDossiersForMember, isAdminDossierMember, roleKey, hasFullDossierAccess } from '@novacab/permissions';
export { normalizeNovacabTeamRow, normalizeClientProfile };
export { canSwitchDossierMode, filterDossiersForMember as filterNovacabClientsForMember, isAdminDossierMember, roleKey };
export function hasFullNovacabDossierAccess(member) { return hasFullDossierAccess(member); }
export function normalizeNovacabClientRow(row = {}) { return normalizeSharedClientRow(row, { includeProcessFields: true }); }
