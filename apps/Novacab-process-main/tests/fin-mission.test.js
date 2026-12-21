import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const page=readFileSync(new URL('../src/closure/FinMissionPage.jsx',import.meta.url),'utf8');
const main=readFileSync(new URL('../src/main.jsx',import.meta.url),'utf8');
const sql=readFileSync(new URL('../supabase/migrations/20261129_pilotage_fin_mission.sql',import.meta.url),'utf8');
const editSql=readFileSync(new URL('../supabase/migrations/20261130_pilotage_fin_mission_edit_delete.sql',import.meta.url),'utf8');
test('le module formalise les motifs, dates et diligences de clôture',()=>{for(const term of ['client_request','cabinet_decision','effective_date','work_status','fees_status','documents_status'])assert.ok(page.includes(term),term);});
test('le volet conformité ne recueille aucune information de déclaration de soupçon',()=>{assert.match(page,/sans consigner d’information confidentielle/);assert.match(page,/Aucun champ ne doit recueillir le contenu d’une éventuelle déclaration de soupçon/);assert.doesNotMatch(page,/contenu_declaration|soupcon_detaille/i);});
test('les dossiers et leur journal sont isolés par portefeuille et le journal est append-only',()=>{assert.match(sql,/enable row level security/);assert.match(sql,/pilotage_fin_mission_events/);assert.match(sql,/grant select,insert on public\.pilotage_fin_mission_events/);assert.match(sql,/aucun droit UPDATE\/DELETE/i);});
test('le module est raccordé au menu principal et à la session',()=>{assert.match(main,/FinMissionPage/);assert.match(main,/active==='closure'/);});
test('un document de clôture exportable reprend les données opérationnelles et la chronologie',()=>{for(const term of ['buildClosureHtml','Document de clôture de mission','Travaux en cours et avancement','Traçabilité de la clôture','Validation du responsable','Exporter le document de clôture'])assert.ok(page.includes(term),term);});
test('l’export de clôture exclut le contenu d’une éventuelle déclaration de soupçon',()=>{const start=page.indexOf('function buildClosureHtml');const end=page.indexOf('export default function');const html=page.slice(start,end);assert.doesNotMatch(html,/lcbft_basis|lcbft_controls|déclaration de soupçon/i);});

test('une demande existante peut être modifiée et la modification est historisée',()=>{assert.match(page,/function startEdit\(row\)/);assert.match(page,/event_type:'updated'/);assert.match(page,/Enregistrer les modifications/);});
test('la suppression est logique, confirmée et conserve le journal',()=>{assert.match(page,/window\.confirm/);assert.match(page,/deleted_at:new Date\(\)\.toISOString\(\)/);assert.match(page,/event_type:'deleted'/);assert.match(page,/\.is\('deleted_at',null\)/);assert.match(editSql,/add column if not exists deleted_at/);assert.doesNotMatch(editSql,/grant[^;]*delete/i);});

test('le PDF de clôture utilise une mise en page A4 structurée sur deux pages',()=>{for(const term of ['@page{size:A4','class=\"page\"','client-card','operations','history','sign-grid','Page 1/2','Page 2/2'])assert.ok(page.includes(term),term);});
test('la mise en page imprimée conserve une bonne lisibilité et exclut les champs conformité',()=>{const start=page.indexOf('function buildClosureHtml');const end=page.indexOf('export default function');const html=page.slice(start,end);assert.match(html,/print-color-adjust:exact/);assert.match(html,/break-inside:avoid/);assert.doesNotMatch(html,/lcbft_basis|lcbft_controls|lcbft_communication/);});


test('la clôture synchronise le registre client via une RPC atomique et actualise les dossiers', async () => {
  const fs = await import('node:fs/promises');
  const ui = await fs.readFile(new URL('../src/closure/FinMissionPage.jsx', import.meta.url), 'utf8');
  const migration = await fs.readFile(new URL('../supabase/migrations/20261130_pilotage_fin_mission_archive_client.sql', import.meta.url), 'utf8');
  assert.match(ui, /pilotage_update_fin_mission_status/);
  assert.match(ui, /onRefreshWorkspace\(\)/);
  assert.match(migration, /archiveDossier/);
  assert.match(migration, /previousStatus/);
  assert.match(migration, /pilotage_fin_mission_events/);
});
