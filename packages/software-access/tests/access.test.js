import test from 'node:test';
import assert from 'node:assert/strict';
import { hasSoftwareAccess } from '../src/index.js';
function client({software={slug:'suivi-avis',is_active:true,lifecycle_status:'available',launch_path:'/suivi-avis/'},cabinet={is_enabled:true},override=null}={}){
 const calls=[];const supabase={from(table){calls.push(table);return{select(){return this},eq(){return this},maybeSingle:async()=>({data:table==='novacab_platform_software'?software:table==='novacab_cabinet_software_access'?cabinet:override,error:null})}}};return{supabase,calls};
}
test('un super admin dispose de l’accès logiciel sans grant cabinet',async()=>{const {supabase}=client();assert.equal(await hasSoftwareAccess(supabase,{id:'u1',role:'super_admin'},'suivi-avis'),true)});
test('un membre exige un logiciel disponible et un grant cabinet actif',async()=>{const {supabase}=client();assert.equal(await hasSoftwareAccess(supabase,{id:'u1',portefeuille_id:'axe'},'suivi-avis'),true)});
test('un override individuel désactivé prévaut sur le grant cabinet',async()=>{const {supabase}=client({override:{is_enabled:false}});assert.equal(await hasSoftwareAccess(supabase,{id:'u1',portefeuille_id:'axe'},'suivi-avis'),false)});
test('un logiciel inactif ou non disponible ne peut pas être ouvert',async()=>{const {supabase}=client({software:{slug:'suivi-avis',is_active:true,lifecycle_status:'planned'}});assert.equal(await hasSoftwareAccess(supabase,{id:'u1',portefeuille_id:'axe'},'suivi-avis'),false)});

test('un logiciel disponible sans route interne ou avec une route externe est refusé',async()=>{
 const noPath=client({software:{slug:'suivi-avis',is_active:true,lifecycle_status:'available',launch_path:null}});
 const external=client({software:{slug:'suivi-avis',is_active:true,lifecycle_status:'available',launch_path:'https://example.com'}});
 assert.equal(await hasSoftwareAccess(noPath.supabase,{id:'u1',portefeuille_id:'axe'},'suivi-avis'),false);
 assert.equal(await hasSoftwareAccess(external.supabase,{id:'u1',portefeuille_id:'axe'},'suivi-avis'),false);
});

test('un membre inactif ne peut pas ouvrir un logiciel, même avec une licence active',async()=>{const {supabase}=client();assert.equal(await hasSoftwareAccess(supabase,{id:'u1',statut:'suspendu',portefeuille_id:'axe'},'suivi-avis'),false)});
test('les statuts actif et active sont acceptés',async()=>{const {supabase}=client();assert.equal(await hasSoftwareAccess(supabase,{id:'u1',statut:'active',portefeuille_id:'axe'},'suivi-avis'),true)});
