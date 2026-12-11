import { getAnnualAssemblyProfile, getAnnualAssemblyStatus } from './rules.js';
import { getClientAssignments } from '../procedures/comprehensiveReport.js';

export function isAgoCompleted(row) {
  const profile = row?.profile || getAnnualAssemblyProfile(row?.client || {});
  const record = row?.record || {};
  if (!profile.annualAssemblyApplicable) return false;
  if (getAnnualAssemblyStatus(record) !== 'tenue') return false;
  // Compatibilité : les clôtures historiques antérieures au workflow quatre-yeux restent acquises.
  if (record?._validationRequired !== true) return true;
  return record?.workflow?.pv_archive === true
    && record?.collaboratorSubmission?.status === 'submitted'
    && record?.adminValidation?.status === 'validated';
}

export function buildAgoCollaboratorStats(rows = [], collaborators = []) {
  const teamByMember = new Map(collaborators.map(person => [String(person.team_member_id || ''), person]));
  const groups = new Map();
  const ensure = (id, name) => {
    if (!groups.has(id)) groups.set(id, { id, name, total: 0, done: 0, pending: 0, late: 0, notConcerned: 0, depositPending: 0 });
    return groups.get(id);
  };
  for (const row of rows) {
    const profile = row.profile || getAnnualAssemblyProfile(row.client || {});
    const assignments = getClientAssignments(row.client || {}, collaborators, teamByMember);
    const primary = assignments.find(item => item.role === 'collaborateur')
      || assignments.find(item => item.role === 'chef_mission')
      || assignments.find(item => item.role === 'collaborateur_assistant')
      || assignments.find(item => item.role === 'expert');
    const person = primary?.person;
    const fallbackName = String(primary?.name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleLowerCase('fr').replace(/\s+/g, '-');
    const id = person?.user_id ? String(person.user_id) : person?.team_member_id ? `team:${person.team_member_id}` : primary?.teamMemberId ? `team:${primary.teamMemberId}` : fallbackName ? `name:${fallbackName}` : 'unassigned';
    const name = person?.display_name || primary?.name || 'Non attribué';
    const group = ensure(id, name);
    if (!profile.annualAssemblyApplicable) { group.notConcerned += 1; continue; }
    group.total += 1;
    if (isAgoCompleted({ ...row, profile })) group.done += 1;
    else group.pending += 1;
    if (row.isLate) group.late += 1;
    if (profile.depositRequired && getAnnualAssemblyStatus(row.record || {}) === 'tenue' && row.record?.depose !== true && !row.record?.deposeDate) group.depositPending += 1;
  }
  return [...groups.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'fr'));
}

export function summarizeAgoRows(rows = []) {
  const applicable = rows.filter(row => (row.profile || getAnnualAssemblyProfile(row.client || {})).annualAssemblyApplicable);
  const done = applicable.filter(isAgoCompleted).length;
  const held = applicable.filter(row => getAnnualAssemblyStatus(row.record || {}) === 'tenue').length;
  const late = applicable.filter(row => row.isLate).length;
  const notConcerned = rows.length - applicable.length;
  const awaitingValidation = applicable.filter(row => getAnnualAssemblyStatus(row.record || {}) === 'tenue' && row.record?.workflow?.pv_archive === true && row.record?.collaboratorSubmission?.status === 'submitted' && row.record?.adminValidation?.status !== 'validated').length;
  const depositPending = applicable.filter(row => { const profile = row.profile || getAnnualAssemblyProfile(row.client || {}); return profile.depositRequired && getAnnualAssemblyStatus(row.record || {}) === 'tenue' && row.record?.depose !== true && !row.record?.deposeDate; }).length;
  return { total: applicable.length, done, pending: applicable.length - done, held, late, awaitingValidation, depositPending, notConcerned, rate: applicable.length ? Math.round(done / applicable.length * 100) : 0 };
}
