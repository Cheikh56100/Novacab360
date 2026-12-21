import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(process.cwd());
const launcher = readFileSync(resolve(root, 'scripts/dev-local-unified.mjs'), 'utf8');
const html = readFileSync(resolve(root, 'apps/portal/public/ofx-bridge/index.html'), 'utf8');
const guard = readFileSync(resolve(root, 'apps/portal/public/ofx-bridge/access-guard.js'), 'utf8');

test('le lanceur génère la configuration Supabase OFX avant de démarrer les serveurs', () => {
  const writeAt = launcher.indexOf('writeFileSync(ofxConfigPath');
  const spawnAt = launcher.indexOf("spawn(npm");
  assert.ok(writeAt >= 0, 'le lanceur doit générer novacab-config.js');
  assert.ok(spawnAt > writeAt, 'la configuration doit être écrite avant le démarrage du portail');
  assert.match(launcher, /apps\/portal\/public\/ofx-bridge\/novacab-config\.js/);
});

test('le fichier de configuration généré se termine par un vrai saut de ligne JavaScript', () => {
  assert.ok(launcher.includes('};\\n`, \'utf8\')'), 'le générateur doit écrire un saut de ligne réel');
  assert.ok(!launcher.includes('};\\\\n`, \'utf8\')'), 'ne pas écrire les caractères littéraux antislash-n');
});

test('la page OFX charge la configuration avant le contrôle d’accès', () => {
  const configAt = html.indexOf('novacab-config.js');
  const guardAt = html.indexOf('access-guard.js');
  assert.ok(configAt >= 0 && guardAt > configAt);
  assert.match(guard, /window\.NOVACAB_SUPABASE_CONFIG/);
});
