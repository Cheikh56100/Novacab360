import { supabase } from './supabase';

const TO_EXECUTION = { a_demarrer:'a_demarrer', en_cours:'en_cours', en_attente:'en_attente', realisee:'realisee', controlee:'realisee', annulee:'annulee' };
const TO_PRIORITY = { faible:'faible', normale:'normale', haute:'haute', urgente:'urgente' };
const FROM_PRIORITY = { faible:'faible', basse:'faible', low:'faible', normale:'normale', normal:'normale', haute:'haute', high:'haute', urgente:'urgente' };

export function mapSharedMissionToCompta(row, taskRows = [], eventRows = []) {
  const details = row.details || {};
  const status = row.execution_status === 'realisee' && ['controlled','validated','controlee'].includes(String(row.control_status).toLowerCase()) ? 'controlee' : row.execution_status;
  const historique = eventRows.filter(e => String(e.mission_id) === String(row.id)).sort((a,b)=>new Date(a.created_at)-new Date(b.created_at)).map(e => e.payload?.legacy_event || ({
    at:e.created_at, by:'', action:e.description || e.event_type, note:'', from:null,
  }));
  return {
    id:row.id, portefeuille_id:row.portefeuille_id, client_id:row.client_id, espace:row.espace || (row.mission_type === 'social' ? 'social' : 'juridique'),
    categorie:row.category || '', intitule:row.title, responsable_id:row.responsible_id || '', controleur_id:row.controller_id || '',
    priorite:FROM_PRIORITY[String(row.priority).toLowerCase()] || 'normale', date_demande:row.requested_at, echeance:row.due_date || '',
    date_debut:row.start_date || '', statut:status, documents_recus:row.documents_received || 'non', attente_motif:row.waiting_reason || '',
    attente_detail:row.waiting_details || '', attente_depuis:row.waiting_since || '', date_realisation:row.completed_at || '', date_controle:row.controlled_at || '',
    controle_par:details.controlled_by || '', nb_retours:row.return_count || 0, probleme:row.issue || '', temps_prevu_minutes:row.planned_minutes,
    commentaire:row.description || '', historique, created_by:row.created_by, created_at:row.created_at, updated_at:row.updated_at,
    tasks:taskRows.filter(t=>String(t.mission_id)===String(row.id)).sort((a,b)=>a.sort_order-b.sort_order).map(t=>({id:t.id,title:t.title,responsible_id:t.responsible_id||'',due_date:t.due_date||'',status:t.status,done:['realisee','completed','done'].includes(String(t.status).toLowerCase())})),
    _details:details, _control_status:row.control_status,
  };
}

export async function fetchSharedComptaMissions(espace = null, portefeuilleId = null) {
  let q = supabase.from('novacab_missions').select('*').is('archived_at', null).order('due_date',{ascending:true,nullsFirst:false});
  if (espace) q=q.eq('espace', espace);
  if (portefeuilleId) q=q.eq('portefeuille_id',String(portefeuilleId));
  const {data:missions,error}=await q;
  if(error)throw error;
  const ids=(missions||[]).map(m=>m.id);
  if(!ids.length)return [];
  const [tasks,events]=await Promise.all([
    supabase.from('novacab_mission_tasks').select('*').in('mission_id',ids).is('archived_at',null),
    supabase.from('novacab_mission_events').select('*').in('mission_id',ids).order('created_at',{ascending:true}),
  ]);
  if(tasks.error)throw tasks.error;if(events.error)throw events.error;
  return missions.map(m=>mapSharedMissionToCompta(m,tasks.data||[],events.data||[]));
}

