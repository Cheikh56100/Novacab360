import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { History, RefreshCw, Users } from 'lucide-react';
import { supabase } from '../supabase';
import { activeTeamMembers } from '../assignments/access';

const SLOTS = [
  { key: 'collaborateur_id', name: 'collab', label: 'Collaborateur responsable' },
  { key: 'collaborateurAssistant_id', name: 'collaborateurAssistant', label: 'Collaborateur assistant' },
  { key: 'chefMission_id', name: 'chefMission', label: 'Chef de mission' },
  { key: 'directeurMission_id', name: 'directeurMission', label: 'Directeur de mission' },
];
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
      const [clientResult, teamResult, historyResult] = await Promise.all([
        supabase.from('clients').select('id,data,portefeuille_id').eq('id', client.id).single(),
        supabase.from('team').select('id,nom,role,statut,portefeuille_id').eq('portefeuille_id', portfolioId).order('nom'),
        supabase.from('pilotage_client_assignment_history').select('id,assignment_key,previous_member_name,new_member_name,changed_by_name,changed_at').eq('portefeuille_id', portfolioId).eq('client_id', String(client.id)).order('changed_at', { ascending: false }).limit(50),
      ]);
      if (clientResult.error) throw clientResult.error;
      if (teamResult.error) throw teamResult.error;
      if (clientResult.data?.portefeuille_id && String(clientResult.data.portefeuille_id) !== portfolioId) throw new Error('Ce dossier ne relève pas du portefeuille actif.');
      const data = clientResult.data?.data && typeof clientResult.data.data === 'object' ? clientResult.data.data : {};
      const active = activeTeamMembers(teamResult.data || [], portfolioId).filter(person => !['expert','directeur_mission','directeur_de_mission'].includes(text(person.role).toLowerCase().replace(/[ -]+/g,'_'))).sort((a,b)=>text(a.nom).localeCompare(text(b.nom),'fr',{sensitivity:'base'}));
      setTeam(active);
      setAssignments(Object.fromEntries(SLOTS.map(slot => [slot.key, text(data[slot.key] ?? data[slot.key.replace('_id','Id')])] )));
      if (historyResult.error) {
        if (historyResult.error.code !== '42P01' && historyResult.error.code !== 'PGRST205') throw historyResult.error;
        setHistory([]);
      } else setHistory(historyResult.data || []);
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
