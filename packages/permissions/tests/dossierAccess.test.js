import test from 'node:test';
import assert from 'node:assert/strict';
import { filterDossiersForMember, canSwitchDossierMode, hasFullDossierAccess, isMarked } from '../src/index.js';
const member = (extra={}) => ({id:'7',nom:'Camille Martin',role:'directeur_mission',statut:'actif',portefeuille_id:'p1',...extra});
const rows = [{id:'1',portefeuille_id:'p1',collaborateur_id:'7'},{id:'2',portefeuille_id:'p1',expert_id:'7'},{id:'3',portefeuille_id:'p1',chefMission_id:'7'},{id:'4',portefeuille_id:'p1',collab:'Camille Martin'},{id:'5',portefeuille_id:'p1',directeurMission_id:'7',directeurMission:'Camille Martin'},{id:'6',portefeuille_id:'p1'},{id:'7',portefeuille_id:'p2',collaborateur_id:'7'},{id:'8',portefeuille_id:'p1',collaborateur_id:'7',corbeille_dossier:{date:'2026-01-01'}}];
test('modes direction et mes dossiers respectent portefeuille et affectations',()=>{assert.deepEqual(filterDossiersForMember(rows,member(),'direction').map(x=>x.id),['1','2','3','4','5','6']);assert.deepEqual(filterDossiersForMember(rows,member(),'mes_dossiers').map(x=>x.id),['1','2','3','4']);});
test('admin voit le portefeuille complet et ne peut pas basculer',()=>{assert.equal(filterDossiersForMember(rows,member({role:'admin'}),'mes_dossiers').length,6);assert.equal(canSwitchDossierMode(member({role:'admin',roles:['expert']})),false);});
test('membre inactif, corbeille et autre portefeuille sont exclus',()=>{assert.deepEqual(filterDossiersForMember(rows,member({statut:'inactif'}),'direction'),[]);assert.equal(filterDossiersForMember(rows,member(),'direction').some(x=>['7','8'].includes(x.id)),false);});
test('normalisation des rôles et marqueurs',()=>{assert.equal(canSwitchDossierMode(member()),true);assert.equal(isMarked('non'),false);assert.equal(isMarked({archived:true}),true);});

test('accès global centralisé pour les profils de direction et administration',()=>{assert.equal(hasFullDossierAccess(member()),true);assert.equal(hasFullDossierAccess(member({role:'admin'})),true);assert.equal(hasFullDossierAccess(member({role:'collaborateur'})),false);});
