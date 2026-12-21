import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'dist');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function build(app, basePath) {
  const env = { ...process.env, VITE_BASE_PATH: basePath };
  const result = spawnSync(npm, ['--prefix', `apps/${app}`, 'run', 'build'], {
    cwd: root,
    env,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}

rmSync(output, { recursive: true, force: true });

// Les trois builds partagent les mêmes variables publiques Supabase et la même origine.
build('portal', '/');
build('Novacab-process-main', '/process/');
build('Novacab-compta-main', '/compta/');
build('Novacab-suivi-avis-main', '/suivi-avis/');
build('novacab-temps', '/temps/');
build('novacab-facturation', '/facturation/');

cpSync(path.join(root, 'apps/portal/dist'), output, { recursive: true });
mkdirSync(path.join(output, 'process'), { recursive: true });
mkdirSync(path.join(output, 'compta'), { recursive: true });
mkdirSync(path.join(output, 'suivi-avis'), { recursive: true });
mkdirSync(path.join(output, 'temps'), { recursive: true });
mkdirSync(path.join(output, 'facturation'), { recursive: true });
cpSync(path.join(root, 'apps/Novacab-process-main/dist'), path.join(output, 'process'), { recursive: true });
cpSync(path.join(root, 'apps/Novacab-compta-main/dist'), path.join(output, 'compta'), { recursive: true });
cpSync(path.join(root, 'apps/Novacab-suivi-avis-main/dist'), path.join(output, 'suivi-avis'), { recursive: true });
cpSync(path.join(root, 'apps/novacab-temps/dist'), path.join(output, 'temps'), { recursive: true });
cpSync(path.join(root, 'apps/novacab-facturation/dist'), path.join(output, 'facturation'), { recursive: true });

// SPA rewrites only. Avoid forced 301 redirects: Netlify's trailing-slash
// normalization can otherwise conflict with the unified sub-app paths.
writeFileSync(path.join(output, '_redirects'), [
  '/process/* /process/index.html 200',
  '/compta/*  /compta/index.html 200',
  '/suivi-avis/* /suivi-avis/index.html 200',
  '/temps/* /temps/index.html 200',
  '/facturation/* /facturation/index.html 200',
  '/* /index.html 200',
  '',
].join('\n'));

console.log('\nNOVACAB 360 unifié prêt dans dist/ : portail /, Process /process/, Compta /compta/, Suivi Avis /suivi-avis/, NOVACAB Temps /temps/, NOVACAB Facturation /facturation/.');
