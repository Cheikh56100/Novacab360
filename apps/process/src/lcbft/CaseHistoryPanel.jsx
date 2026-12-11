import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, Activity, AlertCircle, BookOpenCheck, CalendarClock, CheckCircle2,
  ClipboardList, FileCheck2, Filter, History, RefreshCw, Search, ShieldAlert,
  UserRound, Users, ChevronDown, ChevronUp
} from 'lucide-react';
import { supabase } from '../supabase';

const SOURCES = [
  { id: 'case', label: 'Dossier', icon: ShieldAlert },
  { id: 'questionnaire', label: 'Questionnaire', icon: ClipboardList },
  { id: 'risk', label: 'Évaluation des risques', icon: Activity },
  { id: 'knowledge', label: 'Connaissance client', icon: Users },
  { id: 'diligence', label: 'Diligences', icon: FileCheck2 },
  { id: 'operation', label: 'Opérations sensibles', icon: AlertCircle },
];
const dateTime = value => value ? new Date(value).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : 'Date inconnue';
const dateOnly = value => value ? new Date(`${String(value).slice(0,10)}T12:00:00`).toLocaleDateString('fr-FR') : '—';
const human = value => String(value || '').replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase());
const riskLabel = value => ({ low: 'Faible', moderate: 'Modéré', high: 'Élevé', undetermined: 'Non évalué' }[value] || value || '—');
const statusLabel = value => ({ planned: 'À réaliser', in_progress: 'En cours', completed: 'Réalisée', not_applicable: 'Non applicable', open: 'À analyser', in_review: 'En cours d’analyse', awaiting_info: 'En attente d’informations', closed: 'Clôturé', draft: 'Brouillon', pending_validation: 'En attente de validation', validated: 'Validé', superseded: 'Remplacé', complete: 'Complet', incomplete: 'Incomplet', to_update: 'À actualiser' }[value] || human(value) || '—');

function eventRow(source, row, overrides = {}) {
  return {
    id: `${source}-${row.id}`,
    source,
    at: overrides.at || row.changed_at || row.created_at || row.verified_at,
    actor: overrides.actor || row.actor_name || row.changed_by_name || '',
    actorId: row.actor_user_id || row.changed_by_user_id || row.verified_by_user_id || row.created_by_user_id || row.submitted_by_user_id || '',
    title: overrides.title || '',
    subtitle: overrides.subtitle || '',
    state: overrides.state || '',
    snapshot: overrides.snapshot || null,
    details: overrides.details || '',
  };
}

