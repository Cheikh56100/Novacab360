import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const button = fs.readFileSync(new URL('../src/lcbft/ExpertReportButton.jsx', import.meta.url), 'utf8');
const page = fs.readFileSync(new URL('../src/lcbft/LcbftPage.jsx', import.meta.url), 'utf8');

test('la fiche de synthèse couvre les six éléments du parcours LCB-FT', () => {
  for (const section of ['Questionnaire LCB-FT','Connaissance client','Évaluation des risques','Diligences','Opérations sensibles','Visa de l’expert']) {
    assert.ok(button.includes(section), `section absente : ${section}`);
  }
});

test('l’export est accessible depuis le résumé du dossier et passe par impression PDF', () => {
  assert.match(page, /<ExpertReportButton caseRow=\{selectedCase\} client=\{currentClient\}\/>/);
  assert.match(button, /window\.print\(\)/);
  assert.match(button, /Enregistrer au format PDF|Préparer le PDF/);
});

test('le visa expert ne conserve que le nom, la qualité et la date du signataire', () => {
  assert.match(button, /<strong>Expert \/ signataire<\/strong><p>Nom et qualité :<\/p><p>Date :<\/p>/);
  assert.doesNotMatch(button, /Visa complémentaire|Signature manuscrite|<div class=\"sign-line\">Signature/);
  assert.doesNotMatch(button, /La signature atteste de la revue effectuée/);
  assert.match(button, /class=\"check-box\"/);
});

test('la rubrique des opérations atypiques ne contient pas de commentaire éditorial ou de mise en garde interne', () => {
  assert.doesNotMatch(button, /ne doit contenir aucune information relative à une éventuelle déclaration de soupçon/);
  assert.doesNotMatch(button, /Cette rubrique restitue les événements atypiques/);
  assert.match(button, /Faits et analyses documentés/);
});

test('la page de couverture ne contient pas de disclaimer juridique générique', () => {
  assert.doesNotMatch(button, /Ce document ne vaut ni validation automatique, ni avis juridique, ni preuve de signature/);
});


test('la fiche PDF adopte une mise en page A4 structurée et des tableaux plus lisibles', () => {
  assert.match(button, /@page\{size:A4;margin:/);
  assert.match(button, /thead\{display:table-header-group\}/);
  assert.match(button, /break-inside:avoid/);
  assert.match(button, /Contrôle \/ catégorie/);
  assert.match(button, /Événement.*Référence \/ montant.*Statut \/ conclusion/s);
  assert.match(button, /class=\"status\"/);
});
