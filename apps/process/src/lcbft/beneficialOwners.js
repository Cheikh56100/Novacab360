const text = value => String(value ?? '').trim();
const number = value => {
  if (value === '' || value === null || value === undefined) return null;
  const parsed = Number(String(value).replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : NaN;
};

export function validateBeneficialOwners(owners = []) {
  const errors = [];
  const seen = new Set();
  owners.forEach((owner, index) => {
    const label = `Bénéficiaire ${index + 1}`;
    const name = text(owner.name).toLocaleLowerCase('fr-FR');
    if (!name) errors.push(`${label} : nom ou dénomination obligatoire.`);
    const key = `${text(owner.nature).toLocaleLowerCase('fr-FR')}|${name}`;
    if (name && seen.has(key)) errors.push(`${label} : bénéficiaire déjà présent dans la liste.`);
    if (name) seen.add(key);
    const ownership = number(owner.ownership);
    if (Number.isNaN(ownership) || (ownership !== null && (ownership < 0 || ownership > 100))) {
      errors.push(`${label} : la détention doit être comprise entre 0 et 100 %.`);
    }
    if (owner.pep_status === 'yes' && !text(owner.pep_details)) {
      errors.push(`${label} : précisez les éléments d’analyse PPE (fonction, pays, période ou lien).`);
    }
  });
  return errors;
}

const comparable = owner => ({
  nature: text(owner.nature || 'Personne physique'),
  ownership: number(owner.ownership),
  control: text(owner.control),
  residence_country: text(owner.residence_country),
  pep_status: text(owner.pep_status || 'unknown'),
  identity_document: text(owner.identity_document),
  source: text(owner.source),
});

export function compareBeneficialOwners(previous = [], current = []) {
  const keyOf = owner => `${text(owner.nature || 'Personne physique').toLocaleLowerCase('fr-FR')}|${text(owner.name).toLocaleLowerCase('fr-FR')}`;
  const before = new Map(previous.filter(o => text(o.name)).map(o => [keyOf(o), o]));
  const after = new Map(current.filter(o => text(o.name)).map(o => [keyOf(o), o]));
  const added = [];
  const removed = [];
  const changed = [];
  for (const [key, owner] of after) {
    if (!before.has(key)) added.push(text(owner.name));
    else {
      const old = comparable(before.get(key));
      const next = comparable(owner);
      const fields = Object.keys(next).filter(field => old[field] !== next[field]).map(field => ({ field, from: old[field], to: next[field] }));
      if (fields.length) changed.push({ name: text(owner.name), fields });
    }
  }
  for (const [key, owner] of before) if (!after.has(key)) removed.push(text(owner.name));
  return { added, removed, changed, hasChanges: Boolean(added.length || removed.length || changed.length) };
}
