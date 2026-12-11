import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, CircleAlert, FileCheck2, History, Plus, Save, ShieldCheck, UserCheck } from 'lucide-react';
import { supabase } from '../supabase';
import { compareBeneficialOwners, validateBeneficialOwners } from './beneficialOwners';

const DOCS = [
  ['Extrait Kbis','Extrait Kbis / justificatif d’immatriculation'],['Statuts','Statuts à jour'],['Organigramme','Organigramme capitalistique'],
  ['Identité dirigeant','Pièce d’identité du représentant légal'],['Identité bénéficiaire effectif','Pièce d’identité des bénéficiaires effectifs'],
  ['Justificatif siège','Justificatif d’adresse du siège'],
];
const EMPTY = { declared_data:{}, activity_data:{}, relationship_data:{}, beneficial_owners:[], next_review_at:'' };
const str = v => v == null ? '' : String(v);
const date = v => v ? new Date(v).toLocaleDateString('fr-FR') : '—';
const field = (obj,key,value) => ({...(obj||{}),[key]:value});

export default function ClientKnowledgePanel({caseRow,client,session,onBack}) {
  const [data,setData]=useState(EMPTY),[profile,setProfile]=useState(null),[docs,setDocs]=useState([]),[checks,setChecks]=useState([]),[snapshots,setSnapshots]=useState([]);
  const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[selectedSnapshot,setSelectedSnapshot]=useState(null);
  const [verifyField,setVerifyField]=useState('legal.legal_name'),[verifySource,setVerifySource]=useState('Pièce justificative'),[verifyDoc,setVerifyDoc]=useState(''),[verifyNotes,setVerifyNotes]=useState('');
  const portfolioId=String(caseRow.portefeuille_id||'');
  async function load(){
    setLoading(true);setError('');
    try{
      const [k,p,d,v,s]=await Promise.all([
        supabase.from('lcbft_client_knowledge').select('*').eq('case_id',caseRow.id).maybeSingle(),
        supabase.from('pilotage_client_profiles').select('*').eq('portefeuille_id',portfolioId).eq('client_id',String(client.id)).maybeSingle(),
        supabase.from('pilotage_client_documents').select('*').eq('portefeuille_id',portfolioId).eq('client_id',String(client.id)).order('added_at',{ascending:false}),
        supabase.from('lcbft_knowledge_verifications').select('*').eq('case_id',caseRow.id).order('verified_at',{ascending:false}),
        supabase.from('lcbft_knowledge_snapshots').select('*').eq('case_id',caseRow.id).order('version_number',{ascending:false}),
      ]);
      for(const r of [k,p,d,v,s]) if(r.error) throw r.error;
      setProfile(p.data||null);setDocs(d.data||[]);setChecks(v.data||[]);setSnapshots(s.data||[]);
      const crm=p.data||{};
      const prefill={
        declared_data:{legal_name:client.nom||'',siren:client.siren||'',...(crm.legal||{}),...(k.data?.declared_data||{})},
        activity_data:{...(crm.activity||{}),...(k.data?.activity_data||{})},
        relationship_data:{...(crm.relationship||{}),...(k.data?.relationship_data||{})},
        beneficial_owners:k.data?.beneficial_owners||crm.beneficial_owners||[],
        next_review_at:k.data?.next_review_at||'',
      };
      setData(prefill);
    }catch(e){setError(e.message||'Chargement de la connaissance client impossible.');}
    finally{setLoading(false);}
  }
  useEffect(()=>{load();},[caseRow.id]);
  const verifiedLatest=useMemo(()=>{const m=new Map();checks.forEach(x=>{if(!m.has(x.field_path))m.set(x.field_path,x);});return m;},[checks]);
  const setGroup=(g,k,v)=>setData(x=>({...x,[g]:field(x[g],k,v)}));
  const owners=data.beneficial_owners||[];
  const setOwner=(i,k,v)=>setData(x=>({...x,beneficial_owners:x.beneficial_owners.map((o,n)=>n===i?{...o,[k]:v}:o)}));
  const addOwner=()=>setData(x=>({...x,beneficial_owners:[...(x.beneficial_owners||[]),{name:'',nature:'Personne physique',ownership:'',control:'',residence_country:'',pep_status:'unknown',identity_document:'',source:'Déclaration client'}]}));
  const removeOwner=i=>setData(x=>({...x,beneficial_owners:x.beneficial_owners.filter((_,n)=>n!==i)}));
  const required=[data.declared_data.legal_name||client.nom,data.declared_data.legal_form,data.declared_data.head_office,data.activity_data.main_activity,data.relationship_data.purpose,data.relationship_data.funds_origin,data.relationship_data.expected_operations,owners.length>0];
  const pct=Math.round(required.filter(Boolean).length/required.length*100);
  const totalOwnership=owners.reduce((n,o)=>n+(Number(String(o.ownership||'').replace(',','.'))||0),0);
  const missing=required.filter(x=>!x).length;
  const latestSnapshot=snapshots[0]||null;
  const ownerErrors=validateBeneficialOwners(owners);
  const ownerChanges=compareBeneficialOwners(latestSnapshot?.snapshot_data?.beneficial_owners||[],owners);
  const hasPreviousOwners=Array.isArray(latestSnapshot?.snapshot_data?.beneficial_owners);
  const staleKnowledge=Boolean(latestSnapshot && (Date.now()-new Date(latestSnapshot.created_at).getTime())>365*24*60*60*1000);
  const reviewOverdue=Boolean(data.next_review_at && new Date(`${data.next_review_at}T23:59:59`)<new Date());
  async function save(){
    const invalidOwners=validateBeneficialOwners(owners);
    if(invalidOwners.length){setError(invalidOwners.join(' '));return;}
    setSaving(true);setError('');setNotice('');
    try{
      const payload={case_id:caseRow.id,portefeuille_id:portfolioId,client_id:String(client.id),...data,updated_by_user_id:session.user.id,updated_at:new Date().toISOString()};
      const {error:e}=await supabase.from('lcbft_client_knowledge').upsert(payload,{onConflict:'case_id'});if(e)throw e;
      setNotice('Connaissance client enregistrée. Les données CRM d’origine n’ont pas été modifiées.');await load();
    }catch(e){setError(e.message||'Enregistrement impossible.');}finally{setSaving(false);}
  }
  async function verify(){
    setSaving(true);setError('');setNotice('');
    try{const {error:e}=await supabase.from('lcbft_knowledge_verifications').insert({case_id:caseRow.id,portefeuille_id:portfolioId,field_path:verifyField,status:'verified',source:verifySource,document_id:verifyDoc||null,notes:verifyNotes,verified_by_user_id:session.user.id});if(e)throw e;setVerifyNotes('');setNotice('Vérification tracée avec son auteur et sa date.');await load();}
    catch(e){setError(e.message||'Impossible d’enregistrer la vérification.');}finally{setSaving(false);}
  }
  async function snapshot(){
    const invalidOwners=validateBeneficialOwners(owners);
    if(invalidOwners.length){setError(invalidOwners.join(' '));return;}
    setSaving(true);setError('');setNotice('');
    try{
      const version=(snapshots[0]?.version_number||0)+1;
      const verified=checks.filter(x=>x.status==='verified').length;
      const {error:e}=await supabase.from('lcbft_knowledge_snapshots').insert({case_id:caseRow.id,portefeuille_id:portfolioId,client_id:String(client.id),version_number:version,status:missing===0?'complete':'incomplete',completeness_pct:pct,snapshot_data:{...data,client:{id:String(client.id),name:client.nom,siren:client.siren||null},documents:docs.map(d=>({id:d.id,name:d.name,document_type:d.document_type,expires_at:d.expires_at||null})),captured_at:new Date().toISOString()},verification_summary:{verified_fields:verified,total_verifications:checks.length,verifications:checks.map(v=>({field_path:v.field_path,status:v.status,source:v.source,document_id:v.document_id,notes:v.notes,verified_at:v.verified_at,verified_by_user_id:v.verified_by_user_id}))},source_profile_updated_at:profile?.updated_at||null,next_review_at:data.next_review_at||null,created_by_user_id:session.user.id});if(e)throw e;
      setNotice(`Version figée v${version} créée. Elle ne pourra plus être modifiée.`);await load();
    }catch(e){setError(e.message||'Création de l’instantané impossible.');}finally{setSaving(false);}
  }
  async function openDoc(doc){const {data:d,error:e}=await supabase.storage.from('pilotage-client-documents').createSignedUrl(doc.storage_path,60);if(e){setError(e.message);return;}window.open(d.signedUrl,'_blank','noopener,noreferrer');}
  const Input=({label,value,onChange,type='text',placeholder=''})=><label className="ck-field"><span>{label}</span><input type={type} value={str(value)} onChange={e=>onChange(e.target.value)} placeholder={placeholder}/></label>;
  const Textarea=({label,value,onChange})=><label className="ck-field ck-wide"><span>{label}</span><textarea rows="3" value={str(value)} onChange={e=>onChange(e.target.value)}/></label>;
  const latest=(path)=>verifiedLatest.get(path);
  const VerifyMark=({path})=>{const v=latest(path);return <small className={`ck-verify ${v?.status==='verified'?'ok':''}`}>{v?.status==='verified'?`Vérifié le ${date(v.verified_at)} · ${v.source}`:'Non vérifié sur pièce'}</small>;};
  return <div className="ck-panel">
    <div className="lcbft-section-title"><div><h3><UserCheck size={17}/> Connaissance client</h3><p>{client.nom} · informations déclarées, contrôles et traçabilité</p></div><button className="secondary-button" onClick={onBack}><ArrowLeft size={14}/> Retour au dossier</button></div>
    {error&&<div className="lcbft-error" role="alert">{error}</div>}{notice&&<div className="lcbft-success" role="status"><CheckCircle2 size={15}/>{notice}</div>}
    {loading?<p>Chargement de la connaissance client…</p>:<>
      <section className="ck-overview"><div><span>Complétude LCB-FT</span><strong>{pct}%</strong><small>{missing?`${missing} élément(s) essentiel(s) à compléter`:'Champs essentiels renseignés'}</small></div><div><span>Dernière vérification</span><strong>{checks[0]?date(checks[0].verified_at):'Aucune'}</strong><small>{checks.filter(x=>x.status==='verified').length} vérification(s) tracée(s)</small></div><div><span>Historique figé</span><strong>{snapshots.length} version(s)</strong><small>{snapshots[0]?`Dernière : v${snapshots[0].version_number} · ${date(snapshots[0].created_at)}`:'Aucun instantané'}</small></div></section>
      {(staleKnowledge||reviewOverdue)&&<div className="lcbft-error" role="status">{reviewOverdue?'La date de prochaine revue est dépassée. ':''}{staleKnowledge?'La dernière connaissance figée date de plus de 12 mois : une actualisation est à examiner.':''}</div>}
      <section className="ck-section"><h4>1. Identification juridique</h4><p>Préremplie depuis la fiche client enrichie. Les modifications ci-dessous restent dans la couche LCB-FT.</p><div className="ck-grid">
        <Input label="Dénomination" value={data.declared_data.legal_name||client.nom} onChange={v=>setGroup('declared_data','legal_name',v)}/><Input label="SIREN" value={data.declared_data.siren||client.siren} onChange={v=>setGroup('declared_data','siren',v)}/>
        <Input label="Forme juridique" value={data.declared_data.legal_form} onChange={v=>setGroup('declared_data','legal_form',v)}/><Input label="Capital social" value={data.declared_data.capital} onChange={v=>setGroup('declared_data','capital',v)}/>
        <Input label="Adresse du siège" value={data.declared_data.head_office} onChange={v=>setGroup('declared_data','head_office',v)}/><Input label="Pays du siège" value={data.declared_data.country||'France'} onChange={v=>setGroup('declared_data','country',v)}/></div>
        <div className="ck-audit-row"><span>Dénomination <VerifyMark path="legal.legal_name"/></span><span>Forme juridique <VerifyMark path="legal.legal_form"/></span><span>Siège <VerifyMark path="legal.head_office"/></span></div>
      </section>
      <section className="ck-section"><h4>2. Bénéficiaires effectifs et contrôle</h4><p>Documenter chaque personne ou entité, le pourcentage et le mode de contrôle. Le statut PPE est une information à examiner, pas une cotation automatique.</p>
        {owners.map((o,i)=><div className="ck-owner" key={i}><div className="ck-owner-head"><strong>Bénéficiaire {i+1}</strong><button className="secondary-button" onClick={()=>removeOwner(i)}>Supprimer</button></div><div className="ck-grid">
          <Input label="Nom / dénomination" value={o.name} onChange={v=>setOwner(i,'name',v)}/><label className="ck-field"><span>Nature</span><select value={o.nature||'Personne physique'} onChange={e=>setOwner(i,'nature',e.target.value)}><option>Personne physique</option><option>Personne morale</option></select></label>
          <Input label="Détention (%)" value={o.ownership} onChange={v=>setOwner(i,'ownership',v)} type="number"/><Input label="Mode de contrôle" value={o.control} onChange={v=>setOwner(i,'control',v)}/>
          <Input label="Pays de résidence" value={o.residence_country} onChange={v=>setOwner(i,'residence_country',v)}/><label className="ck-field"><span>Statut PPE</span><select value={o.pep_status||'unknown'} onChange={e=>setOwner(i,'pep_status',e.target.value)}><option value="unknown">À vérifier</option><option value="no">Non</option><option value="yes">Oui</option></select></label>
          <Input label="Pièce d’identité / référence" value={o.identity_document} onChange={v=>setOwner(i,'identity_document',v)}/><Input label="Source de l’information" value={o.source||'Déclaration client'} onChange={v=>setOwner(i,'source',v)}/>{o.pep_status==='yes'&&<Textarea label="Éléments d’analyse PPE (fonction, pays, période ou lien)" value={o.pep_details} onChange={v=>setOwner(i,'pep_details',v)}/>}
        </div></div>)}
        <button className="secondary-button" onClick={addOwner}><Plus size={14}/> Ajouter un bénéficiaire effectif</button>
        {owners.length>0&&<p className="ck-coherence">Total arithmétique des pourcentages saisis : {totalOwnership.toLocaleString('fr-FR')} %. Ce total ne constitue pas un test de cohérence : analyser séparément les détentions directes, indirectes, les droits de vote et les autres moyens de contrôle.</p>}
        {ownerErrors.length>0&&<div className="lcbft-error" role="alert"><strong>Points à corriger avant enregistrement :</strong><ul>{ownerErrors.map((message,i)=><li key={i}>{message}</li>)}</ul></div>}
        {hasPreviousOwners&&ownerChanges.hasChanges&&<div className="lcbft-error" role="status"><strong>Évolution détectée depuis la version figée v{latestSnapshot.version_number} :</strong><ul>{ownerChanges.added.map(name=><li key={`a-${name}`}>Nouveau bénéficiaire : {name}</li>)}{ownerChanges.removed.map(name=><li key={`r-${name}`}>Bénéficiaire retiré : {name}</li>)}{ownerChanges.changed.map(change=><li key={`c-${change.name}`}>{change.name} : {change.fields.map(f=>`${f.field} (${f.from??'non renseigné'} → ${f.to??'non renseigné'})`).join(', ')}</li>)}</ul><small>Comparaison indicative avec le dernier instantané enregistré ; confirmer les changements sur pièces et actualiser l’analyse.</small></div>}
        {hasPreviousOwners&&!ownerChanges.hasChanges&&<p className="ck-verify ok">Aucune différence détectée avec la liste des bénéficiaires de la dernière version figée.</p>}
      </section>
      <section className="ck-section"><h4>3. Activité et relation d’affaires</h4><div className="ck-grid">
        <Input label="Activité principale" value={data.activity_data.main_activity} onChange={v=>setGroup('activity_data','main_activity',v)}/><Input label="Pays d’intervention" value={data.activity_data.intervention_area} onChange={v=>setGroup('activity_data','intervention_area',v)}/>
        <Input label="Objet et nature de la relation" value={data.relationship_data.purpose} onChange={v=>setGroup('relationship_data','purpose',v)}/><Input label="Durée / fréquence envisagée" value={data.relationship_data.duration} onChange={v=>setGroup('relationship_data','duration',v)}/>
        <Input label="Origine des fonds" value={data.relationship_data.funds_origin} onChange={v=>setGroup('relationship_data','funds_origin',v)}/><Input label="Pays d’origine des fonds" value={data.relationship_data.funds_country} onChange={v=>setGroup('relationship_data','funds_country',v)}/>
        <Textarea label="Opérations attendues" value={data.relationship_data.expected_operations} onChange={v=>setGroup('relationship_data','expected_operations',v)}/><Textarea label="Produits / services et clientèle" value={data.activity_data.products_services||data.activity_data.description} onChange={v=>setGroup('activity_data','products_services',v)}/>
      </div></section>
      <section className="ck-section"><h4>4. Pièces justificatives</h4><p>Documents déjà déposés dans le dossier documentaire du client. L’absence d’une pièce dans cette liste ne signifie pas qu’elle est légalement requise dans tous les cas : adaptez-la à la situation.</p><div className="ck-docs">{DOCS.map(([type,label])=>{const found=docs.filter(d=>d.document_type===type);return <div className="ck-doc" key={type}><FileCheck2 size={16}/><span><strong>{label}</strong><small>{found.length?`${found.length} document(s) · dernier ajouté le ${date(found[0].added_at)}${found[0].expires_at?` · ${new Date(`${found[0].expires_at}T23:59:59`) < new Date()?'PÉRIMÉ depuis':'échéance'} ${date(found[0].expires_at)}`:' · validité non renseignée'}`:'Aucun document correspondant trouvé'}</small></span>{found.length>0&&<button className="secondary-button" onClick={()=>openDoc(found[0])}>Ouvrir</button>}</div>;})}</div></section>
      <section className="ck-section"><h4>5. Traçabilité des vérifications</h4><p>Chaque vérification est ajoutée au journal ; les anciennes vérifications restent consultables.</p><div className="ck-grid">
        <label className="ck-field"><span>Champ contrôlé</span><select value={verifyField} onChange={e=>setVerifyField(e.target.value)}><option value="legal.legal_name">Dénomination</option><option value="legal.legal_form">Forme juridique</option><option value="legal.head_office">Siège social</option><option value="beneficial_owners">Bénéficiaires effectifs</option><option value="activity.main_activity">Activité</option><option value="relationship.funds_origin">Origine des fonds</option><option value="relationship.purpose">Objet de la relation</option></select></label>
        <Input label="Source / méthode de contrôle" value={verifySource} onChange={setVerifySource}/>
        <label className="ck-field"><span>Document associé</span><select value={verifyDoc} onChange={e=>setVerifyDoc(e.target.value)}><option value="">Aucun document lié</option>{docs.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
        <Textarea label="Commentaire de vérification" value={verifyNotes} onChange={setVerifyNotes}/>
      </div><button className="secondary-button" onClick={verify} disabled={saving||ownerErrors.length>0}><ShieldCheck size={14}/> Tracer la vérification</button>
      {checks.length>0&&<div className="ck-history">{checks.slice(0,8).map(v=><div key={v.id}><UserCheck size={14}/><span><strong>{v.field_path}</strong><small>{v.source} · {date(v.verified_at)} · {v.verified_by_user_id===session.user.id?'Vous':'Membre du cabinet'}{v.notes?` · ${v.notes}`:''}</small></span></div>)}</div>}</section>
      <section className="ck-section"><h4>6. Suivi et prochaine revue</h4><p>La date de revue est un rappel opérationnel ; elle ne remplace pas l’actualisation liée à un changement significatif.</p><div className="ck-grid"><Input label="Date de prochaine revue" type="date" value={data.next_review_at} onChange={v=>setData(x=>({...x,next_review_at:v}))}/></div></section>
      <section className="ck-section"><h4>7. Versions figées</h4><p>Un instantané conserve les informations et les pièces référencées à cette date. Il est append-only.</p><button className="primary-button" onClick={snapshot} disabled={saving||ownerErrors.length>0||!data.declared_data.legal_name&&!client.nom}><History size={15}/> Créer une version figée</button>
        {snapshots.length>0&&<div className="ck-history">{snapshots.map(s=><div key={s.id}><History size={14}/><span><strong>Version {s.version_number} · {s.status==='complete'?'Complète':'Incomplète'} · {s.completeness_pct}%</strong><small>{date(s.created_at)} · {s.created_by_user_id===session.user.id?'Créée par vous':'Créée par un membre du cabinet'}</small></span><button className="secondary-button" onClick={()=>setSelectedSnapshot(s)}>Consulter</button></div>)}</div>}
        {selectedSnapshot&&<div className="ck-snapshot-view"><div><strong>Contenu de la version {selectedSnapshot.version_number}</strong><button className="secondary-button" onClick={()=>setSelectedSnapshot(null)}>Fermer</button></div><pre>{JSON.stringify(selectedSnapshot.snapshot_data,null,2)}</pre></div>}
      </section>
      <div className="ck-actions"><span><CircleAlert size={15}/> {pct}% de complétude indicative · validation professionnelle requise</span><button className="primary-button" onClick={save} disabled={saving||ownerErrors.length>0}><Save size={15}/>{saving?'Enregistrement…':'Enregistrer la connaissance client'}</button></div>
    </>}
  </div>;
}
