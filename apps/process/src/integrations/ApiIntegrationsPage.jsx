import React, { useEffect, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Cable, Database, LockKeyhole, PlugZap, RefreshCw, ShieldCheck, AlertCircle, Eye, EyeOff, FileSearch, Wallet } from 'lucide-react';
import { supabase } from '../supabase';
import './api-integrations.css';

const externalApps = [
  { name: 'Quadra / Cegid', category: 'Production comptable', detail: 'Récupération et mise à jour des informations de dossiers selon les API disponibles.' },
  { name: 'JeDéclare.com', category: 'Télédéclarations', detail: 'Suivi des déclarations, accusés de réception et statuts de dépôt.' },
];

export default function ApiIntegrationsPage({ workspace, session }) {
  const member = workspace?.member;
  const portfolio = String(member?.portefeuilleId || member?.portefeuille_id || '');
  const [token, setToken] = useState('');
  const [thirdPartySecret, setThirdPartySecret] = useState('');
  const [showSecrets, setShowSecrets] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [societies, setSocieties] = useState([]);
  const [societyId, setSocietyId] = useState('');
  const [preview, setPreview] = useState(null);
  const [stagedEntries, setStagedEntries] = useState([]);
  const [clients, setClients] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [reviews, setReviews] = useState({});
  const [reviewEvents, setReviewEvents] = useState({});
  const [drafts, setDrafts] = useState({});
  const [lastRun, setLastRun] = useState(null);

  async function loadRuns() {
    if (!portfolio) return;
    const { data } = await supabase.from('process_myunisoft_sync_runs').select('id,run_type,status,records_received,message,started_at,society_name,society_id').eq('portefeuille_id', portfolio).order('started_at', { ascending: false }).limit(1);
    setLastRun(data?.[0] || null);
  }
  useEffect(() => { loadRuns(); }, [portfolio]);

  async function invoke(action, extra = {}) {
    setBusy(action); setError(''); setNotice('');
    try {
      const payload = { action, portefeuille_id: portfolio, ...extra };
      const { data, error: invokeError } = await supabase.functions.invoke('process-myunisoft', { body: payload });
      if (invokeError) throw invokeError;
      if (data?.error) throw new Error(data.error);
      return data;
    } catch (e) {
      setError(e?.message || 'Opération MyUnisoft impossible.');
      return null;
    } finally { setBusy(''); await loadRuns(); }
  }
  async function connect() {
    if (!token.trim() || !thirdPartySecret.trim()) { setError('Renseigne les deux clés fournies pour l’API MyUnisoft.'); return; }
    const data = await invoke('connect', { api_token: token.trim(), third_party_secret: thirdPartySecret.trim() });
    if (data?.ok) {
      setSocieties(data.societies || []); setSocietyId(data.societies?.[0]?.id || '');
      setToken(''); setThirdPartySecret('');
      setNotice(`Connexion validée. ${data.society_count} dossier(s) MyUnisoft accessible(s). Les clés ont été chiffrées côté serveur.`);
    }
  }
  async function testConnection() {
    const data = await invoke('test');
    if (data?.ok) { setSocieties(data.societies || []); setSocietyId(data.societies?.[0]?.id || ''); setNotice(`Connexion opérationnelle : ${data.society_count} dossier(s) accessible(s).`); }
  }
  async function loadReconciliationQueue() {
    if (!portfolio || !societyId) return;
    const [entryResult, clientResult, invoiceResult] = await Promise.all([
      supabase.from('process_myunisoft_entries_staging').select('id,external_entry_id,entry_date,piece_date,journal_code,journal_label,entry_type,raw_entry,first_seen_at,last_seen_at').eq('portefeuille_id', portfolio).eq('society_id', societyId).order('entry_date', { ascending: false }).limit(100),
      supabase.from('clients').select('id,data').eq('portefeuille_id', portfolio).order('id').limit(1000),
      supabase.from('pilotage_invoices').select('id,client_id,invoice_number,issue_date,status,totals,client_snapshot').eq('portefeuille_id', portfolio).not('status', 'in', '(draft,cancelled,credited)').order('issue_date', { ascending: false }).limit(1000)
    ]);
    if (entryResult.error) { setError(entryResult.error.message); return; }
    if (clientResult.error) { setError(clientResult.error.message); return; }
    if (invoiceResult.error) { setError(invoiceResult.error.message); return; }
    const entries = entryResult.data || [];
    setStagedEntries(entries);
    setClients(clientResult.data || []);
    setInvoices(invoiceResult.data || []);
    if (entries.length) {
      const { data: reviewRows, error: reviewError } = await supabase.from('process_myunisoft_reconciliation_reviews').select('id,staging_entry_id,classification,client_id,invoice_id,amount,note,status,reviewed_by,reviewed_at').eq('portefeuille_id', portfolio).in('staging_entry_id', entries.map(row => row.id));
      if (reviewError) { setError(reviewError.message); return; }
      const reviewMap = Object.fromEntries((reviewRows || []).map(row => [row.staging_entry_id, row]));
      setReviews(reviewMap);
      const reviewIds = (reviewRows || []).map(row => row.id);
      if (reviewIds.length) {
        const { data: eventRows, error: eventError } = await supabase.from('process_myunisoft_reconciliation_events').select('id,review_id,action,snapshot,created_by,created_at').eq('portefeuille_id', portfolio).in('review_id', reviewIds).order('created_at', { ascending: false });
        if (eventError) { setError(eventError.message); return; }
        setReviewEvents(Object.fromEntries((eventRows || []).reduce((groups, event) => { (groups[event.review_id] ||= []).push(event); return groups; }, {})));
      } else setReviewEvents({});
      setDrafts(Object.fromEntries(entries.map(row => {
        const saved = reviewMap[row.id];
        return [row.id, saved ? { classification: saved.classification, client_id: saved.client_id || '', invoice_id: saved.invoice_id || '', amount: saved.amount ?? '', note: saved.note || '', status: saved.status } : { classification: 'unresolved', client_id: '', invoice_id: '', amount: '', note: '', status: 'reviewed' }];
      })));
    } else { setReviews({}); setReviewEvents({}); setDrafts({}); }
  }
  async function previewEntries() {
    if (!societyId) { setError('Sélectionne d’abord un dossier MyUnisoft.'); return; }
    const data = await invoke('preview_entries', { society_id: societyId });
    if (data?.ok) { setPreview(data); await loadReconciliationQueue(); setNotice(`${data.entries_staged || 0} écriture(s) conservée(s) en prévalidation. Aucune facture ni aucun encaissement Novacab n’a été modifié.`); }
  }
  function patchDraft(entryId, patch) {
    setDrafts(current => ({ ...current, [entryId]: { ...current[entryId], ...patch } }));
  }
  async function saveReconciliation(entry) {
    const draft = drafts[entry.id] || {};
    if (draft.classification === 'invoice' && !draft.invoice_id) { setError('Sélectionne une facture Novacab pour cette classification.'); return; }
    if (draft.classification === 'payment' && !draft.invoice_id && !draft.client_id) { setError('Sélectionne au moins un client pour rapprocher ce règlement.'); return; }
    setBusy(`review:${entry.id}`); setError(''); setNotice('');
    try {
      const { data, error: saveError } = await supabase.rpc('pilotage_myunisoft_save_reconciliation', {
        p_staging_entry_id: entry.id,
        p_classification: draft.classification,
        p_invoice_id: draft.invoice_id || null,
        p_client_id: draft.client_id || null,
        p_amount: draft.amount === '' ? null : Number(draft.amount),
        p_note: draft.note || '',
        p_status: draft.status || 'reviewed'
      });
      if (saveError) throw saveError;
      setNotice('Décision de rapprochement enregistrée et historisée. Aucune facture ni aucun règlement n’a été créé ou modifié.');
      await loadReconciliationQueue();
    } catch (e) { setError(e?.message || 'Enregistrement du rapprochement impossible.'); }
    finally { setBusy(''); }
  }
  function entrySummary(entry) {
    const raw = entry.raw_entry || {};
    const amount = raw.amount ?? raw.amount_value ?? raw.montant ?? raw.debit ?? raw.credit ?? '';
    const label = raw.label ?? raw.libelle ?? raw.description ?? raw.piece ?? raw.reference ?? '';
    return { amount, label };
  }
  function clientName(client) {
    const data = client.data || {};
    return data.raisonSociale || data.raison_sociale || data.nom || data.name || data.denomination || `Client ${client.id}`;
  }
  function invoiceAmount(invoice) {
    return invoice.totals?.ttc ?? invoice.totals?.total_ttc ?? invoice.totals?.totalTtc ?? '';
  }

  return <div className="app-connections-page">
    <header className="app-connections-hero"><div><span>ÉCOSYSTÈME NOVACAB</span><h1>Applications connectées</h1><p>Connecteurs externes de Novacab Process. Les données MyUnisoft alimenteront le pilotage de la rentabilité du portefeuille.</p></div><Cable size={48}/></header>
    <section className="app-connection-card connected"><div className="app-connection-icon"><Database size={22}/></div><div className="app-connection-main"><div className="app-connection-title"><h2>Novacab Compta</h2><span><CheckCircle2 size={14}/> Référentiel partagé</span></div><p>Authentification, clients, collaborateurs et données de dossiers restent partagés via Supabase. Aucun connecteur MyUnisoft ne sera ajouté dans Novacab Compta.</p><small>Cabinet : {member?.cabinetNom || member?.cabinet_nom || 'Espace cabinet'}</small></div></section>

    <section className="myu-connector-card">
      <div className="myu-connector-heading"><div className="myu-connector-logo"><Wallet size={22}/></div><div><div className="app-connection-title"><h2>MyUnisoft</h2><span className="myu-status-pill"><span className="myu-status-dot"/> {lastRun?.status === 'success' ? 'Connecté' : 'À configurer'}</span></div><p>Priorité : récupérer les factures et règlements du cabinet pour calculer la rentabilité réelle de chaque client.</p></div></div>
      <div className="myu-security-note"><ShieldCheck size={18}/><span>Les identifiants sont transmis directement à la fonction serveur Supabase Edge Functions, chiffrés avant stockage et ne sont jamais enregistrés dans le navigateur ni dans une table lisible par les utilisateurs.</span></div>
      <div className="myu-form-grid">
        <label>API Token (Bearer)<input type={showSecrets ? 'text' : 'password'} autoComplete="off" value={token} onChange={e=>setToken(e.target.value)} placeholder="Coller le jeton API MyUnisoft" /></label>
        <label>Clé X-Third-Party-Secret<input type={showSecrets ? 'text' : 'password'} autoComplete="off" value={thirdPartySecret} onChange={e=>setThirdPartySecret(e.target.value)} placeholder="Coller la clé secrète partenaire" /></label>
      </div>
      <div className="myu-actions"><button type="button" className="myu-secondary-button" onClick={()=>setShowSecrets(v=>!v)}>{showSecrets?<EyeOff size={16}/>:<Eye size={16}/>} {showSecrets?'Masquer les clés':'Afficher les clés'}</button><button type="button" className="myu-primary-button" disabled={!!busy || !portfolio} onClick={connect}>{busy==='connect'?<RefreshCw className="myu-spin" size={16}/>:<LockKeyhole size={16}/>} Enregistrer et tester la connexion</button><button type="button" className="myu-secondary-button" disabled={!!busy || !portfolio} onClick={testConnection}>{busy==='test'?<RefreshCw className="myu-spin" size={16}/>:<RefreshCw size={16}/>} Tester la connexion enregistrée</button></div>
      {error&&<div className="myu-feedback error"><AlertCircle size={17}/>{error}</div>}{notice&&<div className="myu-feedback success"><CheckCircle2 size={17}/>{notice}</div>}
      {societies.length>0&&<div className="myu-preview-panel"><div><strong>Dossiers MyUnisoft accessibles</strong><p>Choisis un dossier pour vérifier la disponibilité des écritures comptables nécessaires au rapprochement.</p></div><div className="myu-preview-controls"><select value={societyId} onChange={e=>{setSocietyId(e.target.value);setPreview(null);}}><option value="">Sélectionner un dossier</option>{societies.map(s=><option key={s.id} value={s.id}>{s.name || `Dossier ${s.id}`} · {s.id}</option>)}</select><button type="button" className="myu-primary-button" disabled={!!busy || !societyId} onClick={previewEntries}>{busy==='preview_entries'?<RefreshCw className="myu-spin" size={16}/>:<FileSearch size={16}/>} Prévisualiser les écritures</button></div></div>}
      {preview&&<>
        <div className="myu-preview-result"><div><strong>{Number(preview.entries_received||0).toLocaleString('fr-FR')} écritures reçues</strong><span>{Number(preview.entries_staged||0).toLocaleString('fr-FR')} conservées en zone de prévalidation · {Number(preview.entries_without_stable_id||0).toLocaleString('fr-FR')} sans identifiant stable</span></div><div className="myu-journal-chips">{Object.entries(preview.journal_counts||{}).map(([code,count])=><span key={code}>{code} : {count}</span>)}</div></div>
        <section className="myu-reconciliation-queue">
          <div className="myu-reconciliation-heading"><div><h3>File de rapprochement manuel</h3><p>Examine chaque écriture puis enregistre une décision. Les décisions sont historisées et restent séparées des factures et règlements.</p></div><button type="button" className="myu-secondary-button" disabled={!!busy} onClick={loadReconciliationQueue}><RefreshCw size={15}/> Actualiser la file</button></div>
          {!stagedEntries.length ? <p className="myu-match-empty">Aucune écriture avec identifiant stable n’est disponible dans ce dossier. Vérifie le format des données retournées par MyUnisoft.</p> : <div className="myu-reconciliation-list">{stagedEntries.map(entry => {
            const draft = drafts[entry.id] || { classification: 'unresolved', client_id: '', invoice_id: '', amount: '', note: '', status: 'reviewed' };
            const saved = reviews[entry.id];
            const summary = entrySummary(entry);
            const matchingInvoices = invoices.filter(invoice => !draft.client_id || invoice.client_id === draft.client_id);
            return <article className="myu-reconciliation-item" key={entry.id}>
              <div className="myu-reconciliation-source"><div><strong>{entry.external_entry_id}</strong><span>{entry.entry_date || 'Date inconnue'} · Journal {entry.journal_code || '—'} {entry.journal_label ? `· ${entry.journal_label}` : ''}</span></div><span className={saved ? 'myu-reviewed-pill' : 'myu-pending-pill'}>{saved ? `Contrôlé le ${new Date(saved.reviewed_at).toLocaleDateString('fr-FR')}` : 'À contrôler'}</span></div>
              <p className="myu-entry-label">{summary.label || 'Libellé non fourni par MyUnisoft'}{summary.amount !== '' ? ` · Montant source : ${summary.amount}` : ''}</p>
              <details className="myu-raw-details"><summary>Consulter l’écriture source complète</summary><pre>{JSON.stringify(entry.raw_entry, null, 2)}</pre></details>
              <div className="myu-review-fields">
                <label>Nature de l’écriture<select value={draft.classification} onChange={e=>patchDraft(entry.id,{classification:e.target.value, status:e.target.value==='other'?'ignored':'reviewed'})}><option value="unresolved">À qualifier</option><option value="invoice">Facture / honoraires</option><option value="payment">Règlement / encaissement</option><option value="other">Autre écriture</option></select></label>
                <label>Client Novacab<select value={draft.client_id} onChange={e=>patchDraft(entry.id,{client_id:e.target.value,invoice_id:''})}><option value="">Non identifié</option>{clients.map(client=><option key={client.id} value={client.id}>{clientName(client)}</option>)}</select></label>
                <label>Facture Novacab<select value={draft.invoice_id} onChange={e=>{const invoice=invoices.find(item=>item.id===e.target.value);patchDraft(entry.id,{invoice_id:e.target.value,client_id:invoice?.client_id || draft.client_id});}}><option value="">Aucune facture sélectionnée</option>{matchingInvoices.map(invoice=><option key={invoice.id} value={invoice.id}>{invoice.invoice_number || 'Sans numéro'} · {invoice.client_snapshot?.name || clientName(clients.find(client=>client.id===invoice.client_id) || {id:invoice.client_id,data:{}})} · {Number(invoiceAmount(invoice)||0).toLocaleString('fr-FR',{style:'currency',currency:'EUR'})}</option>)}</select></label>
                <label>Montant contrôlé (€)<input type="number" min="0" step="0.01" value={draft.amount} onChange={e=>patchDraft(entry.id,{amount:e.target.value})} placeholder="Montant confirmé"/></label>
                <label className="myu-note-field">Note de contrôle<textarea rows="2" maxLength="2000" value={draft.note} onChange={e=>patchDraft(entry.id,{note:e.target.value})} placeholder="Justification ou réserve éventuelle"/></label>
              </div>
              {saved && <details className="myu-review-history"><summary>Historique des décisions ({(reviewEvents[saved.id] || []).length})</summary><ul>{(reviewEvents[saved.id] || []).map(event=><li key={event.id}><strong>{event.action === 'created' ? 'Création' : 'Modification'}</strong> · {new Date(event.created_at).toLocaleString('fr-FR')} · utilisateur {event.created_by}<small>{event.snapshot?.classification || ''}{event.snapshot?.invoice_id ? ` · facture ${event.snapshot.invoice_id}` : ''}{event.snapshot?.client_id ? ` · client ${event.snapshot.client_id}` : ''}{event.snapshot?.note ? ` · ${event.snapshot.note}` : ''}</small></li>)}</ul></details>}
              <div className="myu-review-footer"><span>{saved ? `Dernière décision par ${saved.reviewed_by}` : 'Aucune décision enregistrée'}</span><button type="button" className="myu-primary-button" disabled={!!busy} onClick={()=>saveReconciliation(entry)}>{busy===`review:${entry.id}`?<RefreshCw className="myu-spin" size={15}/>:<CheckCircle2 size={15}/>} Enregistrer le contrôle</button></div>
            </article>;
          })}</div>}
        </section>
      </>}
      {lastRun&&<div className="myu-last-run"><span>Dernier contrôle : {new Date(lastRun.started_at).toLocaleString('fr-FR')}</span><span className={lastRun.status==='success'?'ok':'ko'}>{lastRun.status==='success'?'Réussi':lastRun.status==='error'?'Échec':'En cours'}</span><small>{lastRun.message}</small></div>}
    </section>

    <div className="app-connection-section-head"><div><span>AUTRES CONNECTEURS</span><h2>Logiciels à raccorder ultérieurement</h2><p>Ces connecteurs ne font pas partie du chantier MyUnisoft actuel ; aucun échange automatique n’est activé pour eux.</p></div></div>
    <div className="app-connection-grid">{externalApps.map(app=><article className="app-connection-card pending" key={app.name}><div className="app-connection-icon"><PlugZap size={21}/></div><div className="app-connection-main"><div className="app-connection-title"><h3>{app.name}</h3><span>À raccorder</span></div><small>{app.category}</small><p>{app.detail}</p></div></article>)}</div>
    <section className="app-connection-how"><div className="app-connection-how-title"><LockKeyhole size={19}/><div><h2>Étapes du raccordement MyUnisoft</h2><p>Le connecteur commence par une phase de contrôle, sans modification des données de facturation Novacab.</p></div></div><ol><li><strong>Authentifier le cabinet</strong><span>Valider le jeton API, la clé partenaire et la liste des dossiers accessibles.</span></li><li><strong>Prévisualiser les écritures</strong><span>Vérifier les journaux, les comptes clients et les mouvements de règlement sur un dossier test.</span></li><li><strong>Construire le rapprochement</strong><span>Identifier les factures, encaissements et lettrages avant toute intégration aux tables de facturation existantes.</span></li><li><strong>Calculer la rentabilité</strong><span>Comparer honoraires facturés, encaissements et coûts de production affectés aux clients.</span></li></ol><div className="app-connection-note"><RefreshCw size={17}/><span><strong>Important :</strong> la prévisualisation ne crée aucun encaissement et ne modifie aucune facture. L'import définitif sera activé après validation des correspondances et des règles de calcul.</span></div></section>
  </div>;
}
