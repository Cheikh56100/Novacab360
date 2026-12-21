import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('Compta et Process : plus de barre « Rechercher… » entre Direction/Mes dossiers et Infos cabinet', () => {
  for (const p of ['../../Novacab-compta-main/src/main.jsx', '../../Novacab-process-main/src/main.jsx']) {
    const s = read(p);
    assert.doesNotMatch(s, /<label className="suite-search">/, p);
    assert.doesNotMatch(s, /aria-label="Recherche globale"/, p);
    assert.match(s, /Direction · cabinet/, p);
  }
});
