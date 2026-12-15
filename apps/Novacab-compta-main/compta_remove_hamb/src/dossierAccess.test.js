import test from 'node:test';
import assert from 'node:assert/strict';
import { filterDossiersForMember, canSwitchDossierMode, isMarked } from './dossierAccess.js';
const member = (extra={}) => ({id:'7',nom:'Camille Martin',role:'directeur_mission',statut:'actif',portefeuille_id:'p1',...extra});
const rows = [
 {id:'1',portefeuille_id:'p1',collaborateur_id:'7'}, {id:'2',portefeuille_id:'p1',expert_id:'7'},
 {id:'3',portefeuille_id:'p1',chefMission_id:'7'}, {id:'4',portefeuille_id:'p1',collab:'Camille Martin'},
 {id:'5',portefeuille_id:'p1',directeurMission_id:'7',directeurMission:'Camille Martin'},
 {id:'6',portefeuille_id:'p1'}, {id:'7',portefeuille_id:'p2',collaborateur_id:'7'},
 {id:'8',portefeuille_id:'p1',collaborateur_id:'7',corbeille_dossier:{date:'2026-01-01'}}
];
test('directeur seul : portefeuille en direction, affectations en mes dossiers',()=>{
 assert.deepEqual(filterDossiersForMember(rows,member(),'direction').map(x=>x.id),['1','2','3','4','5','6']);
 assert.deepEqual(filterDossiersForMember(rows,member(),'mes_dossiers').map(x=>x.id),['1','2','3','4']);
});
test('directeur + chef de mission : mes dossiers inclut les affectations de toutes ses fonctions',()=>{
 const m=member({roles:['Chef de mission']});
 assert.equal(filterDossiersForMember(rows,m,'direction').length,6);
 assert.deepEqual(filterDossiersForMember(rows,m,'mes_dossiers').map(x=>x.id),['1','2','3','4']);
});
test('expert bénéficie des deux modes',()=>{const m=member({role:'expert'});assert.equal(filterDossiersForMember(rows,m,'direction').length,6);assert.equal(filterDossiersForMember(rows,m,'mes_dossiers').length,4)});
test('chef de mission et collaborateur conservent leur filtre individuel',()=>{for(const role of ['chef_mission','collaborateur'])assert.deepEqual(filterDossiersForMember(rows,member({role}),'direction').map(x=>x.id),['1','2','3','4'])});
test('admin et super admin voient le portefeuille complet sans switch',()=>{for(const role of ['admin','super_admin']){for(const mode of ['direction','mes_dossiers'])assert.equal(filterDossiersForMember(rows,member({role}),mode).length,6);assert.equal(canSwitchDossierMode(member({role,roles:['expert']})),false)}});
test('membre inactif, corbeille et autre portefeuille sont exclus',()=>{assert.deepEqual(filterDossiersForMember(rows,member({statut:'inactif'}),'direction'),[]);assert.equal(filterDossiersForMember(rows,member(),'direction').some(x=>['7','8'].includes(x.id)),false)});
test('affectations par ID et par nom sont reconnues, directeurMission est ignoré',()=>{assert.deepEqual(filterDossiersForMember(rows,member(),'mes_dossiers').map(x=>x.id),['1','2','3','4']);assert.equal(filterDossiersForMember(rows,member({portefeuille_id:null}),'direction').length,0)});
test('seuls expert et directeur peuvent basculer',()=>{assert.equal(canSwitchDossierMode(member()),true);assert.equal(canSwitchDossierMode(member({role:'collaborateur',roles:[]})),false)});
test('les affectations historiques par nom ignorent les accents et espaces superflus',()=>{const row={id:'accent',portefeuille_id:'p1',collab:'  CAMÍLLE   MARTIN  '};assert.deepEqual(filterDossiersForMember([row],member({role:'collaborateur'}),'direction').map(x=>x.id),['accent'])});
test('marqueurs de corbeille',()=>{assert.equal(isMarked(false),false);assert.equal(isMarked('non'),false);assert.equal(isMarked({par:'7'}),true)});
