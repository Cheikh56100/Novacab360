import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = (file) => fs.readFileSync(new URL(file, import.meta.url), 'utf8');

test('extension limitée à MyUnisoft et aux permissions nécessaires après action utilisateur', () => {
  const manifest = JSON.parse(read('../manifest.json'));
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(new Set(manifest.permissions), new Set(['activeTab', 'scripting', 'storage']));
  assert.equal(manifest.host_permissions, undefined);
});

test('le lecteur ne clique pas, ne saisit pas et ne valide aucune écriture', () => {
  const source = read('../src/content-reader.js');
  assert.match(source, /NOVACAB_READ_VISIBLE_PAGE/);
  assert.doesNotMatch(source, /\.click\s*\(|\.submit\s*\(|\.value\s*=|dispatchEvent\s*\(/);
});

test('le popup exclut les pages inconnues et les catégories hors périmètre', () => {
  const popup = read('../src/popup.js');
  assert.match(popup, /isSupportedAnalysisPage\(lastReport\.pageType\)/);
  assert.match(popup, /lettrage, autres flux, réponses/i);
  assert.match(popup, /lastReport\.pageType === 'portfolio'\) lastReport\.entries = \[\]/);
});

test('l’extension ne contient aucun appel réseau ni accès aux identifiants', () => {
  const source = read('../src/content-reader.js') + read('../src/popup.js') + read('../src/analyzer.js');
  assert.doesNotMatch(source, /fetch\s*\(|XMLHttpRequest|Authorization|Bearer\s|password|third.party.secret/i);
});

test('le popup live ne transforme pas une proposition en règle apprise', () => {
  const popup = read('../src/popup.js');
  assert.match(popup, /accountingProfiles/);
  assert.doesNotMatch(popup, /saveRule|accountRuleEvents|Mémoriser après contrôle/);
});


test('inspection formulaire ne modifie aucun champ et ne clique aucun bouton', () => {
  const source = read('../src/content-reader.js');
  assert.match(source, /NOVACAB_INSPECT_ACCOUNT_FORM/);
  assert.match(source, /function inspectAccountForm/);
  assert.match(source, /aucun champ modifié/i);
  assert.doesNotMatch(source, /\.click\s*\(|\.value\s*=|dispatchEvent\s*\(/);
});

test('la supervision simulation est locale et ne contient aucune action d’écriture', () => {
  const html = read('../simulation.html');
  const script = read('../src/simulation.js');
  assert.match(html, /Données fictives/);
  assert.match(script, /buildBankFlows/);
  assert.match(script, /analyzeFlow/);
  assert.match(script, /fixtures/);
  assert.doesNotMatch(script, /fetch\s*\(|\.click\s*\(|\.submit\s*\(|chrome\.tabs/);
});

test('le lecteur distingue les commentaires qualifiés et les métadonnées visibles', () => {
  const source = read('../src/content-reader.js');
  assert.match(source, /importComment/);
  assert.match(source, /humanComment/);
  assert.match(source, /unclassifiedComment/);
  assert.match(source, /sourceFlowId/);
  assert.match(source, /attachments/);
});
