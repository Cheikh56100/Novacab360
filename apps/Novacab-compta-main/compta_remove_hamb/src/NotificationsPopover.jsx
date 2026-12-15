import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Check, CheckCheck, Clock3, LoaderCircle, RefreshCw, X } from 'lucide-react';
import './notifications.css';

function formatWhen(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(date);
}

function notificationLabel(type) {
  return ({ followup: 'Relance de tâche', task: 'Tâche', mission: 'Mission', document: 'Document', admin: 'Administration' })[type] || 'Notification';
}

export default function NotificationsPopover({ supabase, userId, onOpenAction, visibleClientIds }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const rootRef = useRef(null);
  const visibleIdSet = useMemo(() => visibleClientIds == null ? null : new Set(visibleClientIds.map(String)), [visibleClientIds]);
  const visibleRows = useMemo(() => visibleIdSet ? rows.filter(row => !row.client_id || visibleIdSet.has(String(row.client_id))) : rows, [rows, visibleIdSet]);
  const unread = visibleRows.filter(row => !row.lu && !row.read_at).length;

  const load = useCallback(async (quiet = false) => {
    if (!supabase || !userId) { setRows([]); return; }
    if (!quiet) setLoading(true);
    try {
      const { data, error: queryError } = await supabase
        .from('notifications')
        .select('id,user_id,portefeuille_id,client_id,client_nom,type,title,message,action,lu,read_at,created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);
      if (queryError) throw queryError;
      setRows(data || []);
      setError('');
    } catch (e) {
      setError(e?.message || 'Impossible de charger les notifications.');
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [supabase, userId]);

  useEffect(() => { if (open) load(); }, [open, load]);

  useEffect(() => {
    if (!userId || !supabase) return undefined;
    const channel = supabase.channel(`novacab-notifications-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, () => load(true))
      .subscribe();
    const refresh = window.setInterval(() => load(true), 60000);
    return () => { window.clearInterval(refresh); supabase.removeChannel(channel); };
  }, [supabase, userId, load]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = event => { if (!rootRef.current?.contains(event.target)) setOpen(false); };
    const onKey = event => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onPointer); document.removeEventListener('keydown', onKey); };
  }, [open]);

  async function markRead(row) {
    if (!row || row.lu || row.read_at) return;
    setBusyId(String(row.id));
    const now = new Date().toISOString();
    try {
      const { error: updateError } = await supabase.from('notifications').update({ lu: true, read_at: now }).eq('id', row.id).eq('user_id', userId);
      if (updateError) throw updateError;
      setRows(current => current.map(item => item.id === row.id ? { ...item, lu: true, read_at: now } : item));
    } catch (e) { setError(e?.message || 'Impossible de marquer cette notification comme lue.'); }
    finally { setBusyId(''); }
  }

  async function markAllRead() {
    if (!unread || !supabase) return;
    setBusyId('all');
    const now = new Date().toISOString();
    try {
      const visibleUnreadIds = visibleRows.filter(row => !row.lu && !row.read_at).map(row => row.id);
      if (!visibleUnreadIds.length) return;
      const { error: updateError } = await supabase.from('notifications').update({ lu: true, read_at: now }).eq('user_id', userId).in('id', visibleUnreadIds);
      if (updateError) throw updateError;
      setRows(current => current.map(item => visibleUnreadIds.includes(item.id) ? ({ ...item, lu: true, read_at: item.read_at || now }) : item));
    } catch (e) { setError(e?.message || 'Impossible de marquer les notifications comme lues.'); }
    finally { setBusyId(''); }
  }

  async function activate(row) {
    await markRead(row);
    if (row.action && onOpenAction) { onOpenAction(row); setOpen(false); }
  }

  return <div className="notification-anchor" ref={rootRef}>
    <button type="button" className={`suite-icon-button notification-bell ${open ? 'is-open' : ''}`} title="Notifications" aria-label={`Notifications${unread ? `, ${unread} non lue(s)` : ''}`} aria-expanded={open} onClick={() => setOpen(value => !value)}>
      <Bell size={18}/>{unread > 0 && <span className="notification-count">{unread > 99 ? '99+' : unread}</span>}
    </button>
    {open && <section className="notification-popover" role="dialog" aria-label="Centre de notifications">
      <header className="notification-popover-head">
        <div><strong>Notifications</strong><span>{unread} non lue(s)</span></div>
        <div className="notification-head-actions">
          <button type="button" title="Actualiser" aria-label="Actualiser" onClick={() => load()} disabled={loading}><RefreshCw size={15}/></button>
          <button type="button" title="Fermer" aria-label="Fermer" onClick={() => setOpen(false)}><X size={17}/></button>
        </div>
      </header>
      {unread > 0 && <button type="button" className="notification-mark-all" onClick={markAllRead} disabled={busyId === 'all'}><CheckCheck size={14}/>{busyId === 'all' ? 'Mise à jour…' : 'Tout marquer comme lu'}</button>}
      {error && <div className="notification-error">{error}</div>}
      <div className="notification-list">
        {loading && rows.length === 0 ? <div className="notification-empty"><LoaderCircle size={18} className="notification-spin"/>Chargement des notifications…</div>
          : rows.length === 0 ? <div className="notification-empty"><Bell size={21}/><strong>Aucune notification</strong><span>Les notifications qui vous sont adressées apparaîtront ici.</span></div>
          : visibleRows.map(row => {
            const isUnread = !row.lu && !row.read_at;
            return <button type="button" key={row.id} className={`notification-item ${isUnread ? 'unread' : ''}`} onClick={() => activate(row)}>
              <span className={`notification-status ${isUnread ? 'new' : ''}`}>{busyId === String(row.id) ? <LoaderCircle size={14} className="notification-spin"/> : isUnread ? <span/> : <Check size={13}/>}</span>
              <span className="notification-copy"><span className="notification-type">{notificationLabel(row.type)}</span><strong>{row.title || 'Notification'}</strong><span className="notification-message">{row.message || row.client_nom || 'Une nouvelle information est disponible.'}</span><small><Clock3 size={12}/>{formatWhen(row.created_at)}{row.client_nom ? ` · ${row.client_nom}` : ''}</small></span>
            </button>;
          })}
      </div>
      <footer className="notification-popover-foot">Les notifications sont personnelles et liées à votre compte.</footer>
    </section>}
  </div>;
}
