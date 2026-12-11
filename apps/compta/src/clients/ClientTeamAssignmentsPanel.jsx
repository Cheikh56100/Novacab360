import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { History, RefreshCw, Users } from 'lucide-react';
import { supabase } from '../supabase';
import { activeTeamMembers } from '../assignments/access';
import { loadClientAssignmentHistory, loadClientTeamAssignments } from '@novacab/clients/clientReferenceRepository';
import { CLIENT_ASSIGNMENT_SLOTS } from '@novacab/clients/clientReference';

const SLOTS = CLIENT_ASSIGNMENT_SLOTS.map(slot => ({ key: slot.key, name: slot.nameKey, label: slot.label }));
const text = value => String(value ?? '').trim();

export default function ClientTeamAssignmentsPanel({ client, member }) {
  const portfolioId = String(member?.portefeuilleId || client?.portefeuilleId || '');
  const [team, setTeam] = useState([]);
  const [assignments, setAssignments] = useState({});
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const people = useMemo(() => new Map(team.map(person => [String(person.id), person])), [team]);

  const load = useCallback(async () => {
    if (!supabase || !client?.id || !portfolioId) { setLoading(false); return; }
    setLoading(true); setError('');
    try {
      const [assignmentResult, teamResult, historyRows] = await Promise.all([
        loadClientTeamAssignments(supabase, client.id, portfolioId),
        supabase.from('team').select('id,nom,role,statut,portefeuille_id').eq('portefeuille_id', portfolioId).order('nom'),
        loadClientAssignmentHistory(supabase, client.id, portfolioId, 50),
      ]);
      if (teamResult.error) throw teamResult.error;
      const active = activeTeamMembers(teamResult.data || [], portfolioId).filter(person => !['expert','directeur_mission','directeur_de_mission'].includes(text(person.role).toLowerCase().replace(/[ -]+/g,'_'))).sort((a,b)=>text(a.nom).localeCompare(text(b.nom),'fr',{sensitivity:'base'}));
      setTeam(active);
      setAssignments(Object.fromEntries(SLOTS.map(slot => [slot.key, assignmentResult[slot.key]?.memberId || ''])));
      setHistory(historyRows);
    } catch (e) { setError(e.message || 'Chargement des affectations impossible.'); }
    finally { setLoading(false); }
  }, [client?.id, portfolioId]);

  useEffect(() => { load(); }, [load]);

  return <section className="client-team-assignments">
    <div className="client-team-panel-head"><div><h2><Users size={18}/> Équipe affectée au dossier</h2><p>Les affectations sont consultables ici. Toute modification doit désormais passer par l’onglet Transitions, avec passation obligatoire, confirmation du repreneur et validation selon la sensibilité du transfert.</p></div><button type="button" className="secondary-button" onClick={load} disabled={loading}><RefreshCw size={14}/> Actualiser</button></div>
    {error && <div className="client-flash error">{error}</div>}
    {loading ? <p className="profile-empty">Chargement de l’équipe…</p> : <div className="client-team-slots">{SLOTS.map(slot => {
      const currentId = assignments[slot.key] || '';
      const current = people.get(currentId);
      return <div className="client-team-slot" key={slot.key}><div className="client-team-slot-copy"><strong>{slot.label}</strong><span>{current?.nom || (currentId ? 'Collaborateur non actif ou non répertorié' : 'Aucun collaborateur affecté')}</span></div><span className="client-team-assignment-readonly">{currentId ? 'Affectation actuelle' : 'Non affecté'}</span></div>;
    })}</div>}
    <div className="client-team-history"><h3><History size={16}/> Historique des affectations</h3>{history.length===0?<p className="profile-empty">Aucun changement enregistré.</p>:history.map(row=><div className="client-team-history-row" key={row.id}><span><strong>{row.assignment_key==='collaborateur_id'?'Collaborateur responsable':row.assignment_key==='collaborateurAssistant_id'?'Collaborateur assistant':row.assignment_key==='chefMission_id'?'Chef de mission':'Directeur de mission'}</strong><small>{row.previous_member_name||'Aucun'} → {row.new_member_name||'Aucun'}</small></span><span><small>{row.changed_by_name||'Utilisateur'}</small><small>{row.changed_at?new Date(row.changed_at).toLocaleString('fr-FR'):'—'}</small></span></div>)}</div>
  </section>;
}
