import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const envFile = path.join(root, 'apps/portal/.env.local');
const sharedEnv = {};
if (existsSync(envFile)) {
  for (const rawLine of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    sharedEnv[match[1]] = value;
  }
}
// Configuration partagée avec le portail pour le contrôle d'accès OFX Bridge.
const DEFAULT_SUPABASE_URL = "https://ybewryneaksqhtlagvxk.supabase.co";
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_eir6A1mI_Cdqv-spqCSmRQ_-mGf_KLa";
const configuredUrl = String(sharedEnv.VITE_SUPABASE_URL || '').trim();
const configuredKey = String(sharedEnv.VITE_SUPABASE_PUBLISHABLE_KEY || sharedEnv.VITE_SUPABASE_ANON_KEY || '').trim();
const supabaseUrl = (!configuredUrl || /your[_-]?project\.supabase\.co|VOTRE[_-]?PROJET/i.test(configuredUrl) ? DEFAULT_SUPABASE_URL : configuredUrl).replace(/\/$/, '');
const supabaseAnonKey = (!configuredKey || /^(YOUR[_-]?(ANON|PUBLISHABLE)[_-]?KEY|VOTRE_CLE)$/i.test(configuredKey) ? DEFAULT_SUPABASE_PUBLISHABLE_KEY : configuredKey);
const ofxConfigPath = path.join(root, 'apps/portal/public/ofx-bridge/novacab-config.js');
writeFileSync(ofxConfigPath, `window.NOVACAB_SUPABASE_CONFIG = ${JSON.stringify({ url: supabaseUrl, anonKey: supabaseAnonKey })};\n`, 'utf8');

const apps = [
  ['apps/Novacab-compta-main', '/compta/'],
  ['apps/Novacab-process-main', '/process/'],
  ['apps/Novacab-suivi-avis-main', '/suivi-avis/'],
  ['apps/novacab-temps', '/temps/'],
  ['apps/novacab-facturation', '/facturation/'],
  ['apps/portal', '/'],
];

const children = [];
let stopping = false;
function stopAll() {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM');
  }
}
process.on('SIGINT', () => { stopAll(); process.exit(130); });
process.on('SIGTERM', () => { stopAll(); process.exit(143); });
process.on('exit', stopAll);

for (const [app, base] of apps) {
  const child = spawn(npm, ['--prefix', app, 'run', 'dev'], {
    cwd: root,
    env: { ...process.env, ...sharedEnv, VITE_BASE_PATH: base },
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  children.push(child);
  child.on('error', (error) => {
    if (!stopping) {
      console.error(`\\n[local] Impossible de démarrer ${app} :`, error.message);
      stopAll();
      process.exitCode = 1;
    }
  });
  child.on('exit', (code) => {
    if (!stopping && code && code !== 0) {
      console.error(`\n[local] ${app} s'est arrêté (code ${code}). Arrêt des autres serveurs.`);
      stopAll();
      process.exitCode = code;
    }
  });
}
console.log('\nNOVACAB 360 — environnement local unifié');
console.log('Portail :       http://localhost:5175/');
console.log('Ports fixes : Compta 5173 · Process 5174 · Avis 5177 · Temps 5179 · Facturation 5180.');
console.log('Compta :        http://localhost:5175/compta/');
console.log('Process :       http://localhost:5175/process/');
console.log('OFX Bridge :    http://localhost:5175/ofx-bridge/');
console.log('Suivi Avis :    http://localhost:5175/suivi-avis/');
console.log('NOVACAB Temps : http://localhost:5175/temps/');
console.log('Facturation :   http://localhost:5175/facturation/');
console.log(sharedEnv.VITE_SUPABASE_URL ? 'Configuration Supabase partagée chargée depuis apps/portal/.env.local.' : 'ATTENTION : apps/portal/.env.local absent ou VITE_SUPABASE_URL manquant.');
console.log('\nLaisser cette fenêtre ouverte pendant les tests. Ctrl+C arrête tous les serveurs.');
