const ACTIVE = value => !value || String(value).trim().toLowerCase() === 'actif';
const categoryKey = value => { const key = String(value || '').trim().toLowerCase().replace(/[ -]+/g, '_'); return ['e_facturation', 'facturation_electronique_clients'].includes(key) ? 'facturation_electronique' : key; };
const DATE = value => value ? String(value).slice(0, 10) : '';

export const COMPREHENSIVE_MODULES = [
  { key: 'ebics', label: 'EBICS', kind: 'coverage' },
  { key: 'age_ago', label: 'AGE / AGO', kind: 'activity' },
  { key: 'box', label: 'Box', kind: 'coverage' },
  { key: 'facturation_electronique', label: 'Facturation électronique', kind: 'coverage' },
  { key: 'lcbft', label: 'LCB-FT', kind: 'coverage' },
  { key: 'lettres_mission', label: 'Lettres de mission', kind: 'coverage' },
  { key: 'maintien', label: 'Maintien de mission', kind: 'coverage' },
  { key: 'missions', label: 'Missions opérationnelles', kind: 'activity' },
  { key: 'reprises', label: 'Reprises de dossiers', kind: 'activity' },
  { key: 'fins_mission', label: 'Fins de mission', kind: 'activity' },
];

const latestByClient = rows => {
  const result = new Map();
  for (const row of rows || []) {
    const id = String(row.client_id || '');
    if (!id) continue;
    const previous = result.get(id);
    if (!previous || DATE(row.updated_at || row.created_at || row.decided_at) >= DATE(previous.updated_at || previous.created_at || previous.decided_at)) result.set(id, row);
  }
  return result;
};
const rowsForClient = (rows, id) => (rows || []).filter(row => String(row.client_id || '') === String(id));
const ratio = (done, total) => ({ done, total, remaining: Math.max(0, total - done), rate: total ? Math.round(done / total * 100) : 0 });
const normalizePersonName = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr');
export const NOVACAB_ASSIGNMENT_ROLES = [
  { key: 'expert', label: 'Expert', idField: 'expertId', nameField: 'expertName' },
  { key: 'chef_mission', label: 'Chef de mission', idField: 'chefMissionId', nameField: 'chefMissionName' },
  { key: 'collaborateur', label: 'Collaborateur', idField: 'responsableId', nameField: 'responsableName' },
  { key: 'collaborateur_assistant', label: 'Collaborateur assistant', idField: 'collaborateurAssistantId', nameField: 'collaborateurAssistantName' },
];
const personId = person => person ? (person.user_id ? String(person.user_id) : `team:${String(person.team_member_id || '')}`) : '';
export function getClientAssignments(client, collaborators = [], teamByMember = new Map()) {
  const assignments = [];
  // Les anciens dossiers peuvent stocker soit l'identifiant du membre d'équipe,
  // soit l'UUID Supabase du compte utilisateur. Résoudre les deux formats évite
  // de présenter un collaborateur connu comme « non identifié ».
  const personById = new Map();
  for (const person of collaborators) {
    if (person?.team_member_id) personById.set(String(person.team_member_id), person);
    if (person?.user_id) personById.set(String(person.user_id), person);
  }
  for (const [key, person] of teamByMember.entries()) {
    if (key && person) personById.set(String(key), person);
  }
  for (const role of NOVACAB_ASSIGNMENT_ROLES) {
    let rawId = String(client?.[role.idField] || '').trim();
    let rawName = String(client?.[role.nameField] || '').trim();
    // Compatibilité avec les anciens champs responsables génériques.
    if (role.key === 'collaborateur') {
      rawId ||= String(client?.responsableId || '').trim();
      rawName ||= String(client?.responsableName || client?.collab || '').trim();
    }
    if (!rawId && !rawName) continue;
    let person = rawId ? (personById.get(rawId) || teamByMember.get(rawId)) : null;
    if (!person && rawName) {
      const matches = collaborators.filter(candidate => normalizePersonName(candidate.display_name || candidate.nom) === normalizePersonName(rawName));
      if (matches.length === 1) person = matches[0];
    }
    assignments.push({ role: role.key, roleLabel: role.label, person, personId: personId(person), name: person?.display_name || rawName || 'Responsable non identifié', teamMemberId: person?.team_member_id ? String(person.team_member_id) : rawId || null });
  }
  return assignments;
}
const assignmentsFor = (client, collaborators, teamByMember) => getClientAssignments(client, collaborators, teamByMember);

import { toLocalDateOnly } from '../strategic/dateOnly.js';

