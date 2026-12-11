import test from 'node:test';
import assert from 'node:assert/strict';
import { formatClientDeletionError } from '../src/clientDeletionErrors.js';

test('la liste JSONB des dépendances de suppression est présentée en français', () => {
  const error = 'Suppression bloquée : des données sont encore rattachées au dossier. Dépendances : [{"count":5,"table":"public.acces_organismes_sociaux"},{"count":1,"table":"public.pilotage_client_profiles"}]';
  const formatted = formatClientDeletionError(error);
  assert.match(formatted, /5 enregistrements — Accès aux organismes sociaux/);
  assert.match(formatted, /1 enregistrement — Fiches clients/);
  assert.match(formatted, /Traitez ces éléments dans leurs modules respectifs/);
  assert.doesNotMatch(formatted, /\{\"count\"/);
});

test('le message de blocage reste lisible si la liste JSON est échappée', () => {
  const error = String.raw`Dépendances : [{\"count\":2,\"table\":\"public.pilotage_quotes\"}]`;
  const formatted = formatClientDeletionError(error);
  assert.match(formatted, /2 enregistrements — Devis/);
});

test('les erreurs sans dépendances conservent leur message d’origine', () => {
  const error = 'Vous ne pouvez pas valider votre propre demande.';
  assert.equal(formatClientDeletionError(error), error);
});

test('la fiche client utilise le formateur et conserve les retours à la ligne du message', async () => {
  const fs = await import('node:fs');
  const main = fs.readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../src/clients/client-profile.css', import.meta.url), 'utf8');
  assert.match(main, /formatClientDeletionError\(error\.message/);
  assert.match(css, /\.client-flash span\{[^}]*white-space:pre-line/);
});
