// Répartition des dossiers par responsable (périmètre visible de l'utilisateur).
// Chaque dossier n'est compté qu'une fois dans le périmètre ; un dossier partagé compte une fois pour chaque responsable.

const ROLE_LABELS = {
  collaborateur: 'Collaborateur', chef_mission: 'Chef de mission', chef_de_mission: 'Chef de mission', directeur_mission: 'Directeur de mission',
  directeur_de_mission: 'Directeur de mission', expert: 'Expert', expert_comptable: 'Expert-comptable', associe: 'Associé',
  admin: 'Administrateur', super_admin: 'Administrateur', direction: 'Direction', assistant: 'Assistant', assistante: 'Assistant',
};
export const normKey = v => String(v ?? '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr');
export function roleLabel(member, fallback = '') {
  const raw = member?.role || (Array.isArray(member?.roles) ? member.roles[0] : '') || fallback;
  const k = normKey(raw).replace(/[ -]+/g, '_');
  if (!k) return '—';
  return ROLE_LABELS[k] || (String(raw).charAt(0).toUpperCase() + String(raw).slice(1).replaceAll('_', ' '));
}

// [champ id, champ nom, fonction par défaut si le profil n'a pas de rôle]
const ASSIGNMENT_FIELDS = [
  ['collaborateur_id', 'collab', 'collaborateur'], ['chefMission_id', 'chefMission', 'chef_mission'],
  ['collaborateurAssistant_id', 'collaborateurAssistant', 'collaborateur'],
  ['responsable_id', null, ''],
];

export function computeDistribution(scope, teamMembers = []) {
  const byId = new Map(teamMembers.map(t => [String(t.id), t]));
  const byName = new Map(teamMembers.filter(t => t.nom).map(t => [normKey(t.nom), t]));
  const people = new Map(); // key -> { key, nom, fonction, ids:Set }
  let unassigned = 0;
  for (const c of scope) {
    const keys = new Set();
    for (const [idF, nameF, defRole] of ASSIGNMENT_FIELDS) {
      const id = c[idF] ? String(c[idF]) : '';
      const name = nameF && c[nameF] ? String(c[nameF]).trim() : '';
      const member = (id && byId.get(id)) || (name && byName.get(normKey(name))) || null;
      let key = null, nom = '', fonction = '';
      if (member) { key = `id:${member.id}`; nom = member.nom; fonction = roleLabel(member, defRole); }
      else if (name) { key = `name:${normKey(name)}`; nom = name; fonction = roleLabel(null, defRole); }
      if (!key) continue;
      keys.add(key);
      if (!people.has(key)) people.set(key, { key, nom, fonction, ids: new Set() });
    }
    if (keys.size === 0) unassigned += 1;
    for (const k of keys) people.get(k).ids.add(String(c.id));
  }
  const total = scope.length;
  const rows = [...people.values()].map(p => ({ key: p.key, nom: p.nom, fonction: p.fonction, count: p.ids.size, part: total ? Math.round(p.ids.size / total * 100) : 0, ids: p.ids }))
    .sort((a, b) => b.count - a.count || a.nom.localeCompare(b.nom, 'fr'));
  return { total, rows, unassigned };
}