export default function CaseHistoryPanel({ caseRow, client, session, onBack }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [partial, setPartial] = useState([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [expanded, setExpanded] = useState('');

  async function load(isRefresh = false) {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    setError(''); setPartial([]);
    const requests = [
      ['Dossier', supabase.from('lcbft_case_events').select('*').eq('case_id', caseRow.id).order('created_at', { ascending: false }).limit(200)],
      ['Questionnaire', supabase.from('lcbft_questionnaire_events').select('*').eq('case_id', caseRow.id).order('created_at', { ascending: false }).limit(200)],
      ['Évaluation des risques', supabase.from('lcbft_risk_assessments').select('*').eq('case_id', caseRow.id).order('created_at', { ascending: false }).limit(100)],
      ['Connaissance client · modifications', supabase.from('lcbft_knowledge_history').select('*').eq('case_id', caseRow.id).order('changed_at', { ascending: false }).limit(200)],
      ['Connaissance client · versions', supabase.from('lcbft_knowledge_snapshots').select('*').eq('case_id', caseRow.id).order('created_at', { ascending: false }).limit(100)],
      ['Connaissance client · vérifications', supabase.from('lcbft_knowledge_verifications').select('*').eq('case_id', caseRow.id).order('verified_at', { ascending: false }).limit(200)],
      ['Diligences', supabase.from('lcbft_diligence_history').select('*').eq('case_id', caseRow.id).order('changed_at', { ascending: false }).limit(200)],
      ['Opérations sensibles', supabase.from('lcbft_sensitive_operation_history').select('*').eq('case_id', caseRow.id).order('changed_at', { ascending: false }).limit(200)],
    ];
    try {
      const results = await Promise.all(requests.map(async ([label, request]) => ({ label, ...(await request) })));
      const failed = results.filter(r => r.error);
      setPartial(failed.map(r => r.label));
      const get = label => results.find(r => r.label === label)?.data || [];
      const merged = [];

      get('Dossier').forEach(r => merged.push(eventRow('case', r, {
        title: r.event_type === 'CASE_CREATED' ? 'Dossier LCB-FT créé' : 'Dossier LCB-FT mis à jour',
        subtitle: r.event_type === 'CASE_CREATED' ? 'Ouverture du dossier' : 'Modification des informations générales',
        snapshot: r.after_data ? { status: r.after_data.status, risk_level: r.after_data.risk_level, vigilance_level: r.after_data.vigilance_level } : null,
      })));
      get('Questionnaire').forEach(r => merged.push(eventRow('questionnaire', r, {
        actor: r.actor_name,
        title: ({ CREATED: 'Questionnaire créé', REVISION_STARTED: 'Révision du questionnaire démarrée', ANSWERS_SAVED: 'Réponses du questionnaire enregistrées', SUBMITTED: 'Questionnaire soumis à validation', VALIDATED: 'Questionnaire validé', REJECTED: 'Questionnaire renvoyé en révision', WITHDRAWN: 'Questionnaire retiré' }[r.event_type] || `Questionnaire · ${human(r.event_type)}`),
        subtitle: r.comment || `Événement du questionnaire${r.details?.version_number ? ` · version ${r.details.version_number}` : ''}`,
        details: r.details?.version_number ? `Version ${r.details.version_number}` : '',
      })));
      get('Évaluation des risques').forEach(r => merged.push(eventRow('risk', r, {
        title: 'Évaluation des risques enregistrée',
        subtitle: `Niveau de risque : ${riskLabel(r.risk_level)} · Vigilance : ${statusLabel(r.vigilance_level)}`,
        state: riskLabel(r.risk_level),
        details: r.justification || '',
        snapshot: { risk_level: r.risk_level, vigilance_level: r.vigilance_level, axis_levels: r.axis_levels, factors: r.factors, observations: r.observations },
      })));
      get('Connaissance client · modifications').forEach(r => merged.push(eventRow('knowledge', r, {
        title: r.action === 'created' ? 'Fiche de connaissance client créée' : 'Fiche de connaissance client mise à jour',
        subtitle: 'Modification de la fiche de référence',
        snapshot: r.snapshot ? { next_review_at: r.snapshot.next_review_at } : null,
      })));
      get('Connaissance client · versions').forEach(r => merged.push(eventRow('knowledge', r, {
        title: `Connaissance client · version ${r.version_number}`,
        subtitle: `${r.completeness_pct}% de complétude · ${statusLabel(r.status)}`,
        state: `${r.completeness_pct}%`,
        snapshot: { version_number: r.version_number, status: r.status, completeness_pct: r.completeness_pct, verification_summary: r.verification_summary },
      })));
      get('Connaissance client · vérifications').forEach(r => merged.push(eventRow('knowledge', r, {
        at: r.verified_at,
        title: `Vérification · ${human(r.field_path)}`,
        subtitle: `${statusLabel(r.status)}${r.source ? ` · Source : ${r.source}` : ''}`,
        details: r.notes || '',
        state: statusLabel(r.status),
      })));
      get('Diligences').forEach(r => {
        const s = r.snapshot || {};
        merged.push(eventRow('diligence', r, {
          title: `${r.action === 'created' ? 'Diligence créée' : 'Diligence modifiée'} · ${s.title || 'Contrôle'}`,
          subtitle: `${statusLabel(s.status)}${s.assigned_to ? ` · Responsable : ${s.assigned_to}` : ''}${s.due_date ? ` · Échéance : ${dateOnly(s.due_date)}` : ''}`,
          state: statusLabel(s.status),
          snapshot: { title: s.title, category: s.category, status: s.status, priority: s.priority, assigned_to: s.assigned_to, due_date: s.due_date, evidence_note: s.evidence_note },
        }));
      });
      get('Opérations sensibles').forEach(r => {
        const s = r.snapshot || {};
        // Le registre transversal ne reproduit pas les faits détaillés ni les notes d'analyse des événements sensibles.
        merged.push(eventRow('operation', r, {
          title: `${r.action === 'created' ? 'Événement atypique enregistré' : 'Suivi d’événement modifié'}${s.reference ? ` · Réf. ${s.reference}` : ''}`,
          subtitle: `${human(s.operation_type || 'Événement')}${s.status ? ` · ${statusLabel(s.status)}` : ''}${s.follow_up_date ? ` · Suivi : ${dateOnly(s.follow_up_date)}` : ''}`,
          state: statusLabel(s.status),
          snapshot: { event_date: s.event_date, operation_type: s.operation_type, status: s.status, conclusion: s.conclusion, assigned_to: s.assigned_to, follow_up_date: s.follow_up_date },
        }));
      });
      merged.sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0));
      setEvents(merged);
      if (failed.length === requests.length) setError('Aucune source d’historique n’est accessible. Vérifiez les migrations et les droits de lecture Supabase.');
    } catch (e) {
      setError(e.message || 'Impossible de charger l’historique du dossier.');
    } finally { setLoading(false); setRefreshing(false); }
  }

  useEffect(() => { load(); }, [caseRow.id]);
  const counts = useMemo(() => Object.fromEntries(SOURCES.map(s => [s.id, events.filter(e => e.source === s.id).length])), [events]);
  const filtered = useMemo(() => events.filter(e => {
    const matchesSource = filter === 'all' || e.source === filter;
    const haystack = `${e.title} ${e.subtitle} ${e.actor} ${e.details}`.toLowerCase();
    return matchesSource && haystack.includes(query.toLowerCase());
  }), [events, filter, query]);
  const todayCount = events.filter(e => e.at && new Date(e.at).toDateString() === new Date().toDateString()).length;
  const latest = events[0];

  return <div className="ch-panel">
    <header className="ch-hero">
      <div className="ch-hero-copy"><span className="ch-eyebrow">TRAÇABILITÉ · DOSSIER LCB-FT</span><h3><History size={21}/> Historique du dossier</h3><p>{client.nom} · retrouver les étapes, validations et modifications du dossier dans un journal chronologique unique.</p></div>
      <div className="ch-hero-actions"><button className="secondary-button" onClick={onBack}><ArrowLeft size={14}/> Retour au dossier</button><button className="primary-button" onClick={() => load(true)} disabled={loading || refreshing}><RefreshCw size={14} className={refreshing ? 'spin' : ''}/> Actualiser</button></div>
    </header>
    <div className="ch-info"><BookOpenCheck size={17}/><p>Cette vue rassemble les traces déjà enregistrées par les différents modules. Les journaux techniques restent en lecture seule ; aucune donnée historique n’est modifiée ici.</p></div>
    {error && <div className="lcbft-error"><AlertCircle size={15}/>{error}</div>}
    {partial.length > 0 && <div className="ch-partial"><AlertCircle size={15}/><span>Sources temporairement indisponibles : {partial.join(', ')}. Les autres événements restent consultables.</span></div>}
    {loading ? <div className="ch-loading"><RefreshCw size={18} className="spin"/> Chargement de la chronologie…</div> : <>
      <div className="ch-stats">
        <div><span>Événements tracés</span><strong>{events.length}</strong><small>Toutes rubriques confondues</small></div>
        <div><span>Événements aujourd’hui</span><strong>{todayCount}</strong><small>Activité du jour</small></div>
        <div><span>Dernière activité</span><strong>{latest ? dateOnly(latest.at) : '—'}</strong><small>{latest ? latest.title : 'Aucune trace disponible'}</small></div>
      </div>
      <section className="ch-toolbar">
        <div className="ch-toolbar-title"><div><span className="ch-eyebrow">CONSULTATION</span><h4>Journal chronologique</h4><p>Les événements les plus récents apparaissent en premier.</p></div><span className="ch-total">{filtered.length} / {events.length}</span></div>
        <div className="ch-controls"><label className="ch-search"><Search size={15}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Rechercher dans l’historique…"/></label><label className="ch-filter"><Filter size={14}/><select value={filter} onChange={e => setFilter(e.target.value)}><option value="all">Toutes les rubriques</option>{SOURCES.map(s => <option key={s.id} value={s.id}>{s.label} ({counts[s.id] || 0})</option>)}</select></label></div>
      </section>
      <section className="ch-timeline">
        {filtered.length === 0 ? <div className="ch-empty"><History size={25}/><strong>{events.length ? 'Aucun résultat' : 'Aucun événement historisé'}</strong><span>{events.length ? 'Modifiez votre recherche ou le filtre sélectionné.' : 'Les événements apparaîtront ici au fur et à mesure de l’utilisation des modules LCB-FT.'}</span></div> : filtered.map((event, index) => {
          const source = SOURCES.find(s => s.id === event.source) || SOURCES[0];
          const Icon = source.icon;
          const isOpen = expanded === event.id;
          return <article className="ch-event" key={event.id}>
            <div className="ch-event-rail"><span className={`ch-event-icon ${event.source}`}><Icon size={15}/></span>{index < filtered.length - 1 && <i/>}</div>
            <div className="ch-event-card">
              <div className="ch-event-top"><span className={`ch-source ${event.source}`}>{source.label}</span><time><CalendarClock size={12}/>{dateTime(event.at)}</time></div>
              <div className="ch-event-main"><div><h5>{event.title}</h5><p>{event.subtitle}</p></div>{event.state && <span className="ch-state">{event.state}</span>}</div>
              <div className="ch-event-foot"><span><UserRound size={12}/>{event.actor || (event.actorId === session?.user?.id ? 'Vous' : 'Membre du cabinet')}</span>{event.details && <span className="ch-has-detail">Détail disponible</span>}{event.snapshot && <button onClick={() => setExpanded(isOpen ? '' : event.id)} aria-expanded={isOpen}>{isOpen ? 'Masquer' : 'Détails'} {isOpen ? <ChevronUp size={13}/> : <ChevronDown size={13}/>}</button>}</div>
              {isOpen && event.snapshot && <div className="ch-event-details">{Object.entries(event.snapshot).filter(([,v]) => v !== null && v !== undefined && v !== '' && !Array.isArray(v) && typeof v !== 'object').map(([key, value]) => <div key={key}><span>{human(key)}</span><strong>{key.endsWith('_date') ? dateOnly(value) : key === 'risk_level' ? riskLabel(value) : key === 'status' || key === 'conclusion' || key === 'vigilance_level' ? statusLabel(value) : String(value)}</strong></div>)}{event.details && <p>{event.details}</p>}</div>}
            </div>
          </article>;
        })}
      </section>
      <footer className="ch-footer"><ShieldAlert size={14}/><span>La chronologie restitue les traces disponibles dans les modules. Elle ne remplace pas les pièces justificatives ni les validations formelles prévues dans chaque rubrique.</span></footer>
    </>}
  </div>;
}