export function buildComprehensiveReport({ clients = [], procedures = [], collaborators = [], modules = {}, selectedCollaborator = '', today = toLocalDateOnly() } = {}) {
  const activeClients = clients.filter(client => ACTIVE(client.statutDossier));
  const excludedClients = clients.filter(client => !ACTIVE(client.statutDossier));
  const teamByMember = new Map(collaborators.map(person => [String(person.team_member_id || ''), person]));
  const assignmentsByClient = new Map(activeClients.map(client => [String(client.id), assignmentsFor(client, collaborators, teamByMember)]));
  const ownerByClient = new Map(activeClients.map(client => {
    const assignments = assignmentsByClient.get(String(client.id)) || [];
    const primary = assignments.find(item => item.role === 'collaborateur') || assignments[0];
    return [String(client.id), { id: primary?.personId || 'unassigned', teamMemberId: primary?.teamMemberId || null, name: primary?.name || 'Non attribué', assignments }];
  }));
  const selectedTeamMemberIds = new Set(collaborators.filter(person => personId(person) === String(selectedCollaborator)).map(person => String(person.team_member_id || '')));
  const hasSelectedAssignment = client => assignmentsFor(client, collaborators, teamByMember).some(item => item.personId === String(selectedCollaborator) || (item.teamMemberId && selectedTeamMemberIds.has(String(item.teamMemberId))));
  const scopedExcludedClients = selectedCollaborator ? excludedClients.filter(hasSelectedAssignment) : excludedClients;
  const groups = new Map();
  for (const person of collaborators) {
    const id = personId(person);
    if (id) groups.set(id, { id, name: person.display_name || 'Responsable', clients: [] });
  }
  for (const client of activeClients) {
    const assignments = assignmentsByClient.get(String(client.id)) || [];
    const uniquePeople = new Map(assignments.filter(item => item.personId).map(item => [item.personId, item]));
    if (!uniquePeople.size) {
      if (!groups.has('unassigned')) groups.set('unassigned', { id: 'unassigned', name: 'Non attribué', clients: [] });
      groups.get('unassigned').clients.push(client);
    } else {
      for (const [id] of uniquePeople) groups.get(id)?.clients.push(client);
    }
  }
  for (const person of collaborators) {
    const memberId = String(person.team_member_id || '');
    if (!memberId) continue;
    const id = person.user_id ? String(person.user_id) : `team:${memberId}`;
    if (!groups.has(id)) groups.set(id, { id, name: person.display_name || 'Collaborateur', clients: [] });
  }

  const cases = latestByClient(modules.lcbftCases);
  const letters = latestByClient(modules.letters);
  const maintenance = latestByClient(modules.maintenance);
  const operationalMissions = modules.missions || [];
  const takeovers = modules.takeovers || [];
  const closures = modules.closures || [];
  const agoRecords = modules.agoRecords || [];
  const proceduresByClient = new Map();
  for (const row of procedures) {
    const id = String(row.client_id || '');
    if (!proceduresByClient.has(id)) proceduresByClient.set(id, []);
    proceduresByClient.get(id).push(row);
  }

  const evaluate = client => {
    const id = String(client.id);
    const clientProcedures = proceduresByClient.get(id) || [];
    const categoryRows = key => clientProcedures.filter(row => categoryKey(row.category) === key);
    const ebicsRows = categoryRows('ebics');
    const boxRows = categoryRows('box');
    const eInvoiceRows = categoryRows('facturation_electronique');
    const caseRow = cases.get(id);
    const questionnaireRows = (modules.questionnaires || []).filter(row => caseRow && String(row.case_id) === String(caseRow.id));
    const diligenceRows = rowsForClient(modules.diligences, id);
    const latestQuestionnaire = [...questionnaireRows].sort((a, b) => Number(b.version_number || 0) - Number(a.version_number || 0))[0];
    const lcbftDone = Boolean(caseRow && ['validated', 'closed'].includes(caseRow.status) && (!latestQuestionnaire || latestQuestionnaire.status === 'validated') && diligenceRows.every(row => ['completed', 'not_applicable'].includes(row.status)));
    const letter = letters.get(id);
    const maintenanceRow = maintenance.get(id);
    const operationRows = rowsForClient(operationalMissions, id).filter(row => !row.deleted_at);
    const takeoverRows = takeovers.filter(row => String(row.client_id || '') === id);
    const closureRows = closures.filter(row => String(row.client_id || '') === id);
    const agoRows = agoRecords.filter(row => String(row.client_id || '') === id).map(row => { const record = row.record || {}; const state = String(record.agoStatut || (record.ago ? 'tenue' : 'a_suivre')); const profile = String(row.legal_form || record.legalForm || client.formeJuridique || client.forme_juridique || '').toUpperCase(); const isSci = profile === 'SCI'; const civil = ['SCI','SC','SCM','SCP','SCCV','SCPI'].includes(profile); const noAssembly = ['EI','EIRL','MICRO-ENTREPRISE','MICRO ENTREPRISE'].includes(profile); const depositRequired = record.depositRequired !== undefined ? !!record.depositRequired : !civil; const done = state === 'tenue' && (record._validationRequired !== true || (record.workflow?.pv_archive === true && record.collaboratorSubmission?.status === 'submitted' && record.adminValidation?.status === 'validated')); const closure = client.annualData?.[String(row.exercise_year)]?.dateCloture || client.dateCloture || `${row.exercise_year}-12-31`; const due = record.deadline || (() => { const match = String(closure).match(/^(\d{4})-(\d{2})-(\d{2})$/); if(!match)return null; const total=Number(match[1])*12+Number(match[2])-1+6, y=Math.floor(total/12), m=total%12+1, d=Math.min(Number(match[3]),new Date(y,m,0).getDate()); return `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`; })(); return { ...row, title: `AGE / AGO ${row.exercise_year}`, status: isSci || noAssembly || state === 'non_concerne' ? 'not_applicable' : done ? 'completed' : 'in_progress', due_date: isSci ? null : (row.due_date || due), record }; });
    const legalForm = String(client.formeJuridique || client.forme_juridique || '').trim().toUpperCase();
    if (legalForm === 'SCI' && agoRows.length === 0) { const closureYear = Number(String(client.dateCloture || client.date_cloture || '').slice(0,4)); const exerciseYear = Number.isInteger(closureYear) && closureYear >= 1900 ? closureYear : new Date().getFullYear() - 1; agoRows.push({ client_id: id, exercise_year: exerciseYear, title: `AGE / AGO ${exerciseYear}`, status: 'not_applicable', due_date: null, legal_form: 'SCI', record: { agoStatut: 'non_concerne', depositRequired: false } }); }
    const covered = {
      ebics: ebicsRows.some(row => row.ebics_is_active !== false && row.ebics_bank_status === 'validated'),
      box: boxRows.some(row => row.status === 'completed'),
      facturation_electronique: eInvoiceRows.some(row => row.status === 'completed'),
      lcbft: lcbftDone,
      lettres_mission: Boolean(letter && letter.status === 'signed'),
      maintien: Boolean(maintenanceRow),
    };
    return {
      client, owner: ownerByClient.get(id), covered,
      detail: {
        ebics: ebicsRows, box: boxRows, facturation_electronique: eInvoiceRows,
        lcbft: caseRow || null, questionnaire: questionnaireRows[0] || null, diligences: diligenceRows,
        lettres_mission: letter || null, maintien: maintenanceRow || null,
        missions: operationRows, reprises: takeoverRows, fins_mission: closureRows, age_ago: agoRows,
      },
    };
  };
  const evaluated = activeClients.map(evaluate);
  const scoped = selectedCollaborator ? evaluated.filter(item => (assignmentsByClient.get(String(item.client.id)) || []).some(assignment => assignment.personId === String(selectedCollaborator))) : evaluated;
  const moduleStats = COMPREHENSIVE_MODULES.map(module => {
    if (module.kind === 'coverage') {
      const done = scoped.filter(item => item.covered[module.key]).length;
      return { ...module, ...ratio(done, scoped.length) };
    }
    const rows = scoped.flatMap(item => item.detail[module.key] || []);
    const notConcerned = rows.filter(row => row.status === 'not_applicable').length;
    const applicableRows = rows.filter(row => row.status !== 'not_applicable');
    const done = applicableRows.filter(row => row.status === 'completed' || row.status === 'closed' || row.status === 'signed').length;
    return { ...module, total: applicableRows.length, notConcerned, done, remaining: Math.max(0, applicableRows.length - done), rate: applicableRows.length ? Math.round(done / applicableRows.length * 100) : 0 };
  });
  const collaboratorsReport = [...groups.values()].map(group => {
    const dossierSet = evaluated.filter(item => (assignmentsByClient.get(String(item.client.id)) || []).some(assignment => assignment.personId === group.id));
    const moduleRows = COMPREHENSIVE_MODULES.filter(module => module.kind === 'coverage').map(module => {
      const done = dossierSet.filter(item => item.covered[module.key]).length;
      return { ...module, ...ratio(done, dossierSet.length) };
    });
    const agoActivity = dossierSet.flatMap(item => item.detail.age_ago || []);
    const agoApplicable = agoActivity.filter(row => row.status !== 'not_applicable');
    moduleRows.push({ key: 'age_ago', label: 'AGE / AGO', kind: 'activity', total: agoApplicable.length, notConcerned: agoActivity.filter(row => row.status === 'not_applicable').length, done: agoApplicable.filter(row => row.status === 'completed').length, remaining: agoApplicable.filter(row => row.status !== 'completed').length, rate: agoApplicable.length ? Math.round(agoApplicable.filter(row => row.status === 'completed').length / agoApplicable.length * 100) : 0 });
    const dossierIds = new Set(dossierSet.map(item => String(item.client.id)));
    const procRows = procedures.filter(row => dossierIds.has(String(row.client_id || '')));
    return {
      id: group.id, name: group.name, dossierCount: dossierSet.length, roleCounts: NOVACAB_ASSIGNMENT_ROLES.map(role => ({ role: role.key, label: role.label, count: dossierSet.filter(item => (assignmentsByClient.get(String(item.client.id)) || []).some(assignment => assignment.personId === group.id && assignment.role === role.key)).length })).filter(item => item.count > 0), modules: moduleRows,
      procedures: {
        total: procRows.length,
        completed: procRows.filter(row => row.status === 'completed').length,
        inProgress: procRows.filter(row => ['draft', 'in_progress'].includes(row.status)).length,
        blocked: procRows.filter(row => row.status === 'blocked').length,
        suspended: procRows.filter(row => row.status === 'suspended').length,
        late: procRows.filter(row => !['completed', 'not_applicable', 'closed', 'signed', 'cancelled', 'archived', 'suspended'].includes(row.status) && row.due_date && row.due_date < today).length,
      },
    };
  }).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const selectedPerson = collaboratorsReport.find(person => person.id === selectedCollaborator);
  const scopedCollaboratorsReport = selectedCollaborator ? collaboratorsReport.filter(person => person.id === selectedCollaborator) : collaboratorsReport;
  const dossierRows = scoped.map(item => {
    const statusByModule = COMPREHENSIVE_MODULES.filter(module => module.kind === 'coverage').map(module => ({ key: module.key, label: module.label, done: item.covered[module.key] }));
    const ebicsBanks = item.detail.ebics.map(row => ({ bank: row.ebics_bank_name || 'Banque non renseignée', status: row.ebics_bank_status || row.status || 'Non renseigné', active: row.ebics_is_active !== false }));
    const lcbft = item.detail.lcbft;
    const lcbftDiligences = item.detail.diligences;
    const activeProcedures = Object.values(item.detail).flat().filter(row => row && row.due_date && row.status !== 'completed' && row.due_date < today);
    return {
      id: item.client.id, name: item.client.nom, siren: item.client.siren || '', status: item.client.statutDossier || 'actif',
      collaborator: (item.owner?.assignments || []).find(assignment => assignment.role === 'collaborateur')?.name || item.owner?.name || 'Non attribué', assignmentSummary: (item.owner?.assignments || []).map(assignment => `${assignment.roleLabel} : ${assignment.name}`).join(' · ') || 'Non attribué', ownerId: item.owner?.id || 'unassigned', assignments: item.owner?.assignments || [],
      modules: statusByModule, ebicsBanks, lcbftStatus: lcbft?.status || 'Non ouvert',
      lcbftRisk: lcbft?.risk_level || 'Non évalué', lcbftQuestionnaireStatus: item.detail.questionnaire?.status || 'Non renseigné', diligenceTotal: lcbftDiligences.length,
      diligenceDone: lcbftDiligences.filter(row => ['completed', 'not_applicable'].includes(row.status)).length,
      letterStatus: item.detail.lettres_mission?.status || 'Non générée', maintenanceDecision: item.detail.maintien?.decision || 'Non renseignée', maintenanceExercise: item.detail.maintien?.exercice || '',
      missions: item.detail.missions, takeovers: item.detail.reprises, closures: item.detail.fins_mission, ageAgo: item.detail.age_ago,
      lateCount: activeProcedures.length,
    };
  });
  const scopedIds = new Set(scoped.map(item => String(item.client.id)));
  const countByStatus = (rows, field = 'status') => {
    const counts = new Map();
    for (const row of rows || []) { const value = String(row?.[field] || 'Non renseigné'); counts.set(value, (counts.get(value) || 0) + 1); }
    return [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fr'));
  };
  const scopedCases = (modules.lcbftCases || []).filter(row => scopedIds.has(String(row.client_id)));
  const scopedCaseIds = new Set(scopedCases.map(row => String(row.id)));
  const scopedModuleRows = rows => (rows || []).filter(row => scopedIds.has(String(row.client_id || '')));
  const moduleBreakdowns = {
    lcbftStatus: countByStatus(scopedCases),
    lcbftRisk: countByStatus(scopedCases, 'risk_level'),
    questionnaireStatus: countByStatus((modules.questionnaires || []).filter(row => scopedCaseIds.has(String(row.case_id)))),
    diligenceStatus: countByStatus((modules.diligences || []).filter(row => scopedCaseIds.has(String(row.case_id)))),
    letterStatus: countByStatus(scopedModuleRows(modules.letters)),
    maintenanceDecision: countByStatus(scopedModuleRows(modules.maintenance), 'decision'),
    missionStatus: countByStatus(scopedModuleRows(operationalMissions)),
    takeoverStatus: countByStatus(scopedModuleRows(takeovers)),
    closureStatus: countByStatus(scopedModuleRows(closures)),
  };
  const statusCounts = {
    active: activeClients.length,
    inactive: scopedExcludedClients.filter(client => String(client.statutDossier || '').toLowerCase() === 'inactif').length,
    transfer: scopedExcludedClients.filter(client => String(client.statutDossier || '').toLowerCase() === 'transfert').length,
    other: scopedExcludedClients.filter(client => !['inactif', 'transfert'].includes(String(client.statutDossier || '').toLowerCase())).length,
  };
  const ebicsBanks = scoped.flatMap(item => item.detail.ebics.map(row => ({ client: item.client.nom, siren: item.client.siren || '', collaborator: item.owner?.name || 'Non attribué', bank: row.ebics_bank_name || 'Banque non renseignée', status: row.ebics_bank_status || row.status || 'Non renseigné', active: row.ebics_is_active !== false, activatedAt: row.ebics_activated_at || null })));
  const anomalies = [];
  const unassigned = dossierRows.filter(row => row.ownerId === 'unassigned' || row.ownerId === '');
  if (unassigned.length) anomalies.push({ title: 'Dossiers actifs non attribués', count: unassigned.length, dossiers: unassigned.map(row => row.name) });
  const noEbics = dossierRows.filter(row => !row.ebicsBanks.length);
  if (noEbics.length) anomalies.push({ title: 'Dossiers sans procédure ou banque EBICS renseignée', count: noEbics.length, dossiers: noEbics.map(row => row.name) });
  const missingSiren = dossierRows.filter(row => !row.siren);
  if (missingSiren.length) anomalies.push({ title: 'Dossiers sans SIREN', count: missingSiren.length, dossiers: missingSiren.map(row => row.name) });
  const actionItems = moduleStats.filter(module => !['lcbft', 'maintien'].includes(module.key) && module.kind === 'coverage' && module.remaining > 0).map(module => ({ priority: module.key === 'ebics' || module.key === 'lcbft' ? 'Haute' : 'Normale', text: `${module.remaining} dossier(s) actif(s) restent à couvrir pour ${module.label}.` }));
  const agoAction = moduleStats.find(module => module.key === 'age_ago');
  if (agoAction?.remaining > 0) actionItems.push({ priority: 'Haute', text: `${agoAction.remaining} procédure(s) AGE / AGO restent à finaliser sur les dossiers concernés.` });
  if (unassigned.length) actionItems.unshift({ priority: 'Haute', text: `Affecter ${unassigned.length} dossier(s) actif(s) à un collaborateur.` });
  return {
    activeClients: activeClients.length, statusCounts, moduleStats, moduleBreakdowns, collaborators: scopedCollaboratorsReport, allCollaborators: collaboratorsReport,
    selectedCollaborator: selectedPerson || null, dossierRows, excludedClients: scopedExcludedClients.map(client => ({ name: client.nom, siren: client.siren || '', status: client.statutDossier || 'Non renseigné' })),
    ebicsBanks, anomalies, actionItems, scopedDossierCount: scoped.length,
    activity: {
      missions: scoped.reduce((sum, item) => sum + item.detail.missions.length, 0),
      takeovers: scoped.reduce((sum, item) => sum + item.detail.reprises.length, 0),
      closures: scoped.reduce((sum, item) => sum + item.detail.fins_mission.length, 0),
      ageAgo: scoped.reduce((sum, item) => sum + item.detail.age_ago.length, 0),
    },
    generatedAt: today,
  };
}
