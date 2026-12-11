import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mapSharedTaskToCompta, toSharedTaskPayload } from '../src/sharedTasksMapping.js';

const main = fs.readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
const planning = fs.readFileSync(new URL('../src/PlanningPage.jsx', import.meta.url), 'utf8');
const repo = fs.readFileSync(new URL('../../../packages/tasks/src/repository.js', import.meta.url), 'utf8');
const appRepo = fs.readFileSync(new URL('../src/sharedTasksRepository.js', import.meta.url), 'utf8');

test('le planning est accessible depuis le menu et l’icône calendrier du bandeau', () => {
  assert.match(main, /active==='calendar'.*PlanningPage/s);
  assert.match(main, /onClick=\{\(\)=>go\('calendar'\)\}[^>]*><CalendarDays/);
  assert.match(main, /Planning &amp; Échéances/);
});

test('le planning Process lit les tâches du portefeuille Novacab et l’annuaire de son cabinet', () => {
  assert.match(planning, /fetchSharedTasks\(member\.portefeuilleId\)/);
  assert.match(planning, /from\('team'\).*portefeuille_id/s);
  assert.match(repo, /from\('novacab_mission_tasks'\)/);
  assert.match(appRepo, /source: 'process'/);
});

test('les tâches Compta partagées sont correctement converties dans le modèle de planning', () => {
  const row = mapSharedTaskToCompta({id:'t1',portefeuille_id:'p1',title:'TVA',status:'in_progress',priority:'high',due_date:'2026-12-15',responsible_id:'u1'});
  assert.equal(row.nom, 'TVA');
  assert.equal(row.statut, 'en_cours');
  assert.equal(row.priorite, 'haute');
  assert.equal(row.date_echeance, '2026-12-15');
  const payload = toSharedTaskPayload({...row, statut:'termine'}, 'p1', 'u1');
  assert.equal(payload.status, 'completed');
  assert.equal(payload.portefeuille_id, 'p1');
});


test('le planning Process présente un état vide structuré et le pied de page porte la bonne version', () => {
  assert.match(planning, /planning-empty-state/);
  assert.match(planning, /Aucune tâche enregistrée/);
  assert.match(planning, /partagée avec Novacab Compta/);
  assert.match(main, /Version 0\.6\.341/);
});
