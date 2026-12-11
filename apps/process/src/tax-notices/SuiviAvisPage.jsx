import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CalendarDays, CheckCircle2, FileJson, FileUp, RefreshCw, Search, X, LoaderCircle, Cloud, Bell } from 'lucide-react';
import { fingerprintTaxNoticeExport, matchTaxNoticeClients, parseTaxNoticeExport, summarizeTaxNotices } from '@novacab/tax-notices';
import { supabase } from '../supabase';
import './suivi-avis.css';

const euro = value => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(Number(value || 0));
const dateLabel = value => value || 'Date non précisée';

export default function SuiviAvisPage({ workspace, session }) {
  const [data, setData] = useState(null);
  const [lastImport, setLastImport] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [taxFilter, setTaxFilter] = useState('all');
  const [selectedSiren, setSelectedSiren] = useState(null);
  const [liveNotice, setLiveNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef(null);
  const clients = workspace?.clients || [];
  const member = workspace?.member;
  const portefeuilleId = member?.portefeuilleId || member?.portefeuille_id || null;
  const userId = session?.user?.id || workspace?.user?.id || null;

  const loadImport = useCallback(async importId => {
    if (!supabase || !portefeuilleId) throw new Error('Connexion Supabase ou portefeuille indisponible.');
    let headerQuery = supabase.from('novacab_tax_notice_imports')
      .select('id,campaign_year,source_generated_at,dossier_count,saved_count,ignored_count,created_at,created_by')
      .eq('portefeuille_id', String(portefeuilleId));
    if (importId) headerQuery = headerQuery.eq('id', importId);
    else headerQuery = headerQuery.order('created_at', { ascending: false }).limit(1);
    const { data: headers, error: headerError } = await headerQuery;
    if (headerError) throw headerError;
    const header = importId ? (headers || [])[0] : (headers || [])[0];
    if (!header) { setData(null); setLastImport(null); return null; }

    const { data: records, error: recordsError } = await supabase.from('novacab_tax_notice_records')
      .select('id,client_id,siren,data,created_at')
      .eq('import_id', header.id)
      .eq('portefeuille_id', String(portefeuilleId))
      .order('siren', { ascending: true });
    if (recordsError) throw recordsError;
    const dossiers = (records || []).map(record => ({ ...(record.data || {}), siren: record.siren, novacabClientId: record.client_id }));
    const restored = {
      schema: 'suivi-avis/1',
      annee: header.campaign_year || '',
      genereLe: header.source_generated_at || '',
      dossiers,
      calendrier: [],
      totaux: {},
      persisted: true,
    };
    setData(restored);
    setLastImport(header);
    return restored;
  }, [portefeuilleId]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try { await loadImport(null); }
    catch (e) { setError(e?.message || 'Chargement des imports Suivi Avis impossible.'); }
    finally { setLoading(false); }
  }, [loadImport]);

  useEffect(() => { refresh(); }, [refresh, userId]);

  // Notification temps réel : seuls les métadonnées d'un nouvel import sont écoutés.
  useEffect(() => {
    if (!supabase || !portefeuilleId || !userId) return undefined;
    const channel = supabase.channel(`suivi-avis-imports-${String(portefeuilleId)}-${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'novacab_tax_notice_imports', filter: `portefeuille_id=eq.${String(portefeuilleId)}` }, payload => {
        const incoming = payload?.new;
        if (!incoming || incoming.created_by === userId) return;
        setLiveNotice(`Nouvel import Suivi Avis reçu : ${incoming.saved_count || incoming.dossier_count || 0} dossier(s) enregistré(s).`);
        refresh();
      }).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [portefeuilleId, userId, refresh]);

  const rows = useMemo(() => matchTaxNoticeClients(data?.dossiers || [], clients), [data, clients]);
  const stats = useMemo(() => summarizeTaxNotices(data || {}), [data]);
  const visible = rows.filter(row => {
    const q = query.trim().toLowerCase();
    const matchesQuery = !q || `${row.nom} ${row.siren} ${row.code || ''} ${row.client?.nom || ''}`.toLowerCase().includes(q);
    const matchesFilter = filter === 'all' || (filter === 'unmatched' && !row.client) || (filter === 'urgent' && (row.actions || []).some(action => Number(action.urgence) >= 7)) || (filter === 'unpaid' && (row.avis || []).some(avis => avis.etatPaiement === 'impaye'));
    const matchesYear = yearFilter === 'all' || (row.avis || []).some(avis => String(avis.annee || '') === yearFilter);
    const matchesTax = taxFilter === 'all' || (row.avis || []).some(avis => String(avis.taxe || '').toUpperCase().includes(taxFilter));
    return matchesQuery && matchesFilter && matchesYear && matchesTax;
  });
  const selectedRow = visible.find(row => row.siren === selectedSiren) || rows.find(row => row.siren === selectedSiren) || null;
  const years = [...new Set(rows.flatMap(row => (row.avis || []).map(avis => String(avis.annee || '')).filter(Boolean)))].sort().reverse();

  async function importFile(file) {
    if (!file) return;
    setError('');
    setNotice('');
    setSaving(true);
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error('Fichier trop volumineux (maximum 20 Mo).');
      if (!supabase || !portefeuilleId || !userId) throw new Error('Votre session Novacab ou votre portefeuille est indisponible.');
      const rawText = await file.text();
      const parsed = parseTaxNoticeExport(rawText);
      const fingerprint = await fingerprintTaxNoticeExport(rawText);
      const { data: result, error: importError } = await supabase.rpc('pilotage_import_tax_notices', {
        p_payload: parsed,
        p_fingerprint: fingerprint,
      });
      if (importError) {
        if (/pilotage_import_tax_notices|function.*not.*exist|schema cache/i.test(importError.message || '')) {
          throw new Error('La persistance Suivi Avis n’est pas encore activée. La migration de persistance Suivi Avis doit être appliquée dans Supabase.');
        }
        throw importError;
      }
      await loadImport(result?.import_id);
      setQuery('');
      setFilter('all');
      setNotice(result?.duplicate
        ? 'Ce fichier avait déjà été importé : aucune copie supplémentaire n’a été créée.'
        : `Import partagé enregistré : ${Number(result?.saved_count || 0)} dossier(s) conservé(s), ${Number(result?.ignored_count || 0)} ignoré(s) selon vos droits d’accès.`);
    } catch (e) { setError(e?.message || 'Import impossible.'); }
    finally {
      setSaving(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  const calendar = useMemo(() => {
    if (data?.calendrier?.length) return data.calendrier;
    return rows.flatMap(row => (row.actions || []).filter(action => action.echeance).map(action => ({
      date: action.echeance,
      titre: `${row.client?.nom || row.nom} · ${action.libelle || 'Action fiscale'}`,
      jours: action.jours,
    })));
  }, [data, rows]);

  return <section className="tax-notices-page">
    <div className="page-heading tax-notices-heading"><div><div className="eyebrow">MODULE MÉTIER · FISCALITÉ LOCALE</div><h1>Suivi Avis</h1><p>Centralisez les avis de taxe foncière et de CFE, les dettes, les paiements et les échéances des dossiers.</p></div><div className="tax-notices-actions"><button className="secondary-button" onClick={() => inputRef.current?.click()} disabled={saving || loading}><FileUp size={16}/> {saving ? 'Enregistrement…' : 'Importer un export'}</button><button className="secondary-button" onClick={refresh} disabled={loading || saving}><RefreshCw size={16}/> Actualiser</button><input ref={inputRef} type="file" accept=".json,application/json" hidden onChange={event => importFile(event.target.files?.[0])}/></div></div>
    <div className="tax-notices-local-note"><Cloud size={17}/><span><strong>Stockage partagé NOVACAB.</strong> Aucune API fiscale externe : les imports sont enregistrés dans Supabase NOVACAB, avec accès limité aux dossiers autorisés par vos habilitations.</span></div>
    {error && <div className="tax-notices-error"><AlertCircle size={17}/>{error}<button onClick={() => setError('')} aria-label="Fermer"><X size={15}/></button></div>}
    {liveNotice && <div className="tax-notices-live"><Bell size={16}/>{liveNotice}<button onClick={() => setLiveNotice('')} aria-label="Fermer"><X size={15}/></button></div>}
    {notice && <div className="tax-notices-import-meta"><CheckCircle2 size={16}/>{notice}<button className="tax-notices-dismiss" onClick={() => setNotice('')} aria-label="Fermer"><X size={15}/></button></div>}
    {loading ? <div className="tax-notices-empty"><LoaderCircle size={25}/><p>Chargement des avis enregistrés…</p></div> : !data ? <div className="tax-notices-empty"><div className="tax-notices-empty-icon"><FileJson size={28}/></div><h2>Importer les données de Suivi Avis</h2><p>Depuis l'extension Suivi Avis, utilisez « Exporter en JSON », puis importez le fichier ici. Les avis seront rapprochés des dossiers NOVACAB grâce au SIREN et conservés pour les collaborateurs autorisés.</p><button className="primary-button" onClick={() => inputRef.current?.click()} disabled={saving}><FileUp size={16}/> Choisir un fichier JSON</button><small>Format accepté : suivi-avis/1 · Taille maximale : 20 Mo</small></div> : <>
      <div className="tax-notices-import-meta"><CheckCircle2 size={16}/> Données partagées · campagne {data.annee || 'non précisée'} {data.genereLe ? `· généré le ${new Date(data.genereLe).toLocaleString('fr-FR')}` : ''} <span>{rows.length} dossier(s) accessibles</span></div>
      <div className="tax-notices-kpis">
        <article><span>Dossiers importés</span><strong>{stats.dossiers}</strong><small>Campagne {data.annee || '—'}</small></article>
        <article><span>Avis recensés</span><strong>{stats.avis}</strong><small>{stats.avisImpayes} avis signalés impayés</small></article>
        <article><span>Actions ouvertes</span><strong>{stats.actionsOuvertes}</strong><small>{stats.actionsUrgentes} actions urgentes</small></article>
        <article><span>Solde des créances</span><strong>{euro(stats.montantCreances + stats.montantAmr)}</strong><small>Créances et AMR importés</small></article>
      </div>
      <div className="tax-notices-toolbar"><label className="tax-notices-search"><Search size={16}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Rechercher un client, un SIREN…"/></label><select aria-label="Filtrer par situation" value={filter} onChange={event => setFilter(event.target.value)}><option value="all">Tous les dossiers</option><option value="urgent">Actions urgentes</option><option value="unpaid">Avis impayés</option><option value="unmatched">Non rapprochés</option></select><select aria-label="Filtrer par année" value={yearFilter} onChange={event => setYearFilter(event.target.value)}><option value="all">Toutes les années</option>{years.map(year => <option key={year} value={year}>{year}</option>)}</select><select aria-label="Filtrer par taxe" value={taxFilter} onChange={event => setTaxFilter(event.target.value)}><option value="all">Toutes les taxes</option><option value="CFE">CFE</option><option value="TF">Taxe foncière</option></select></div>
      <div className="tax-notices-table-wrap"><table className="tax-notices-table"><thead><tr><th>Dossier</th><th>SIREN</th><th>Avis</th><th>Actions</th><th>Créances</th><th>Rapprochement</th></tr></thead><tbody>{visible.map(row => <tr key={row.siren} className="tax-notices-clickable-row" onClick={() => setSelectedSiren(row.siren)} tabIndex={0} onKeyDown={event => { if (event.key === 'Enter') setSelectedSiren(row.siren); }}><td><strong>{row.client?.nom || row.nom}</strong><small>{row.code || row.client?.code || 'Code dossier non fourni'}</small></td><td className="mono">{row.siren}</td><td>{(row.avis || []).length}<small>{(row.avis || []).filter(item => item.etatPaiement === 'impaye').length} impayé(s)</small></td><td>{(row.actions || []).length}<small>{(row.actions || []).filter(item => Number(item.urgence) >= 7).length} urgente(s)</small></td><td>{euro((row.creances || []).reduce((sum, item) => sum + Number(item.solde || 0), 0) + (row.amr || []).reduce((sum, item) => sum + Number(item.montant || 0), 0))}</td><td><span className={`tax-notices-match ${row.client ? 'matched' : 'unmatched'}`}>{row.client ? 'Dossier NOVACAB trouvé' : 'À rapprocher'}</span></td></tr>)}</tbody></table>{visible.length === 0 && <div className="tax-notices-no-result">Aucun dossier ne correspond aux filtres.</div>}</div>
      {selectedRow && <section className="tax-notices-detail"><div className="tax-notices-detail-head"><div><div className="eyebrow">FICHE FISCALE DU DOSSIER</div><h2>{selectedRow.client?.nom || selectedRow.nom}</h2><small>SIREN {selectedRow.siren} · {selectedRow.client ? 'Dossier NOVACAB rapproché' : 'Dossier non rapproché'}</small></div><button className="secondary-button" onClick={() => setSelectedSiren(null)}><X size={15}/> Fermer</button></div><div className="tax-notices-detail-grid"><article><h3>Avis fiscaux ({(selectedRow.avis || []).length})</h3>{(selectedRow.avis || []).map((item,index) => <div className="tax-notices-detail-item" key={item.id || `${item.taxe}-${item.annee}-${index}`}><strong>{item.taxe || 'Avis'} · {item.annee || 'Année inconnue'}</strong><span>Montant : {euro(item.montant)} · À payer : {euro(item.montantAPayer)}</span><small>État : {item.etatPaiement || 'Non précisé'} · Échéance : {item.dateLimite || '—'} · Référence : {item.reference || '—'}</small>{item.variation?.verdict && <small>{item.variation.verdict}</small>}</div>)}{!(selectedRow.avis || []).length && <p className="tax-notices-muted">Aucun avis fiscal.</p>}</article><article><h3>Créances et AMR</h3>{(selectedRow.creances || []).map((item,index) => <div className="tax-notices-detail-item" key={`c-${index}`}><strong>{item.impot || 'Créance'} · {item.annee || ''}</strong><span>Solde : {euro(item.solde)}</span><small>{item.nature || ''} · Échéance : {item.dateLimite || '—'}</small></div>)}{(selectedRow.amr || []).map((item,index) => <div className="tax-notices-detail-item" key={`a-${index}`}><strong>AMR {item.numero || ''}</strong><span>Montant : {euro(item.montant)}</span><small>SIRET : {item.siret || '—'}</small></div>)}{!(selectedRow.creances || []).length && !(selectedRow.amr || []).length && <p className="tax-notices-muted">Aucune créance ni AMR.</p>}</article><article><h3>Actions à suivre ({(selectedRow.actions || []).length})</h3>{(selectedRow.actions || []).map((item,index) => <div className="tax-notices-detail-item" key={item.id || index}><strong>{item.libelle || item.categorie || 'Action fiscale'}</strong><span>{item.echeance ? `Échéance : ${item.echeance}` : 'Sans échéance'} · Urgence {item.urgence ?? '—'}/10</span><small>{item.lieu || ''} {item.montant ? `· ${euro(item.montant)}` : ''}</small></div>)}{!(selectedRow.actions || []).length && <p className="tax-notices-muted">Aucune action ouverte.</p>}</article></div></section>}
      {calendar.length > 0 && <section className="tax-notices-calendar"><h2><CalendarDays size={18}/> Prochaines échéances importées</h2><div>{calendar.slice().sort((a,b) => String(a.date).localeCompare(String(b.date))).slice(0,8).map((item,index) => <article key={`${item.date}-${index}`}><strong>{dateLabel(item.date)}</strong><span>{item.titre}</span><small>{item.jours === undefined ? '' : item.jours < 0 ? `En retard de ${Math.abs(item.jours)} jour(s)` : item.jours === 0 ? "Aujourd'hui" : `Dans ${item.jours} jour(s)`}</small></article>)}</div></section>}
      {lastImport && <p className="tax-notices-footnote">Dernier import : {new Date(lastImport.created_at).toLocaleString('fr-FR')} · {lastImport.saved_count} dossier(s) enregistrés dans cet import.</p>}
    </>}
  </section>;
}
