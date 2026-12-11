import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
test('la fiche client propose une situation synthétique du dirigeant et les honoraires', () => {
  const source = fs.readFileSync(path.join(root, 'src/clients/ClientProfilePage.jsx'), 'utf8');
  const form = fs.readFileSync(path.join(root, 'src/clients/ClientHealthProfileSection.jsx'), 'utf8');
  assert.ok(source.includes('Situation globale et fiabilité du client'));
  for (const label of ['Nom et prénom','Fonction','Implication dans la gestion','Organisation administrative','Relation avec le cabinet','Paiement des honoraires du cabinet','Notes du cabinet','Appréciation humaine du CDM']) assert.ok(form.includes(label), `champ absent : ${label}`);
  for (const obsolete of ['Envers son entreprise','Facilité de la relation','Nombre moyen de relances de paiement','Encours restant dû']) assert.ok(!form.includes(obsolete), `ancienne rubrique encore présente : ${obsolete}`);
});
test('Pilotage & Performance affiche une synthèse et une note par client sans onglets relation/paiement', () => {
  const source = fs.readFileSync(path.join(root, 'src/strategic/PilotagePerformancePage.jsx'), 'utf8');
  assert.ok(source.includes("['clients_synthesis','Synthèse clients']"));
  assert.ok(source.includes('Indice / 5'));
  assert.ok(source.includes('Barème : 85 % de critères factuels et 15 % d’appréciation du CDM'));
  assert.ok(!source.includes("['client_state','Facilité de la relation']"));
  assert.ok(!source.includes("['payments','Paiement']"));
});
