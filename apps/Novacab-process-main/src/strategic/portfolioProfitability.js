const normalize = value => String(value ?? '').trim().toLocaleLowerCase('fr');
const unique = rows => [...new Map(rows.filter(Boolean).map(row => [String(row.id), row])).values()];

/**
 * Construit la rentabilité par portefeuille de chef de mission.
 * Les coûts d'un membre présent dans plusieurs portefeuilles sont ventilés
 * au prorata du nombre de dossiers auxquels il contribue dans chaque portefeuille.
 * Ainsi, chaque coût salarial est réparti au maximum une fois sur l'ensemble des portefeuilles.
 */
export function buildPortfolioProfitability({ clients = [], team = [], costs = [], budgets = [], year }) {
  const activeClients = unique(clients.filter(client => {
    const status = normalize(client.statutDossier || client.statut_dossier || 'actif');
    return !['inactif', 'archive', 'archivé', 'transfert', 'en_transfert', 'corbeille'].includes(status)
      && !client.archiveDossier && !client.corbeilleDossier;
  }));
  const costById = new Map(costs.map(cost => [String(cost.team_member_id), cost]));
  const teamById = new Map(team.filter(person => person.team_member_id).map(person => [String(person.team_member_id), person]));
  const teamByName = new Map(team.map(person => [normalize(person.display_name), person]));
  const budgetByClient = new Map();
  budgets.filter(row => Number(row.budget_year) === Number(year) && row.client_id)
    .forEach(row => budgetByClient.set(String(row.client_id), row));

  const resolveMember = (id, name) => {
    if (id && teamById.has(String(id))) return teamById.get(String(id));
    if (name && teamByName.has(normalize(name))) return teamByName.get(normalize(name));
    return null;
  };

  const cdmGroups = new Map();
  activeClients.forEach(client => {
    const cdm = resolveMember(client.chefMissionId, client.chefMissionName);
    const key = cdm?.team_member_id ? String(cdm.team_member_id) : `name:${normalize(client.chefMissionName)}`;
    if (key === 'name:') return;
    if (!cdmGroups.has(key)) cdmGroups.set(key, { key, cdm, label: cdm?.display_name || client.chefMissionName || 'Chef de mission non identifié', clients: [] });
    cdmGroups.get(key).clients.push(client);
  });

  const groups = [...cdmGroups.values()].map(group => {
    const members = new Map();
    const addMember = (person, dossierId) => {
      if (!person?.team_member_id) return;
      const id = String(person.team_member_id);
      if (!members.has(id)) members.set(id, new Set());
      members.get(id).add(String(dossierId));
    };
    group.clients.forEach(client => {
      // Le CDM est responsable de l'ensemble des dossiers de son portefeuille.
      addMember(group.cdm, client.id);
      addMember(resolveMember(client.responsableId, client.responsableName), client.id);
      addMember(resolveMember(client.collaborateurAssistantId, client.collaborateurAssistantName), client.id);
    });
    return { ...group, members };
  });

  const dossierWorkloadByMember = new Map();
  groups.forEach(group => group.members.forEach((dossiers, memberId) => {
    if (!dossierWorkloadByMember.has(memberId)) dossierWorkloadByMember.set(memberId, new Map());
    dossierWorkloadByMember.get(memberId).set(group.key, dossiers.size);
  }));

  return groups.map(group => {
    const dossierCount = group.clients.length;
    const budget = group.clients.reduce((sum, client) => sum + (Number(budgetByClient.get(String(client.id))?.annual_total_ht) || 0), 0);
    const missingBudgets = group.clients.filter(client => !budgetByClient.has(String(client.id))).length;
    let grossTotal = 0, employerTotal = 0, grossGoal = 0, employerGoal = 0, configuredMembers = 0;
    const memberDetails = [];
    group.members.forEach((dossiers, memberId) => {
      const cost = costById.get(memberId);
      if (!cost) return;
      const workloads = dossierWorkloadByMember.get(memberId) || new Map();
      const totalWorkload = [...workloads.values()].reduce((sum, count) => sum + count, 0);
      const allocation = totalWorkload > 0 ? (workloads.get(group.key) || 0) / totalWorkload : 0;
      const gross = Number(cost.annual_gross_salary) || 0;
      const employer = Number(cost.annual_employer_cost) || 0;
      const grossAllocated = gross * allocation;
      const employerAllocated = employer * allocation;
      grossTotal += grossAllocated;
      employerTotal += employerAllocated;
      grossGoal += grossAllocated * (Number(cost.target_gross_multiple) || 3);
      employerGoal += employerAllocated * (Number(cost.target_employer_multiple) || 3);
      configuredMembers += 1;
      const person = teamById.get(memberId);
      memberDetails.push({ id: memberId, name: person?.display_name || memberId, role: person?.role_name || '', dossierCount: dossiers.size, allocation, grossAllocated, employerAllocated });
    });
    return {
      key: group.key, cdmName: group.label, dossierCount, budget, missingBudgets,
      grossTotal, employerTotal, grossGoal, employerGoal, configuredMembers,
      memberCount: group.members.size,
      grossRatio: grossTotal > 0 ? budget / grossTotal : null,
      employerRatio: employerTotal > 0 ? budget / employerTotal : null,
      grossTargetRatio: grossTotal > 0 ? grossGoal / grossTotal : 3,
      employerTargetRatio: employerTotal > 0 ? employerGoal / employerTotal : 3,
      grossGap: budget - grossGoal,
      employerGap: budget - employerGoal,
      memberDetails,
    };
  }).sort((a, b) => a.cdmName.localeCompare(b.cdmName, 'fr'));
}
