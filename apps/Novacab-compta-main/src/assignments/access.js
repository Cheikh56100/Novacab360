const normalizeRole = value => String(value || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ -]+/g, '_');
const TRANSFER_ROLES = new Set(['admin', 'super_admin', 'expert', 'directeur_mission', 'directeur_de_mission', 'chef_mission', 'chef_de_mission']);

export function canManageDossierTransfers(member) {
  // Aligne le garde-fou de l'interface sur la fonction SQL : un membre inactif
  // ne doit pas voir les actions de transfert, même si son rôle historique est habilité.
  if (normalizeRole(member?.statut || 'actif') !== 'actif') return false;
  const roles = [member?.role, ...(Array.isArray(member?.roles) ? member.roles : [])].map(normalizeRole);
  return roles.some(role => TRANSFER_ROLES.has(role));
}

export function activeTeamMembers(team = [], portfolioId) {
  return team.filter(person => {
    const status = normalizeRole(person?.statut || 'actif');
    const samePortfolio = portfolioId == null || String(person?.portefeuille_id ?? person?.portefeuilleId ?? portfolioId) === String(portfolioId);
    return samePortfolio && status === 'actif' && person?.id != null;
  });
}

export function validateTransferAssignments({ fromId, toId, team = [], portfolioId }) {
  if (!String(fromId || '').trim()) return 'Sélectionnez le collaborateur actuellement responsable.';
  if (!String(toId || '').trim()) return 'Sélectionnez le collaborateur repreneur.';
  if (String(fromId) === String(toId)) return 'Le collaborateur sortant et le repreneur doivent être différents.';
  const eligible = new Map(activeTeamMembers(team, portfolioId).map(person => [String(person.id), person]));
  if (!eligible.has(String(fromId))) return 'Le collaborateur actuellement responsable est introuvable, inactif ou hors portefeuille.';
  if (!eligible.has(String(toId))) return 'Le collaborateur repreneur est introuvable, inactif ou hors portefeuille.';
  return '';
}

const normalizePersonName = value => String(value || '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').toLocaleLowerCase('fr-FR');
const isActiveMember = person => normalizeRole(person?.statut || 'actif') === 'actif';

export function inspectClientAssignments(clients = [], team = []) {
  const people = new Map(team.filter(person => person?.id != null).map(person => [String(person.id), person]));
  const fields = [
    [['collaborateur_id', 'responsableId'], ['collab', 'responsableName'], 'Collaborateur'],
    [['expert_id', 'expertId'], ['expert', 'expertName'], 'Expert'],
    [['chefMission_id', 'chefMissionId'], ['chefMission', 'chefMissionName'], 'Chef de mission'],
    [['collaborateurAssistant_id', 'collaborateurAssistantId'], ['collaborateurAssistant', 'collaborateurAssistantName'], 'Assistant'],
  ];
  const issues = [];
  for (const client of clients) {
    for (const [idKeys, nameKeys, label] of fields) {
      const id = String(idKeys.map(key => client?.[key]).find(value => value != null && String(value).trim()) || '').trim();
      const name = String(nameKeys.map(key => client?.[key]).find(value => value != null && String(value).trim()) || '').trim();
      const base = { clientId: String(client.id), clientName: client.nom || 'Client sans nom', role: label, assignedId: id, assignedName: name };
      if (id) {
        const person = people.get(id);
        if (!person) issues.push({ ...base, issue: 'id_unknown' });
        else if (!isActiveMember(person)) issues.push({ ...base, issue: 'member_inactive' });
        else if (name && normalizePersonName(name) !== normalizePersonName(person.nom)) {
          issues.push({ ...base, issue: 'name_mismatch', directoryName: person.nom || '' });
        }
      } else if (name) {
        const matches = team.filter(person => normalizePersonName(person.nom) === normalizePersonName(name));
        if (matches.length > 1) issues.push({ ...base, issue: 'ambiguous_name' });
        else if (matches.length === 1 && !isActiveMember(matches[0])) issues.push({ ...base, issue: 'member_inactive' });
        else if (matches.length === 0) issues.push({ ...base, issue: 'legacy_name' });
      }
    }
  }
  return issues;
}
