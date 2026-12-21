import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const source = fs.readFileSync(path.join(root, 'src/main.jsx'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

test('vue d’ensemble : les indicateurs ouvrent le répertoire avec le filtre correspondant', () => {
  assert.match(source, /onOpenClients\(request\)/);
  assert.match(source, /type:'active',label:'Dossiers actifs'/);
  assert.match(source, /type:'other',label:'Hors portefeuille actif'/);
  assert.match(source, /type:'archived',label:'Dossiers archivés'/);
  assert.match(source, /type:'ids',label:'Forme juridique non renseignée',ids:missingLegalForm\.map/);
  assert.match(source, /type:'ids',label:'Date de clôture absente',ids:missingClosing\.map/);
  assert.match(source, /type:'ids',label:'Affectations incomplètes',ids:assignmentIssueClients\.map/);
  assert.match(source, /filterClientDirectory\(clients, directoryView, customIds\)/);
  assert.match(source, /Filtre ciblé : \{customLabel\}/);
});

test('version du projet mise à jour', () => assert.equal(pkg.version, '0.6.340'));
