import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const page=fs.readFileSync('src/administration/AdministrationHubPage.jsx','utf8');
const main=fs.readFileSync('src/main.jsx','utf8');
const migration=fs.readFileSync('supabase/migrations/20261123_pilotage_opening_team_ambiguous_id_fix.sql','utf8');
test('mode application explicit pour les outils administratifs',()=>{assert.match(main, /appMode="process"/);});
test('droits EBICS, FE, lettres de mission et lettres exceptionnelles séparés par application',()=>{
 assert.match(page,/const canManage = \['compta', 'process'\]\.includes\(appMode\)/);
 assert.match(page,/const canManageFe = \[\'compta\', \'process\'\]\.includes\(appMode\)/);
 assert.match(page,/const canManageLetters = \['compta', 'process'\]\.includes\(appMode\)/);
 assert.match(page,/Gestion disponible dans les deux applications/);
});
test('aucun import Excel dans les outils administratifs et exports conservés',()=>{
 assert.doesNotMatch(page,/Reprendre un tableau Excel|setImporting\(true\)|parseWorkbookTable/);
 assert.match(page,/Exporter Excel/);
});
test('fonction SQL : identifiant de prospect qualifié',()=>{assert.match(migration,/where lp\.id = p_prospect_id/);});
