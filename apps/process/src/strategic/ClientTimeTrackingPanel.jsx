import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock3, RefreshCw, Send, ShieldCheck } from 'lucide-react';
import { supabase } from '../supabase';

const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
};
const minutesLabel = value => {
  const minutes = Number(value) || 0;
  return `${Math.floor(minutes/60)} h${String(minutes%60).padStart(2,'0')}`;
};
const statusLabel = { draft:'Brouillon', submitted:'À valider', validated:'Validé', rejected:'À corriger' };

export default function ClientTimeTrackingPanel({ portfolioId, clients = [], canManage = false }) {
  const [memberId,setMemberId] = useState('');
  const [userId,setUserId] = useState('');
  const [entries,setEntries] = useState([]);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [form,setForm] = useState({ client_id:'', work_date:today(), activity:'Tenue comptable', description:'', duration_minutes:'60', billable:false });

  const load = useCallback(async () => {
    if (!portfolioId) { setEntries([]); setLoading(false); return; }
    setLoading(true); setError('');
    try {
      const [{data:userResult,error:userError},{data:rows,error:rowsError}] = await Promise.all([
        supabase.auth.getUser(),
        supabase.from('process_client_time_entries').select('id,client_id,team_member_id,work_date,activity,description,duration_minutes,billable,status,created_by,created_at,validated_at,rejection_reason').eq('portefeuille_id',String(portfolioId)).order('work_date',{ascending:false}).limit(300)
      ]);
      if (userError) throw userError;
      if (rowsError) throw rowsError;
      const uid = userResult?.user?.id || '';
      setUserId(uid);
      if (uid) {
        const {data:member,error:memberError} = await supabase.from('team').select('id,statut').eq('auth_user_id',uid).eq('portefeuille_id',String(portfolioId)).maybeSingle();
        if (memberError) throw memberError;
        setMemberId(member?.id && String(member.statut || 'actif').toLowerCase() === 'actif' ? String(member.id) : '');
      }
      setEntries(rows || []);
    } catch (e) {
      setError(e?.message || 'Chargement du suivi des temps impossible. Vérifiez la migration 20270124_process_client_time_tracking.sql et les droits du dossier.');
      setEntries([]);
    } finally { setLoading(false); }
  },[portfolioId]);
  useEffect(()=>{load();},[load]);

  const clientById = useMemo(()=>new Map(clients.map(c=>[String(c.id),c])),[clients]);
  const ownEntries = entries.filter(row=>row.created_by===userId || row.team_member_id===memberId);
  const pending = canManage ? entries.filter(row=>row.status==='submitted') : [];
  const totalMinutes = ownEntries.filter(row=>row.status==='validated').reduce((sum,row)=>sum+Number(row.duration_minutes||0),0);

  const submit = async event => {
    event.preventDefault(); setSaving(true); setError(''); setNotice('');
    try {
      if (!memberId || !userId) throw new Error('Votre compte ne possède pas de membre actif dans ce portefeuille.');
      if (!form.client_id) throw new Error('Sélectionnez un dossier.');
      if (!form.activity.trim()) throw new Error('Indiquez la nature du travail.');
      const duration = Number(form.duration_minutes);
      if (!Number.isInteger(duration) || duration<1 || duration>1440) throw new Error('La durée doit être comprise entre 1 et 1 440 minutes.');
      const {error:insertError} = await supabase.from('process_client_time_entries').insert({
        portefeuille_id:String(portfolioId), client_id:String(form.client_id), team_member_id:memberId,
        work_date:form.work_date, activity:form.activity.trim(), description:form.description.trim(),
        duration_minutes:duration, billable:Boolean(form.billable), status:'submitted', created_by:userId
      });
      if (insertError) throw insertError;
      setNotice('Temps transmis pour validation.');
      setForm(old=>({...old,description:'',duration_minutes:'60',billable:false}));
      await load();
    } catch(e) { setError(e?.message || 'Enregistrement impossible.'); }
    finally { setSaving(false); }
  };

  const validate = async row => {
    setSaving(true); setError(''); setNotice('');
    try {
      const {error:updateError} = await supabase.from('process_client_time_entries').update({status:'validated'}).eq('id',row.id).eq('portefeuille_id',String(portfolioId)).eq('status','submitted');
      if (updateError) throw updateError;
      setNotice('Temps validé.'); await load();
    } catch(e) { setError(e?.message || 'Validation impossible.'); }
    finally { setSaving(false); }
  };

  const reject = async row => {
    const reason = window.prompt('Motif du rejet (obligatoire) :');
    if (!reason || !reason.trim()) return;
    setSaving(true); setError(''); setNotice('');
    try {
      const {error:updateError} = await supabase.from('process_client_time_entries').update({status:'rejected',rejection_reason:reason.trim()}).eq('id',row.id).eq('portefeuille_id',String(portfolioId)).eq('status','submitted');
      if (updateError) throw updateError;
      setNotice('Saisie rejetée et motif transmis au collaborateur.'); await load();
    } catch(e) { setError(e?.message || 'Rejet impossible.'); }
    finally { setSaving(false); }
  };

  return <section className="client-time-workspace">
    <div className="client-time-heading"><div><span className="eyebrow">SUIVI DE PRODUCTION</span><h2>Temps passé par dossier</h2><p>Les temps transmis sont soumis à validation avant d'entrer dans le calcul du coût de production.</p></div><button type="button" className="secondary-button" onClick={load} disabled={loading}><RefreshCw size={15}/> Actualiser</button></div>
    {error&&<div className="bridge-error" role="alert">{error}</div>}{notice&&<div className="bridge-success" role="status"><CheckCircle2 size={15}/>{notice}</div>}
    <div className="client-time-summary"><article><Clock3 size={18}/><span><strong>{minutesLabel(totalMinutes)}</strong><small>Temps validé sur vos saisies visibles</small></span></article><article><Send size={18}/><span><strong>{ownEntries.filter(row=>row.status==='submitted').length}</strong><small>En attente de validation</small></span></article><article><ShieldCheck size={18}/><span><strong>{pending.length}</strong><small>À valider par la direction</small></span></article></div>
    <form className="client-time-form" onSubmit={submit}>
      <h3>Enregistrer un temps</h3>
      <div className="client-time-fields">
        <label>Dossier<select value={form.client_id} onChange={e=>setForm(old=>({...old,client_id:e.target.value}))} required><option value="">Sélectionner un dossier</option>{clients.map(client=><option key={client.id} value={client.id}>{client.raisonSociale||client.nom||client.name||client.id}</option>)}</select></label>
        <label>Date<input type="date" value={form.work_date} onChange={e=>setForm(old=>({...old,work_date:e.target.value}))} required/></label>
        <label>Nature du travail<input value={form.activity} onChange={e=>setForm(old=>({...old,activity:e.target.value}))} maxLength={120} required placeholder="Tenue, révision, paie…"/></label>
        <label>Durée (minutes)<input type="number" min="1" max="1440" step="1" value={form.duration_minutes} onChange={e=>setForm(old=>({...old,duration_minutes:e.target.value}))} required/></label>
        <label className="client-time-description">Détail (facultatif)<input value={form.description} onChange={e=>setForm(old=>({...old,description:e.target.value}))} maxLength={500} placeholder="Précisions sur l'intervention"/></label>
        <label className="client-time-check"><input type="checkbox" checked={form.billable} onChange={e=>setForm(old=>({...old,billable:e.target.checked}))}/> Temps potentiellement facturable</label>
      </div>
      <button type="submit" className="primary-button" disabled={saving||loading||!memberId}><Send size={15}/>{saving?'Transmission…':'Transmettre pour validation'}</button>
      {!memberId&&!loading&&<small className="muted">Aucun membre actif associé à cette session dans le portefeuille sélectionné.</small>}
    </form>
    {canManage&&<section className="client-time-approval"><h3>Temps à valider</h3>{pending.length===0?<p className="muted">Aucune saisie en attente.</p>:<div className="table-wrap"><table><thead><tr><th>Date</th><th>Collaborateur</th><th>Dossier</th><th>Nature</th><th>Durée</th><th>Décision</th></tr></thead><tbody>{pending.map(row=><tr key={row.id}><td>{row.work_date}</td><td>{row.team_member_id}</td><td>{clientById.get(String(row.client_id))?.raisonSociale||clientById.get(String(row.client_id))?.nom||row.client_id}</td><td>{row.activity}{row.description&&<small>{row.description}</small>}</td><td>{minutesLabel(row.duration_minutes)}</td><td><div className="client-time-actions"><button type="button" className="primary-button" disabled={saving} onClick={()=>validate(row)}>Valider</button><button type="button" className="secondary-button" disabled={saving} onClick={()=>reject(row)}>Rejeter</button></div></td></tr>)}</tbody></table></div>}</section>}
    <section className="client-time-history"><h3>Historique de vos saisies</h3>{loading?<p className="muted">Chargement…</p>:ownEntries.length===0?<p className="muted">Aucune saisie pour le moment.</p>:<div className="table-wrap"><table><thead><tr><th>Date</th><th>Dossier</th><th>Nature</th><th>Durée</th><th>Statut</th></tr></thead><tbody>{ownEntries.map(row=><tr key={row.id}><td>{row.work_date}</td><td>{clientById.get(String(row.client_id))?.raisonSociale||clientById.get(String(row.client_id))?.nom||row.client_id}</td><td>{row.activity}{row.rejection_reason&&<small className="client-time-rejection">Motif : {row.rejection_reason}</small>}</td><td>{minutesLabel(row.duration_minutes)}</td><td><span className={`client-time-status ${row.status}`}>{statusLabel[row.status]||row.status}</span></td></tr>)}</tbody></table></div>}</section>
  </section>;
}
