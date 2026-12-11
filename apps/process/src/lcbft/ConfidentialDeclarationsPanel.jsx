import React, { useEffect, useState } from 'react';
import { ArrowLeft, LockKeyhole, Plus, Save, History, ShieldCheck, AlertTriangle } from 'lucide-react';
import { supabase } from '../supabase';
import './lcbft.css';

const EMPTY = { internal_reference: '', declaration_date: '', status: 'preparation', secure_vault_reference: '', restricted_note: '' };
const STATUSES = [['preparation','Préparation'],['transmise','Transmise'],['cloturee','Clôturée']];
const date = value => value ? new Date(`${value}T00:00:00`).toLocaleDateString('fr-FR') : 'Non renseignée';

export default function ConfidentialDeclarationsPanel({ caseRow, client, session, onBack }) {
  const [rows,setRows] = useState([]); const [history,setHistory] = useState([]);
  const [form,setForm] = useState(EMPTY); const [editing,setEditing] = useState('');
  const [loading,setLoading] = useState(true); const [saving,setSaving] = useState(false);
  const [error,setError] = useState(''); const [notice,setNotice] = useState(''); const [showHistory,setShowHistory] = useState(false);
  async function load(){
    setLoading(true); setError('');
    const a = await supabase.rpc('lcbft_list_confidential_declarations', { p_case_id: caseRow.id });
    if(a.error){setError(/permission|rls|policy|row-level/i.test(a.error.message)?'Accès refusé. Seuls les experts, associés et administrateurs habilités peuvent consulter cet espace.':`Chargement impossible : ${a.error.message}`);setRows([]);}
    else setRows(a.data||[]);
    setLoading(false);
  }
  async function consultHistory(){
    if(showHistory){setShowHistory(false);return;}
    setError('');
    const result = await supabase.rpc('lcbft_list_confidential_declaration_history', { p_case_id: caseRow.id });
    if(result.error){setError('Chargement de l’historique impossible.');return;}
    setHistory(result.data||[]); setShowHistory(true);
  }
  useEffect(()=>{load();},[caseRow.id]);
  function reset(){setForm(EMPTY);setEditing('');}
  function edit(row){setEditing(row.id);setForm({internal_reference:row.internal_reference||'',declaration_date:row.declaration_date||'',status:row.status||'preparation',secure_vault_reference:row.secure_vault_reference||'',restricted_note:row.restricted_note||''});setNotice('');setError('');}
  async function submit(e){
    e.preventDefault(); if(!form.internal_reference.trim())return;
    setSaving(true);setError('');setNotice('');
    const result = await supabase.rpc('lcbft_save_confidential_declaration', {
      p_declaration_id: editing || null,
      p_case_id: caseRow.id,
      p_internal_reference: form.internal_reference.trim(),
      p_declaration_date: form.declaration_date || null,
      p_status: form.status,
      p_secure_vault_reference: form.secure_vault_reference || '',
      p_restricted_note: form.restricted_note || '',
    });
    if(result.error)setError(`Enregistrement impossible : ${result.error.message}`);
    else{setNotice(editing?'Fiche confidentielle mise à jour et historisée.':'Fiche confidentielle créée et historisée.');reset();await load();}
    setSaving(false);
  }
  return <div className="cd-page">
    <header className="cd-hero"><div><span className="cd-eyebrow">ACCÈS RESTREINT · LCB-FT</span><h3><LockKeyhole size={20}/> Espace confidentiel — déclarations de soupçon</h3><p>{client.nom} · espace distinct du registre des événements atypiques.</p></div><button className="secondary-button" onClick={onBack}><ArrowLeft size={14}/> Retour au dossier</button></header>
    <div className="cd-warning"><ShieldCheck size={18}/><div><strong>Confidentialité renforcée</strong><p>Consultation et modification réservées aux experts, associés et administrateurs habilités. Aucun contenu de cet espace n’est intégré au tableau de bord, à l’historique général ou aux exports ordinaires.</p></div></div>
    <div className="cd-warning cd-caution"><AlertTriangle size={17}/><div><strong>Règle de prudence</strong><p>Ne communiquez pas au client ni à un tiers l’existence ou le contenu d’une éventuelle déclaration. Pour le document de déclaration lui-même, utilisez le coffre-fort documentaire sécurisé validé par le cabinet ; ne collez pas ici le texte intégral ni des données non nécessaires. La référence ci-dessous doit pointer vers cet espace externe.</p></div></div>
    {error&&<div className="lcbft-error">{error}</div>}{notice&&<div className="lcbft-success">{notice}</div>}
    <section className="cd-panel"><div className="cd-heading"><div><h4>Registre confidentiel</h4><p>Suivi minimal avec contrôle serveur des habilitations, sans mélange avec les opérations atypiques.</p></div><span>{rows.length} fiche(s)</span></div>
      <form className="cd-form" onSubmit={submit}>
        <label>Référence interne *<input required maxLength="100" value={form.internal_reference} onChange={e=>setForm(x=>({...x,internal_reference:e.target.value}))} placeholder="Référence confidentielle"/></label>
        <label>Date de déclaration<input type="date" value={form.declaration_date} onChange={e=>setForm(x=>({...x,declaration_date:e.target.value}))}/></label>
        <label>État de suivi<select value={form.status} onChange={e=>setForm(x=>({...x,status:e.target.value}))}>{STATUSES.map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label>
        <label className="cd-wide">Référence dans le coffre-fort sécurisé<input maxLength="500" value={form.secure_vault_reference} onChange={e=>setForm(x=>({...x,secure_vault_reference:e.target.value}))} placeholder="Identifiant / chemin interne du coffre-fort — pas de lien public"/></label>
        <label className="cd-wide">Note de suivi strictement nécessaire<textarea maxLength="5000" rows="3" value={form.restricted_note} onChange={e=>setForm(x=>({...x,restricted_note:e.target.value}))} placeholder="Éléments administratifs minimaux, sans reproduire le contenu de la déclaration."/></label>
        <div className="cd-actions cd-wide"><small>Chaque création et modification génère un instantané historisé non modifiable.</small><div>{editing&&<button type="button" className="secondary-button" onClick={reset}>Annuler</button>}<button className="primary-button" disabled={saving||!form.internal_reference.trim()}><Save size={14}/>{saving?'Enregistrement…':editing?'Enregistrer':'Créer la fiche'}</button></div></div>
      </form>
    </section>
    <section className="cd-panel"><div className="cd-heading"><div><h4>Fiches enregistrées</h4><p>Liste visible uniquement après contrôle des droits par Supabase.</p></div></div>
      {loading?<p>Chargement…</p>:rows.length===0?<div className="empty-state"><LockKeyhole size={22}/><strong>Aucune fiche confidentielle</strong><span>Ne créez une fiche que si cela répond à un besoin documenté du cabinet.</span></div>:rows.map(row=><article className="cd-row" key={row.id}><div><strong>{row.internal_reference}</strong><small>{date(row.declaration_date)} · {STATUSES.find(x=>x[0]===row.status)?.[1]||row.status}</small>{row.secure_vault_reference&&<small>Coffre-fort : {row.secure_vault_reference}</small>}{row.restricted_note&&<p>{row.restricted_note}</p>}<small>Dernière mise à jour : {new Date(row.updated_at).toLocaleString('fr-FR')}</small></div><button className="secondary-button" onClick={()=>edit(row)}>Modifier</button></article>)}
    </section>
    <section className="cd-panel"><div className="cd-heading"><div><h4><History size={15}/> Historique confidentiel</h4><p>Journal séparé des créations et modifications, append-only, consultable avec les mêmes droits renforcés.</p></div><button className="secondary-button" onClick={consultHistory}>{showHistory?'Masquer':'Consulter'}</button></div>
      {showHistory&&(history.length?history.map(h=><div className="cd-history-row" key={h.id}><strong>{h.action==='created'?'Fiche créée':'Fiche modifiée'} · {h.snapshot?.internal_reference||'Référence'}</strong><small>{new Date(h.changed_at).toLocaleString('fr-FR')} · {h.changed_by_user_id===session.user.id?'Vous':'Utilisateur habilité'}</small></div>):<p>Aucun événement historisé.</p>)}
    </section>
  </div>;
}
