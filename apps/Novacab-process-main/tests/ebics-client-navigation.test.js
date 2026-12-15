import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const page = readFileSync(resolve(root, 'src/procedures/ProceduresPage.jsx'), 'utf8');
test('EBICS : les clients de la couverture et du registre ouvrent leur fiche client', () => {
  assert.ok((page.match(/className="proc-client-link"/g)||[]).length >= 3);
  assert.match(page, /client_id=\$\{encodeURIComponent\(client\.id\)\}#clients/);
  assert.match(page, /client_id=\$\{encodeURIComponent\(bank\.client_id\)\}#clients/);
});
