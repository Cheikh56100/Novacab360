import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BellRing, CheckCircle2, Megaphone, Plus, RefreshCw, X, CalendarClock, LoaderCircle, Pencil, Eye } from 'lucide-react';
import './pops.css';

const fmt = value => value ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '';
const categories = ['Information', 'Échéance', 'Vigilance', 'Procédure', 'Urgence'];
const categoryKey = value => ({ Information: 'information', 'Échéance': 'echeance', Vigilance: 'vigilance', Procédure: 'procedure', Urgence: 'urgence' })[value] || 'information';
const priorityLabel = value => value === 'urgent' ? 'Urgente' : value === 'important' ? 'Importante' : 'Normale';

const dismissalStorageKey = userId => `novacab-pops-dismissed:${String(userId || '')}`;
function readLocalDismissals(userId) {
  try { return new Set(JSON.parse(window.localStorage.getItem(dismissalStorageKey(userId)) || '[]').map(String)); }
  catch { return new Set(); }
}
function writeLocalDismissals(userId, ids) {
  try { window.localStorage.setItem(dismissalStorageKey(userId), JSON.stringify([...ids].map(String))); }
  catch { /* local storage can be disabled; Supabase remains the durable source */ }
}

export default function PopsCenter({ supabase, userId }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState([]);
  const [acks, setAcks] = useState([]);
  const [dismissed, setDismissed] = useState(() => readLocalDismissals(userId));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [busy, setBusy] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState('Information');
  const [priority, setPriority] = useState('normal');
  const [expires, setExpires] = useState('');
  const [requiresAck, setRequiresAck] = useState(false);

  const load = useCallback(async (quiet = false) => {
    if (!supabase || !userId) return;
    if (!quiet) setLoading(true);
    try {
      const now = new Date().toISOString();
      const { data, error: queryError } = await supabase.from('novacab_pops')
        .select('id,title,message,category,priority,expires_at,requires_ack,author_id,created_at,updated_at')
        .or(`expires_at.is.null,expires_at.gt.${now}`).order('created_at', { ascending: false }).limit(100);
      if (queryError) throw queryError;
      const activeRows = data || [];
      setRows(activeRows);
      const ids = activeRows.map(row => row.id);
      if (ids.length) {
        const { data: ackData, error: ackError } = await supabase.from('novacab_pop_acknowledgements').select('pop_id,user_id,acknowledged_at').in('pop_id', ids);
        if (ackError) throw ackError;
        setAcks(ackData || []);
      } else setAcks([]);
      const { data: dismissalData, error: dismissalError } = await supabase.from('novacab_pop_dismissals').select('pop_id').eq('user_id', userId);
      if (dismissalError) throw dismissalError;
      const serverDismissals = new Set((dismissalData || []).map(item => String(item.pop_id)));
      const localDismissals = readLocalDismissals(userId);
      const mergedDismissals = new Set([...serverDismissals, ...localDismissals]);
      setDismissed(mergedDismissals);
      writeLocalDismissals(userId, mergedDismissals);
      setError('');
    } catch (e) {
      setError(e?.message || 'Impossible de charger les POP. Vérifiez que la migration POP est appliquée.');
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [supabase, userId]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!supabase || !userId) return undefined;
    const channel = supabase.channel(`novacab-pops-user-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'novacab_pops' }, () => load(true))
      .subscribe();
    const refresh = window.setInterval(() => load(true), 60000);
    return () => { window.clearInterval(refresh); supabase.removeChannel(channel); };
  }, [supabase, userId, load]);

  const myAcks = useMemo(() => new Set(acks.filter(item => String(item.user_id) === String(userId)).map(item => String(item.pop_id))), [acks, userId]);
  const acked = useMemo(() => new Map(rows.map(row => [String(row.id), acks.filter(item => String(item.pop_id) === String(row.id)).length])), [rows, acks]);
  const promptRow = rows.find(row => !dismissed.has(String(row.id)));

  function resetForm() {
    setTitle(''); setMessage(''); setCategory('Information'); setPriority('normal'); setExpires(''); setRequiresAck(false); setEditingId('');
  }
  function edit(row) {
    setEditingId(String(row.id)); setTitle(row.title || ''); setMessage(row.message || ''); setCategory(row.category || 'Information'); setPriority(row.priority || 'normal');
    setExpires(row.expires_at ? new Date(row.expires_at).toISOString().slice(0, 10) : ''); setRequiresAck(Boolean(row.requires_ack)); setCreating(true);
  }
  async function savePop(event) {
    event.preventDefault();
    if (!title.trim() || !message.trim()) return;
    setBusy(editingId ? `edit-${editingId}` : 'publish');
    const payload = { title: title.trim(), message: message.trim(), category, priority, expires_at: expires ? new Date(`${expires}T23:59:59`).toISOString() : null, requires_ack: requiresAck, updated_at: new Date().toISOString() };
    try {
      const result = editingId
        ? await supabase.from('novacab_pops').update(payload).eq('id', editingId).eq('author_id', userId)
        : await supabase.from('novacab_pops').insert({ ...payload, author_id: userId });
      if (result.error) throw result.error;
      resetForm(); setCreating(false); await load();
    } catch (e) { setError(e?.message || (editingId ? 'La modification a échoué.' : 'La publication a échoué.')); }
    finally { setBusy(''); }
  }
  async function dismiss(row) {
    if (!row || dismissed.has(String(row.id))) return;
    setBusy(`dismiss-${row.id}`);
    const nextDismissed = new Set([...dismissed, String(row.id)]);
    // Persist immediately in this browser, then synchronize to Supabase for cross-device persistence.
    setDismissed(nextDismissed);
    writeLocalDismissals(userId, nextDismissed);
    try {
      const { error: dismissalError } = await supabase.from('novacab_pop_dismissals').upsert({ pop_id: row.id, user_id: userId }, { onConflict: 'pop_id,user_id' });
      if (dismissalError) throw dismissalError;
    } catch (e) { setError(`POP fermée sur cet appareil, mais synchronisation indisponible : ${e?.message || 'erreur inconnue'}. Appliquez la migration de fermeture POP pour la conserver sur tous les appareils.`); }
    finally { setBusy(''); }
  }
  async function acknowledge(row) {
    if (myAcks.has(String(row.id))) return;
    setBusy(String(row.id));
    try {
      const { error: ackError } = await supabase.from('novacab_pop_acknowledgements').insert({ pop_id: row.id, user_id: userId });
      if (ackError && ackError.code !== '23505') throw ackError;
      await load(true);
    } catch (e) { setError(e?.message || 'Impossible de confirmer la prise de connaissance.'); }
    finally { setBusy(''); }
  }

  const renderCard = row => <article key={row.id} className={`pops-card category-${categoryKey(row.category)} priority-${row.priority || 'normal'}`} data-category={categoryKey(row.category)}>
    <div className="pops-card-top"><span className={`pops-category category-${categoryKey(row.category)}`}>{row.category || 'Information'}</span><span className={`pops-priority priority-${row.priority || 'normal'}`}>{priorityLabel(row.priority)}</span></div>
    <h3>{row.title}</h3><p>{row.message}</p>
    <small className="pops-meta">Publié le {fmt(row.created_at)}{row.expires_at && <> · <CalendarClock size={12}/> expire le {fmt(row.expires_at)}</>}</small>
    {String(row.author_id) === String(userId) && <div className="pops-author-actions"><button type="button" onClick={() => edit(row)}><Pencil size={13}/> Modifier mon POP</button></div>}
    {row.requires_ack && <div className="pops-ack-row"><span>{acked.get(String(row.id)) || 0} prise(s) de connaissance</span><button type="button" disabled={myAcks.has(String(row.id)) || busy === String(row.id)} onClick={() => acknowledge(row)}>{myAcks.has(String(row.id)) ? <><CheckCircle2 size={14}/> Pris en compte</> : busy === String(row.id) ? 'Enregistrement…' : 'J’ai pris connaissance'}</button></div>}
  </article>;

  return <div className="pops-anchor">
    <button className={`pops-launch ${open ? 'active' : ''}`} type="button" title="Informations importantes du cabinet (POP)" aria-label="Informations importantes du cabinet (POP)" onClick={() => { setOpen(value => !value); if (!open) load(); }}><Megaphone size={18}/><span>Infos cabinet</span>{rows.length > 0 && <i>{rows.length > 99 ? '99+' : rows.length}</i>}</button>
    {promptRow && <div className="pops-notice-backdrop" role="presentation"><section className={`pops-notice priority-${promptRow.priority || 'normal'}`} role="alertdialog" aria-modal="true" aria-labelledby={`pops-notice-title-${promptRow.id}`}>
      <header className="pops-notice-head"><span><Megaphone size={19}/> Information du cabinet</span><button type="button" title="Fermer" aria-label="Fermer cette POP" disabled={busy === `dismiss-${promptRow.id}`} onClick={() => dismiss(promptRow)}><X size={18}/></button></header>
      <div className="pops-notice-content"><div className="pops-card-top"><span className={`pops-category category-${categoryKey(promptRow.category)}`}>{promptRow.category || 'Information'}</span><span className={`pops-priority priority-${promptRow.priority || 'normal'}`}>{priorityLabel(promptRow.priority)}</span></div><h2 id={`pops-notice-title-${promptRow.id}`}>{promptRow.title}</h2><p>{promptRow.message}</p><small className="pops-meta">Publié le {fmt(promptRow.created_at)}{promptRow.expires_at && <> · expire le {fmt(promptRow.expires_at)}</>}</small>
      {promptRow.requires_ack && <div className="pops-ack-row"><span>{acked.get(String(promptRow.id)) || 0} prise(s) de connaissance</span><button type="button" disabled={myAcks.has(String(promptRow.id)) || busy === String(promptRow.id)} onClick={() => acknowledge(promptRow)}>{myAcks.has(String(promptRow.id)) ? <><CheckCircle2 size={14}/> Pris en compte</> : busy === String(promptRow.id) ? 'Enregistrement…' : 'J’ai pris connaissance'}</button></div>}
      <div className="pops-notice-actions"><button type="button" className="pops-notice-secondary" onClick={async () => { await dismiss(promptRow); setOpen(true); }}>Voir toutes les POP <Eye size={14}/></button><button type="button" className="pops-notice-close" disabled={busy === `dismiss-${promptRow.id}`} onClick={() => dismiss(promptRow)}>Fermer <X size={14}/></button></div></div>
    </section></div>}
    {open && <section className="pops-panel" role="dialog" aria-label="Informations importantes"><header className="pops-head"><div><strong><Megaphone size={17}/> Informations du cabinet</strong><small>Annonces et consignes partagées dans Novacab</small></div><div><button type="button" title="Actualiser" onClick={() => load()} disabled={loading}><RefreshCw size={15}/></button><button type="button" title="Fermer" onClick={() => setOpen(false)}><X size={17}/></button></div></header>
      <div className="pops-toolbar"><span><strong>{rows.length}</strong> annonce(s) active(s)</span><button type="button" onClick={() => { if (creating) resetForm(); setCreating(value => !value); }}><Plus size={15}/>{creating ? 'Annuler' : 'Nouvelle annonce'}</button></div>
      {creating && <form className="pops-form" onSubmit={savePop}><label>Titre<input required maxLength={140} value={title} onChange={event => setTitle(event.target.value)} placeholder="Ex. Acompte à déclarer avant le 15 décembre"/></label><label>Message<textarea required rows={3} value={message} onChange={event => setMessage(event.target.value)} placeholder="Précisez l'information et les actions attendues…"/></label><div className="pops-form-grid"><label>Catégorie<select value={category} onChange={event => setCategory(event.target.value)}>{categories.map(item => <option key={item}>{item}</option>)}</select></label><label>Importance<select value={priority} onChange={event => setPriority(event.target.value)}><option value="normal">Normale</option><option value="important">Importante</option><option value="urgent">Urgente</option></select></label><label>Expire le<input type="date" value={expires} onChange={event => setExpires(event.target.value)} min={new Date().toISOString().slice(0, 10)}/></label></div><label className="pops-check"><input type="checkbox" checked={requiresAck} onChange={event => setRequiresAck(event.target.checked)}/> Demander une prise de connaissance</label><button className="pops-submit" type="submit" disabled={busy === 'publish' || busy === `edit-${editingId}` || !title.trim() || !message.trim()}>{busy === 'publish' || busy === `edit-${editingId}` ? 'Enregistrement…' : editingId ? 'Enregistrer les modifications' : 'Publier pour tous les collaborateurs'}</button></form>}
      {error && <div className="pops-error">{error}</div>}<div className="pops-list">{loading && rows.length === 0 ? <div className="pops-empty"><LoaderCircle size={17}/>Chargement…</div> : rows.length === 0 ? <div className="pops-empty"><BellRing size={23}/><strong>Aucune POP active</strong><span>Publiez une information pour la partager avec tous les collaborateurs.</span></div> : rows.map(renderCard)}</div><footer className="pops-foot">Les POP sont communes à Novacab Process et Novacab Compta. La fermeture d'une fenêtre ne supprime pas l'annonce.</footer></section>}
  </div>;
}
