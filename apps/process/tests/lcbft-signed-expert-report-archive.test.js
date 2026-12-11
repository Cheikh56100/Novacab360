import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const archive = fs.readFileSync(new URL('../src/lcbft/SignedExpertReportArchive.jsx', import.meta.url), 'utf8');
const page = fs.readFileSync(new URL('../src/lcbft/LcbftPage.jsx', import.meta.url), 'utf8');

test('l’archive du visa expert est intégrée au résumé de chaque dossier LCB-FT', () => {
  assert.match(page, /<SignedExpertReportArchive caseRow=\{selectedCase\} client=\{currentClient\}\/>/);
});

test('seuls les PDF sont acceptés avec une limite de 15 Mo', () => {
  assert.match(archive, /application\/pdf/);
  assert.match(archive, /15 \* 1024 \* 1024/);
  assert.match(archive, /Seuls les fichiers PDF signés sont acceptés/);
});

test('le nom de l’expert et la date de signature sont obligatoires et conservés dans les métadonnées', () => {
  assert.match(archive, /!expertName\.trim\(\) \|\| !signedAt/);
  assert.match(archive, /Expert signataire :/);
  assert.match(archive, /Date de signature :/);
});

test('le document est stocké dans le bucket privé existant et une URL temporaire sert à le consulter', () => {
  assert.match(archive, /pilotage-client-documents/);
  assert.match(archive, /createSignedUrl\(doc\.storage_path, 300\)/);
  assert.match(archive, /Dossier LCB-FT : \$\{caseRow\.id\}/);
});

test('un échec de création de métadonnées déclenche le nettoyage du fichier importé', () => {
  assert.match(archive, /if \(storagePath\) await supabase\.storage\.from\('pilotage-client-documents'\)\.remove\(\[storagePath\]\)/);
});

test('la liste des PDF signés est filtrée sur le dossier LCB-FT courant', () => {
  assert.match(archive, /ilike\('comment', `%Dossier LCB-FT : \$\{caseRow\.id\}%`\)/);
});
