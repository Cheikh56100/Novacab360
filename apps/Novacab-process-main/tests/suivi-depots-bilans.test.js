import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const seed=JSON.parse(fs.readFileSync('reprise-excel/suivi-depots-bilans-initial-archive.json','utf8'));
const source=f=>fs.readFileSync(f,'utf8');

test('reprise du classeur : toutes les lignes client de Liste des bilans sont conservées séparément',()=>{
  assert.equal(seed.sheet,'Liste des bilans');
  assert.equal(seed.count,405);
  assert.equal(seed.records.length,405);
  assert.equal(new Set(seed.records.map(r=>r.source_key)).size,405);
  assert.ok(seed.records.some(r=>r.clients==='2PYJ'));
});

test('reprise : erreurs Excel signalées et valeurs d’erreur non injectées comme données',()=>{
  assert.equal(seed.source_error_count,177);
  assert.ok(seed.source_errors.length>0);
  assert.ok(seed.records.some(r=>(r.source_errors||[]).some(e=>['#REF!','#N/A'].includes(e.value))));
  assert.ok(seed.records.every(r=>Object.values(r).every(v=>typeof v!=='string'||!/^#(REF!|N\/A)$/.test(v))));
});

test('suivi des bilans : saisie collaborative par tous les membres actifs et absence d’import Excel',()=>{
  const page=source('src/bilans/SuiviBilansPage.jsx');
  assert.match(page,/const isAdmin=member=>Boolean\(member\)/);
  assert.match(page,/Accès collaboratif/);
  assert.doesNotMatch(page,/Rapprocher le tableau Excel/);
  assert.doesNotMatch(page,/Analyser un fichier Excel \/ CSV/);
  assert.match(page,/Enregistrer la fiche/);
  assert.doesNotMatch(page,/parseBilanWorkbook|parseBilanCsv|confirmImport|setPreview/);
});

test('migration : lecture portefeuille et écriture strictement admin via RLS',()=>{
  const sql=source('supabase/migrations/20261117_pilotage_suivi_depots_bilans.sql');
  assert.match(sql,/enable row level security/i);
  assert.match(sql,/for select to authenticated/i);
  assert.match(sql,/for insert to authenticated/i);
  assert.match(sql,/for update to authenticated/i);
  assert.match(sql,/for delete to authenticated/i);
  assert.match(sql,/in \('admin','super_admin'\)/i);
});

test('navigation : Suivi des bilans est actif et LCB-FT / Maintien restent masqués globalement',()=>{
  const main=source('src/main.jsx');
  assert.match(main,/Suivi des dépôts de bilans/);
  assert.match(main,/active==='bilan'&&<SuiviBilansPage/);
  assert.match(main,/new Set\(\['billing', 'collections', 'lcbft', 'maintien'\]\)/);
});

test('refonte : quatre vues, responsables distincts, honoraires compacts et charge par collaborateur',()=>{
  const page=source('src/bilans/SuiviBilansPage.jsx');
  for(const label of ['Vue générale','Tous les dossiers','Retards historiques','Charge collaborateurs','Expert','Chef de mission','Collaborateur unique','Honoraires bilan','Paie HT / TTC','Dossiers avec au moins un NON','Bilans à sortir']) assert.ok(page.includes(label),label);
  assert.match(page,/dossiersPending/);
  assert.match(page,/bilansPending/);
  assert.match(page,/unknownExercises/);
  assert.match(page,/À renseigner/);
});

test('exercices : historique sans limite et statut inconnu non assimilé à NON',()=>{
  const page=source('src/bilans/SuiviBilansPage.jsx');
  const api=source('src/bilans/bilansApi.js');
  assert.match(page,/Ajouter un ancien exercice/);
  assert.match(page,/e\.bilan_sorti===false/);
  assert.match(page,/ex\?\.bilan_sorti===false\?'NON':'À renseigner'/);
  assert.match(api,/pilotage_depots_bilans_exercices/);
  assert.match(api,/onConflict:'dossier_id,exercise_year'/);
});

test('migration V2 : portefeuille texte, auth UUID sans cast et RLS sur dossiers et exercices',()=>{
  const sql=source('supabase/migrations/20261117200800_pilotage_suivi_depots_bilans_refonte.sql');
  assert.match(sql,/alter column portefeuille_id type text using portefeuille_id::text/i);
  assert.match(sql,/t\.auth_user_id=auth\.uid\(\)/i);
  assert.match(sql,/t\.portefeuille_id=pilotage_depots_bilans\.portefeuille_id/i);
  assert.match(sql,/create table if not exists public\.pilotage_depots_bilans_exercices/i);
  assert.match(sql,/unique \(dossier_id, exercise_year\)/i);
  assert.match(sql,/alter table public\.pilotage_depots_bilans_exercices enable row level security/i);
  assert.match(sql,/assignment_review_required/i);
});

test('API : les réimports ignorent les lignes déjà présentes et laissent les doubles affectations à arbitrer',()=>{
  const api=source('src/bilans/bilansApi.js');
  assert.match(api,/not\('client_id','is',null\)/);
  assert.match(api,/ambiguous:true/);
  assert.match(api,/collaborator_candidates/);
  assert.match(api,/dossier_number:clean\(record\.ndossier\|\|record\.n_dossier\)/);
  assert.match(api,/record\.bilan_plus_ag_ht/);
  assert.match(api,/bilan_ht_annuel/);
  assert.match(api,/paie_ttc_annuel/);
});

test('rattachement Novacab : le suivi part des clients existants et ne crée aucune société depuis Excel',()=>{
  const sql=source('supabase/migrations/20261117223000_suivi_bilans_rattachement_novacab.sql');
  const page=source('src/bilans/SuiviBilansPage.jsx');
  assert.match(sql,/insert into public\.pilotage_depots_bilans[\s\S]*from public\.clients c/i);
  assert.match(sql,/on conflict \(portefeuille_id, client_id\)[\s\S]*do nothing/i);
  assert.match(sql,/drop policy if exists pilotage_depots_bilans_select/i);
  assert.match(sql,/join public\.clients c/i);
  assert.match(page,/client_id/);
  assert.match(page,/client_id/);
  assert.doesNotMatch(page,/confirmImport|setPreview|parseBilanWorkbook|parseBilanCsv/);
});




test('honoraires annuels : les montants proviennent du budget Novacab lié au client',()=>{
  const page=source('src/bilans/SuiviBilansPage.jsx');
  assert.match(page,/from\('process_client_budgets'\)/);
  assert.match(page,/budgetByClient/);
  assert.match(page,/budget\.bilan_ag_ht/);
  assert.match(page,/budget\.annual_payroll_ht/);
  assert.match(page,/annual_total_ttc/);
  assert.match(page,/aucune TVA n’est estimée/);
});

test('exercice en cours disponible pour saisir son prévisionnel',()=>{
  const page=source('src/bilans/SuiviBilansPage.jsx');
  assert.match(page,/const years=useMemo\(\(\)=>\[currentYear-2,currentYear-1,currentYear\]/);
  assert.match(page,/setSelectedYear\]=useState\(currentYear\)/);
  assert.match(page,/L’exercice en cours est disponible dès maintenant pour permettre son planning prévisionnel/);
});

test('planning prévisionnel : date par exercice, tableau dédié et persistance Supabase',()=>{
  const page=source('src/bilans/SuiviBilansPage.jsx');
  const api=source('src/bilans/bilansApi.js');
  const migration=source('supabase/migrations/20261121_pilotage_bilan_previsionnel.sql');
  assert.match(page,/Planning prévisionnel des bilans/);
  assert.match(page,/planned_exit_date/);
  assert.match(page,/Date prévisionnelle de sortie/);
  assert.match(api,/planned_exit_date/);
  assert.match(api,/if\(value!==undefined\)row\[key\]/);
  assert.match(migration,/add column if not exists planned_exit_date date/);
});

test('périmètre annuel : la date de sortie Novacab conserve les exercices antérieurs et exclut l’année de sortie',()=>{
  const page=source('src/bilans/SuiviBilansPage.jsx');
  const scope=source('src/bilans/exerciseScope.js');
  assert.match(page,/client_exit_date:client\?\.dateSortie/);
  assert.match(page,/isDossierInExerciseScope/);
  assert.match(page,/Hors périmètre/);
  assert.match(page,/sans date de sortie dans Novacab/);
  assert.match(scope,/Number\(exerciseYear\) < exitYear/);
});


test('migration accès collaboratif : tous les membres actifs peuvent écrire dans leur portefeuille',()=>{
  const sql=source('supabase/migrations/20261126160000_pilotage_bilans_acces_collaboratif.sql');
  assert.match(sql,/pilotage_depots_bilans_insert_member/);
  assert.match(sql,/pilotage_depots_bilans_update_member/);
  assert.match(sql,/pilotage_depots_bilans_exercices_insert_member/);
  assert.match(sql,/lower\(coalesce\(t\.statut,'actif'\)\)='actif'/);
  assert.doesNotMatch(sql,/in \('admin','super_admin'\)/i);
  assert.match(sql,/c\.portefeuille_id::text=pilotage_depots_bilans\.portefeuille_id/);
});