function legacyPatchToShared(patch, current) {
  const out={};
  const direct={intitule:'title',categorie:'category',responsable_id:'responsible_id',controleur_id:'controller_id',date_demande:'requested_at',date_debut:'start_date',echeance:'due_date',date_realisation:'completed_at',date_controle:'controlled_at',documents_recus:'documents_received',attente_motif:'waiting_reason',attente_detail:'waiting_details',attente_depuis:'waiting_since',nb_retours:'return_count',probleme:'issue',temps_prevu_minutes:'planned_minutes',commentaire:'description'};
  for(const [from,to] of Object.entries(direct)) if(Object.prototype.hasOwnProperty.call(patch,from)) out[to]=patch[from];
  if(Object.prototype.hasOwnProperty.call(patch,'priorite')) out.priority=TO_PRIORITY[patch.priorite]||'normale';
  if(Object.prototype.hasOwnProperty.call(patch,'statut')) {
    const s=patch.statut;
    out.execution_status=TO_EXECUTION[s]||'a_demarrer';
    out.control_status=s==='controlee'?'controlled':s==='realisee'?'pending':s==='annulee'?'not_applicable':(current?._control_status||'pending');
  }
  const history=patch.historique;
  if(history && history.length > (current?.historique?.length || 0)) out.__legacy_event=history[history.length-1];
  if(patch.controle_par!==undefined) out.details={...(current?._details||{}),controlled_by:patch.controle_par};
  return out;
}

export async function createSharedComptaMission(payload, actorId) {
  const row={
    portefeuille_id:String(payload.portefeuille_id),client_id:String(payload.client_id),title:payload.intitule,mission_type:payload.espace,
    espace:payload.espace,category:payload.categorie||null,execution_status:'a_demarrer',control_status:'pending',priority:TO_PRIORITY[payload.priorite]||'normale',
    requested_at:payload.date_demande,start_date:null,due_date:payload.echeance||null,responsible_id:String(payload.responsable_id),controller_id:payload.controleur_id||null,
    documents_received:payload.documents_recus||'non',waiting_reason:null,waiting_details:null,waiting_since:null,return_count:0,issue:null,planned_minutes:payload.temps_prevu_minutes,
    description:payload.commentaire||null,details:{},created_by:actorId||null,updated_by:actorId||null,
  };
  const {data,error}=await supabase.from('novacab_missions').insert(row).select('*').single();
  if(error)throw error;
  const legacyEvent=payload.historique?.[0]||{at:new Date().toISOString(),by:'',action:'Mission enregistrée',note:'',from:null};
  await writeSharedMissionEvent(data,'created','Mission enregistrée',actorId,{legacy_event:legacyEvent});
  return { ...mapSharedMissionToCompta(data,[],[]), tasks: [] };
}

export async function updateSharedComptaMission(current, patch, actorId) {
  const converted=legacyPatchToShared(patch,current);
  const legacyEvent=converted.__legacy_event;delete converted.__legacy_event;
  if(Object.keys(converted).length){converted.updated_by=actorId||null;const {data,error}=await supabase.from('novacab_missions').update(converted).eq('id',current.id).eq('portefeuille_id',String(current.portefeuille_id)).select('*').single();if(error)throw error;current={...current,...mapSharedMissionToCompta(data,[],[])};}
  if(legacyEvent) { await writeSharedMissionEvent(current,'updated',legacyEvent.action||'Mission modifiée',actorId,{legacy_event:legacyEvent}); current={...current,historique:[...(current.historique||[]),legacyEvent]}; }
  return current;
}

export async function writeSharedMissionEvent(mission,eventType,description,actorId,payload={}) {
  const {error}=await supabase.from('novacab_mission_events').insert({mission_id:mission.id,task_id:payload.task_id||null,portefeuille_id:String(mission.portefeuille_id),event_type:eventType,description,payload,created_by:actorId||null});
  if(error)throw error;
}

export async function archiveSharedComptaMission(mission,actorId) {
  const {error}=await supabase.from('novacab_missions').update({archived_at:new Date().toISOString(),updated_by:actorId||null}).eq('id',mission.id).eq('portefeuille_id',String(mission.portefeuille_id));
  if(error)throw error;
  await writeSharedMissionEvent(mission,'archived','Mission archivée',actorId);
}
