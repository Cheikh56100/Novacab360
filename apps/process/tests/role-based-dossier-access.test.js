import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { filterDossiersForMember, canSwitchDossierMode } from '../src/dossierAccess.js';
import { normalizeNovacabClientRow } from '../src/novacabMapping.js';
const base=[
 normalizeNovacabClientRow({id:'c1',portefeuille_id:'p1',nom:'Alpha',collaborateur_id:'tm-1',collab:'Alice'}),
 normalizeNovacabClientRow({id:'c2',portefeuille_id:'p1',nom:'Beta',expert_id:'tm-2',expert:'Bob'}),
 normalizeNovacabClientRow({id:'c3',portefeuille_id:'p1',nom:'Gamma',chefMission_id:'tm-1',chefMission:'Alice'}),
 normalizeNovacabClientRow({id:'c4',portefeuille_id:'p1',nom:'Delta',collaborateurAssistant_id:'tm-3',collaborateurAssistant:'Chloé'}),
 normalizeNovacabClientRow({id:'c5',portefeuille_id:'p1',nom:'Epsilon'}),
 normalizeNovacabClientRow({id:'c6',portefeuille_id:'p2',nom:'Hors portefeuille',collaborateur_id:'tm-1'}),
 normalizeNovacabClientRow({id:'c7',portefeuille_id:'p1',nom:'Corbeille',collaborateur_id:'tm-1',corbeille_dossier:{date:'2026-01-01'}}),
];
const director={id:'tm-1',nom:'Alice',role:'directeur_mission',statut:'actif',portefeuille_id:'p1'};
test('directeur seul : direction cabinet puis affectations personnelles',()=>{assert.equal(filterDossiersForMember(base,director,'direction').length,5);assert.deepEqual(filterDossiersForMember(base,director,'mes_dossiers').map(x=>x.id),['c1','c3'])});
test('directeur + chef de mission : les deux rôles sont utilisés en mode personnel',()=>{const m={...director,roles:['Chef de mission']};assert.equal(filterDossiersForMember(base,m,'direction').length,5);assert.deepEqual(filterDossiersForMember(base,m,'mes_dossiers').map(x=>x.id),['c1','c3'])});
test('expert : direction et mes dossiers',()=>{const m={...director,role:'expert'};assert.equal(filterDossiersForMember(base,m,'direction').length,5);assert.deepEqual(filterDossiersForMember(base,m,'mes_dossiers').map(x=>x.id),['c1','c3'])});
test('chef de mission et collaborateur : filtre individuel inchangé',()=>{for(const role of ['chef_mission','collaborateur'])assert.deepEqual(filterDossiersForMember(base,{...director,role},'direction').map(x=>x.id),['c1','c3'])});
test('admin et super admin : portefeuille complet sans switch',()=>{for(const role of ['admin','super_admin']){const m={...director,role};assert.equal(canSwitchDossierMode(m),false);assert.equal(canSwitchDossierMode({...m,roles:['expert']}),false);for(const mode of ['direction','mes_dossiers'])assert.equal(filterDossiersForMember(base,m,mode).length,5)}});
test('inactif, corbeille, hors portefeuille et affectation historique directeur sont exclus',()=>{assert.deepEqual(filterDossiersForMember(base,{...director,statut:'inactif'},'direction'),[]);assert.equal(filterDossiersForMember(base,director,'direction').some(x=>['c6','c7'].includes(x.id)),false);const old=normalizeNovacabClientRow({id:'old',portefeuille_id:'p1',directeurMission_id:'tm-1',directeurMission:'Alice'});assert.deepEqual(filterDossiersForMember([old],director,'mes_dossiers'),[])});
test('les affectations par nom normalisé sont reconnues',()=>{const old=normalizeNovacabClientRow({id:'old',portefeuille_id:'p1',collab:'ALICE MARTIN'});assert.deepEqual(filterDossiersForMember([old],{...director,nom:'Alice Martin'},'mes_dossiers').map(x=>x.id),['old'])});
test('les affectations historiques par nom ignorent accents et espaces',()=>{const row=normalizeNovacabClientRow({id:'accent',portefeuille_id:'p1',collab:'  ALÍCE  '});assert.deepEqual(filterDossiersForMember([row],director,'mes_dossiers').map(x=>x.id),['accent'])});
test('les garde-fous RLS historiques restent documentés et inchangés',()=>{const sql=fs.readFileSync('supabase/migrations/20261116_role_based_dossier_access.sql','utf8');assert.match(sql,/pilotage_clients_scope_guard[\s\S]*as restrictive for select/i);assert.match(sql,/pilotage_can_access_client_data/)});
