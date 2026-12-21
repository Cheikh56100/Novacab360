import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { supabase } from './supabase';
import './missions.css';
import '../../../packages/ui/src/novacab-app/distribution.css';

export function formatDate(value) {
  if (!value) return '—';
  const d = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  return Number.isNaN(d.getTime()) ? '—' : new Intl.DateTimeFormat('fr-FR').format(d);
}
export function formatDateTime(value) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(d);
}

export function PageHeading({ eyebrow, title, description, action }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

export function Stat({ icon: Icon, label, value, detail, tone = 'blue', onClick, active }) {
  const Tag = onClick ? 'button' : 'div';
  return <Tag className={`stat-card ${onClick ? 'stat-card-clickable' : ''} ${active ? 'mi-stat-active' : ''}`} onClick={onClick}>
    <div className={`stat-icon ${tone}`}><Icon size={17} /></div>
    <span className="stat-label">{label}</span>
    <strong className="stat-value">{value}</strong>
    <span className="stat-delta">{detail}</span>
  </Tag>;
}

export function Feedback({ error, notice }) {
  return <>
    {error && <div className="inline-error"><AlertTriangle size={16} />{error}</div>}
    {notice && <div className="success-message"><CheckCircle2 size={15} />{notice}</div>}
  </>;
}

export function Empty({ icon: Icon, title, text }) {
  return <div className="attention-empty"><div className="empty-icon"><Icon size={19} /></div><strong>{title}</strong>{text && <span>{text}</span>}</div>;
}

/** Chargement d'une table Supabase (RLS appliquée côté serveur). */
export function useTable(table, order = { col: 'created_at', ascending: false }, limit = 5000) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const col = order.col, ascending = order.ascending !== false, nullsFirst = Boolean(order.nullsFirst);
  const reload = useCallback(async () => {
    if (!supabase) { setError('Connexion Supabase indisponible.'); setLoading(false); return; }
    setLoading(true); setError('');
    const { data, error: e } = await supabase.from(table).select('*').order(col, { ascending, nullsFirst }).limit(limit);
    if (e) setError(`Chargement impossible (${table}). Vérifiez que la migration « Autres missions » a été exécutée : ${e.message}`);
    else setRows(data || []);
    setLoading(false);
  }, [table, col, ascending, nullsFirst, limit]);
  useEffect(() => { reload(); }, [reload]);
  return { rows, setRows, loading, error, reload };
}

export function useNames(clients, teamMembers) {
  return useMemo(() => {
    const c = new Map(clients.map(x => [String(x.id), x.nom || x.raison_sociale || 'Client sans nom']));
    const t = new Map(teamMembers.map(x => [String(x.id), x.nom]));
    return {
      clientName: id => c.get(String(id)) || 'Client non disponible',
      memberName: id => (id ? t.get(String(id)) : null) || 'Non affecté',
    };
  }, [clients, teamMembers]);
}

export const activeClients = clients => clients.filter(c => !c.isArchived).slice().sort((a, b) => String(a.nom || '').localeCompare(String(b.nom || ''), 'fr'));
export const norm = v => String(v ?? '').toLocaleLowerCase('fr');
export const newId = () => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

export function ClientSelect({ clients, value, onChange, required = true, disabled = false, label = 'Client / dossier', className = '' }) {
  return <label className={className}>{label}
    <select required={required} disabled={disabled} value={value} onChange={e => onChange(e.target.value)}>
      <option value="">Sélectionner un client</option>
      {activeClients(clients).map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
    </select>
  </label>;
}
export function MemberSelect({ teamMembers, value, onChange, required = false, label, emptyLabel = 'Non désigné', className = '' }) {
  return <label className={className}>{label}
    <select required={required} value={value || ''} onChange={e => onChange(e.target.value)}>
      <option value="">{required ? 'Sélectionner' : emptyLabel}</option>
      {teamMembers.map(t => <option key={t.id} value={t.id}>{t.nom}</option>)}
    </select>
  </label>;
}
