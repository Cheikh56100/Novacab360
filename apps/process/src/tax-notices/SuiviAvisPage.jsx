import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CalendarDays, CheckCircle2, FileJson, FileUp, FileSpreadsheet, RefreshCw, Search, X, LoaderCircle, Cloud, Bell, Landmark, ShieldCheck, Building2, ReceiptText, Wallet, ClipboardList, MapPinned, Download, Eye } from 'lucide-react';
import { compareTaxNoticeSnapshots, fingerprintTaxNoticeExport, matchTaxNoticeClients, parseTaxNoticeExport, summarizeTaxNotices } from '@novacab/tax-notices';
import { supabase } from '../supabase';
import { downloadTaxNoticeWorkbook } from './taxNoticesExcelExport.js';
import './suivi-avis.css';

const euro = value => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(Number(value || 0));
const dateLabel = value => value || 'Date non précisée';

export default function SuiviAvisPage({ workspace, session }) {
  const [data, setData] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [lastImport, setLastImport] = useState(null);
  const [importHistory, setImportHistory] = useState([]);
  const [compareFrom, setCompareFrom] = useState('');
  const [compareTo, setCompareTo] = useState('');
  const [comparison, setComparison] = useState(null);
  const [comparing, setComparing] = useState(false);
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
  const [workItems, setWorkItems] = useState([]);
  const [taxNoticeDocuments, setTaxNoticeDocuments] = useState([]);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [dossierView, setDossierView] = useState('table');
  const [workFilter, setWorkFilter] = useState('all');
  const [workAssigneeFilter, setWorkAssigneeFilter] = useState('all');
  const [responsibleFilter, setResponsibleFilter] = useState('all');
  const [debtFilter, setDebtFilter] = useState('all');
  const [sortKey, setSortKey] = useState('name');
  const [sortDirection, setSortDirection] = useState('asc');
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [teamMembers, setTeamMembers] = useState([]);
  const [workTitle, setWorkTitle] = useState('');
  const [workDescription, setWorkDescription] = useState('');
  const [workDueDate, setWorkDueDate] = useState('');
  const [workPriority, setWorkPriority] = useState('3');
  const [workAssignee, setWorkAssignee] = useState('');
  const [commentDrafts, setCommentDrafts] = useState({});
  const [workComments, setWorkComments] = useState({});
  const [workSaving, setWorkSaving] = useState(false);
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
    const { data: historyRows, error: historyError } = await supabase.from('novacab_tax_notice_imports')
      .select('id,campaign_year,source_generated_at,dossier_count,saved_count,ignored_count,created_at,created_by')
      .eq('portefeuille_id', String(portefeuilleId)).order('created_at', { ascending: false }).limit(100);
    if (historyError) throw historyError;
    setImportHistory(historyRows || []);
    if (!header) { setData(null); setLastImport(null); return null; }

    const { data: records, error: recordsError } = await supabase.from('novacab_tax_notice_records')
      .select('id,client_id,siren,data,created_at')
      .eq('import_id', header.id)
      .eq('portefeuille_id', String(portefeuilleId))
      .order('siren', { ascending: true });
    if (recordsError) throw recordsError;
    const dossiers = (records || []).map(record => ({ ...(record.data || {}), siren: record.siren, novacabClientId: record.client_id, _recordId: record.id, _importRecordCreatedAt: record.created_at, _importId: header.id }));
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

  useEffect(() => {
    let alive = true;
    if (!supabase || !portefeuilleId) return undefined;
    supabase.from('team').select('id,nom,auth_user_id,statut,portefeuille_id').eq('portefeuille_id', String(portefeuilleId)).eq('statut', 'actif').order('nom')
      .then(({ data: members, error: teamError }) => { if (alive && !teamError) setTeamMembers(members || []); });
    return () => { alive = false; };
  }, [portefeuilleId]);

  const loadAllWorkItems = useCallback(async () => {
    if (!supabase || !portefeuilleId) { setWorkItems([]); return; }
    const { data: items, error: itemsError } = await supabase
      .from('novacab_tax_notice_work_items')
      .select('id,portefeuille_id,client_id,siren,title,description,status,priority,due_date,assigned_to,created_by,updated_by,created_at,updated_at')
      .eq('portefeuille_id', String(portefeuilleId))
      .order('updated_at', { ascending: false });
    if (itemsError) throw itemsError;
    setWorkItems(items || []);
  }, [portefeuilleId]);

  useEffect(() => {
    let alive = true;
    loadAllWorkItems().catch(e => { if (alive) setError(e?.message || 'Chargement des actions impossible.'); });
    return () => { alive = false; };
  }, [loadAllWorkItems, userId]);

  // Synchronise les actions et écoute la notification personnelle créée côté base.
  useEffect(() => {
    if (!supabase || !portefeuilleId || !userId) return undefined;
    const channel = supabase.channel(`suivi-avis-work-${String(portefeuilleId)}-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'novacab_tax_notice_work_items', filter: `portefeuille_id=eq.${String(portefeuilleId)}` }, () => {
        loadAllWorkItems().catch(e => setError(e?.message || 'Actualisation des actions impossible.'));
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'process_admin_notifications', filter: `user_id=eq.${userId}` }, payload => {
        const incoming = payload?.new;
        if (!incoming || !String(incoming.event_type || '').startsWith('tax_notice.')) return;
        setLiveNotice(`${incoming.title || 'Nouvelle notification'}${incoming.message ? ` — ${incoming.message}` : ''}`);
      }).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [portefeuilleId, userId, loadAllWorkItems]);


  async function saveWorkItem(item = null, overrides = {}) {
    const targetRow = item ? rows.find(row => String(row.novacabClientId) === String(item.client_id)) : selectedRow;
    if (!item && !targetRow?.novacabClientId) return;
    if (item && (!item.client_id || !item.siren)) return;
    setWorkSaving(true); setError('');
    try {
      const payload = {
        p_action_id: item?.id || null,
        p_client_id: String(item?.client_id || targetRow?.novacabClientId || ''),
        p_siren: item?.siren || targetRow?.siren,
        p_title: overrides.title ?? item?.title ?? workTitle,
        p_description: overrides.description ?? item?.description ?? workDescription,
        p_status: overrides.status ?? item?.status ?? 'a_traiter',
        p_priority: Number(overrides.priority ?? item?.priority ?? workPriority),
        p_due_date: overrides.due_date !== undefined ? (overrides.due_date || null) : (item ? (item.due_date || null) : (workDueDate || null)),
        p_assigned_to: overrides.assigned_to !== undefined ? (overrides.assigned_to || null) : (item ? (item.assigned_to || null) : (workAssignee || null)),
      };
      const { error: saveError } = await supabase.rpc('pilotage_upsert_tax_notice_work_item', payload);
      if (saveError) throw saveError;
      setWorkTitle(''); setWorkDescription(''); setWorkDueDate(''); setWorkPriority('3'); setWorkAssignee('');
      await loadAllWorkItems();
      setNotice(item ? 'Suivi de l’action mis à jour.' : 'Action de suivi créée.');
    } catch (e) { setError(e?.message || 'Enregistrement de l’action impossible.'); }
    finally { setWorkSaving(false); }
  }

  async function addWorkComment(itemId) {
    const body = String(commentDrafts[itemId] || '').trim();
    if (!body) return;
    setWorkSaving(true); setError('');
    try {
      const { error: commentError } = await supabase.rpc('pilotage_add_tax_notice_work_comment', { p_work_item_id: itemId, p_body: body });
      if (commentError) throw commentError;
      setCommentDrafts(current => ({ ...current, [itemId]: '' }));
      const { data: comments, error: readError } = await supabase.from('novacab_tax_notice_work_comments').select('id,work_item_id,body,created_by,created_at').eq('work_item_id', itemId).order('created_at', { ascending: true });
      if (readError) throw readError;
      setWorkComments(current => ({ ...current, [itemId]: comments || [] }));
    } catch (e) { setError(e?.message || 'Ajout du commentaire impossible.'); }
    finally { setWorkSaving(false); }
  }

  // Realtime : métadonnées d'import et changements d'actions, jamais le contenu fiscal détaillé.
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
  const today = new Date().toISOString().slice(0, 10);
  const clientById = new Map(rows.filter(row => row.novacabClientId).map(row => [String(row.novacabClientId), row]));
  const getDossierResponsible = row => {
    const client = row?.client || {};
    const source = client.data || {};
    const id = client.collaborateur_id || client.responsable_id || client.collaborateurId
      || source.collaborateur_id || source.responsable_id || source.collaborateurId || source.responsableId || null;
    const name = client.collab || client.collaborateur || client.responsable
      || source.collab || source.collaborateur || source.responsable || source.nomCollaborateur || '';
    const teamMember = teamMembers.find(person =>
      (id && (String(person.id) === String(id) || String(person.auth_user_id) === String(id)))
      || (name && String(person.nom || '').trim().toLowerCase() === String(name).trim().toLowerCase())
    );
    return { id: teamMember?.id || id, name: teamMember?.nom || name || (id ? 'Collaborateur attribué' : 'Non renseigné') };
  };
  const workStats = useMemo(() => ({
    total: workItems.length,
    inProgress: workItems.filter(item => item.status === 'en_cours').length,
    overdue: workItems.filter(item => item.status !== 'terminee' && item.due_date && item.due_date < today).length,
    unassigned: workItems.filter(item => !item.assigned_to && item.status !== 'terminee').length,
    mine: workItems.filter(item => item.assigned_to === userId && item.status !== 'terminee').length,
  }), [workItems, today, userId]);
  const workItemsVisible = workItems.filter(item => {
    const row = clientById.get(String(item.client_id));
    const q = query.trim().toLowerCase();
    const matchesQuery = !q || `${item.title} ${item.siren} ${row?.nom || ''} ${row?.client?.nom || ''}`.toLowerCase().includes(q);
    const matchesStatus = workFilter === 'all' || (workFilter === 'mine' && item.assigned_to === userId && item.status !== 'terminee') || (workFilter === 'overdue' && item.status !== 'terminee' && item.due_date && item.due_date < today) || (workFilter === 'unassigned' && !item.assigned_to && item.status !== 'terminee') || item.status === workFilter;
    const matchesAssignee = workAssigneeFilter === 'all' || (workAssigneeFilter === 'none' ? !item.assigned_to : item.assigned_to === workAssigneeFilter);
    return matchesQuery && matchesStatus && matchesAssignee;
  });
  const isCfeTax = value => String(value || '').toUpperCase().includes('CFE');
  const visible = rows.filter(row => {
    const q = query.trim().toLowerCase();
    const matchesQuery = !q || `${row.nom} ${row.siren} ${row.code || ''} ${row.client?.nom || ''}`.toLowerCase().includes(q);
    const matchesFilter = filter === 'all' || (filter === 'unmatched' && !row.client) || (filter === 'urgent' && (row.actions || []).some(action => Number(action.urgence) >= 7)) || (filter === 'unpaid' && (row.avis || []).some(avis => avis.etatPaiement === 'impaye')) || (filter === 'withAvis' && (row.avis || []).length > 0);
    const matchesYear = yearFilter === 'all' || (row.avis || []).some(avis => String(avis.annee || '') === yearFilter);
    const matchesTax = taxFilter === 'all'
      || (taxFilter === 'CFE' && ((row.avis || []).some(avis => isCfeTax(avis.taxe)) || (row.creances || []).some(item => isCfeTax(item.impot))))
      || (taxFilter === 'TF' && (row.avis || []).some(avis => String(avis.taxe || '').toUpperCase().includes('TF')));
    const dossierResponsible = getDossierResponsible(row);
    const matchesResponsible = responsibleFilter === 'all'
      || (responsibleFilter === 'none' && !dossierResponsible.id)
      || (dossierResponsible.id && String(dossierResponsible.id) === String(responsibleFilter));
    const hasDebt = (row.creances || []).length > 0;
    const hasAmr = (row.amr || []).length > 0;
    const matchesDebt = debtFilter === 'all' || (debtFilter === 'debt' && hasDebt) || (debtFilter === 'amr' && hasAmr) || (debtFilter === 'debt_amr' && (hasDebt || hasAmr));
    return matchesQuery && matchesFilter && matchesYear && matchesTax && matchesResponsible && matchesDebt;
  }).sort((a,b) => {
    const av = sortKey === 'avis' ? (a.avis || []).length : sortKey === 'siren' ? a.siren : sortKey === 'name' ? (a.client?.nom || a.nom || '') : sortKey === 'debt' ? (a.creances || []).length + (a.amr || []).length : 0;
    const bv = sortKey === 'avis' ? (b.avis || []).length : sortKey === 'siren' ? b.siren : sortKey === 'name' ? (b.client?.nom || b.nom || '') : sortKey === 'debt' ? (b.creances || []).length + (b.amr || []).length : 0;
    return (typeof av === 'string' ? av.localeCompare(bv, 'fr') : av - bv) * (sortDirection === 'asc' ? 1 : -1);
  });
  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize));
  const pageRows = visible.slice((page - 1) * pageSize, page * pageSize);
  const selectedRow = visible.find(row => row.siren === selectedSiren) || rows.find(row => row.siren === selectedSiren) || null;
  useEffect(() => {
    const ids = selectedRow ? workItems.filter(item => String(item.client_id) === String(selectedRow.novacabClientId)).map(item => item.id) : [];
    let alive = true;
    if (!ids.length || !supabase) { setWorkComments({}); return undefined; }
    supabase.from('novacab_tax_notice_work_comments').select('id,work_item_id,body,created_by,created_at')
      .in('work_item_id', ids).order('created_at', { ascending: true })
      .then(({ data: comments, error: commentsError }) => {
        if (!alive) return;
        if (commentsError) { setError(commentsError.message || 'Chargement des commentaires impossible.'); return; }
        const grouped = {};
        (comments || []).forEach(comment => { (grouped[comment.work_item_id] ||= []).push(comment); });
        setWorkComments(grouped);
      });
    return () => { alive = false; };
  }, [selectedRow?.novacabClientId, workItems]);


  useEffect(() => {
    let alive = true;
    const clientId = selectedRow?.novacabClientId;
    const importId = selectedRow?._importId || lastImport?.id;
    if (!clientId || !importId || !supabase) { setTaxNoticeDocuments([]); return undefined; }
    setDocumentsLoading(true);
    supabase.from('novacab_tax_notice_documents')
      .select('id,import_id,client_id,siren,avis_id,tax_type,tax_year,file_name,object_path,byte_size,created_at')
      .eq('client_id', String(clientId)).eq('import_id', String(importId)).eq('tax_type', 'CFE')
      .order('created_at', { ascending: false })
      .then(({ data: docs, error: docsError }) => {
        if (!alive) return;
        if (docsError) { setError(docsError.message || 'Chargement des PDF fiscaux impossible.'); setTaxNoticeDocuments([]); }
        else setTaxNoticeDocuments(docs || []);
      }).finally(() => { if (alive) setDocumentsLoading(false); });
    return () => { alive = false; };
  }, [selectedRow?.novacabClientId, selectedRow?._importId, lastImport?.id]);

  async function openTaxNoticePdf(documentRow) {
    try {
      const { data: signed, error: signedError } = await supabase.storage.from('novacab-tax-notice-pdfs').createSignedUrl(documentRow.object_path, 60);
      if (signedError) throw signedError;
      if (!signed?.signedUrl) throw new Error('Lien temporaire du PDF indisponible.');
      window.open(signed.signedUrl, '_blank', 'noopener,noreferrer');
    } catch (e) { setError(e?.message || 'Ouverture du PDF impossible.'); }
  }

  const years = [...new Set(rows.flatMap(row => (row.avis || []).map(avis => String(avis.annee || '')).filter(Boolean)))].sort().reverse();

  async function importFile(file) {
    if (!file) return;
    setError('');
    setNotice('');
    setSaving(true);
    try {
      if (file.size > 100 * 1024 * 1024) throw new Error('Fichier trop volumineux (maximum 100 Mo, PDF CFE inclus).');
      if (!supabase || !portefeuilleId || !userId) throw new Error('Votre session Novacab ou votre portefeuille est indisponible.');
      const rawText = await file.text();
      const sourcePayload = JSON.parse(rawText);
      const parsed = parseTaxNoticeExport(sourcePayload);
      const sourceDocuments = Array.isArray(sourcePayload.documents) ? sourcePayload.documents : [];
      const fingerprint = await fingerprintTaxNoticeExport(rawText);
      if (sourceDocuments.length) {
        const { error: documentsTableError } = await supabase.from('novacab_tax_notice_documents').select('id').limit(1);
        if (documentsTableError) throw new Error('Les PDF CFE sont présents dans le fichier, mais le stockage documentaire NOVACAB n’est pas encore activé. Appliquez d’abord la migration 20261211180000_novacab_suivi_avis_cfe_pdfs.sql en préproduction, puis relancez l’import. Aucun import fiscal n’a été créé.');
      }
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
      let uploadedDocuments = 0;
      let skippedDocuments = Number(sourcePayload.documentsMeta?.skippedTooLarge || 0);
      if (!result?.duplicate && sourceDocuments.length) {
        const matched = matchTaxNoticeClients(parsed.dossiers, clients);
        const matchedBySiren = new Map(matched.filter(row => row.client?.id).map(row => [row.siren, String(row.client.id)]));
        for (const documentRow of sourceDocuments) {
          const siren = String(documentRow.siren || '').replace(/\s/g, '');
          const clientId = matchedBySiren.get(siren);
          const sourceDossier = parsed.dossiers.find(row => row.siren === siren);
          const sourceAvis = (sourceDossier?.avis || []).find(item => String(item.id) === String(documentRow.avisId));
          if (!clientId || !sourceAvis || !isCfeTax(sourceAvis.taxe) || String(documentRow.taxe || '').toUpperCase() !== 'CFE') { skippedDocuments++; continue; }
          if (typeof documentRow.base64 !== 'string' || documentRow.base64.length > 22 * 1024 * 1024) { skippedDocuments++; continue; }
          const safeName = String(documentRow.fileName || `CFE_${siren}_${documentRow.avisId}.pdf`).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 160);
          const objectPath = `${String(portefeuilleId)}/${clientId}/${result.import_id}/${safeName}`;
          const binary = atob(documentRow.base64);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
          const blob = new Blob([bytes], { type: 'application/pdf' });
          if (blob.size > 15 * 1024 * 1024) { skippedDocuments++; continue; }
          const { error: metadataError } = await supabase.from('novacab_tax_notice_documents').insert({
            import_id: result.import_id, portefeuille_id: String(portefeuilleId), client_id: clientId,
            siren, avis_id: String(documentRow.avisId), tax_type: 'CFE', tax_year: String(documentRow.annee || sourceAvis.annee || ''),
            file_name: safeName, object_path: objectPath, byte_size: blob.size, created_by: userId,
          });
          if (metadataError && !/duplicate|unique/i.test(metadataError.message || '')) throw metadataError;
          const { error: uploadError } = await supabase.storage.from('novacab-tax-notice-pdfs').upload(objectPath, blob, { contentType: 'application/pdf', upsert: true });
          if (uploadError) {
            await supabase.from('novacab_tax_notice_documents').delete().eq('object_path', objectPath);
            throw uploadError;
          }
          uploadedDocuments++;
        }
      }
      await loadImport(result?.import_id);
      setQuery('');
      setFilter('all');
      setNotice(result?.duplicate
        ? 'Ce fichier avait déjà été importé : aucune copie supplémentaire n’a été créée.'
        : `Import partagé enregistré : ${Number(result?.saved_count || 0)} dossier(s) conservé(s), ${Number(result?.ignored_count || 0)} ignoré(s) selon vos droits d’accès.${uploadedDocuments ? ` ${uploadedDocuments} PDF CFE ajouté(s) au stockage sécurisé NOVACAB.` : ''}${skippedDocuments ? ` ${skippedDocuments} PDF non intégré(s) (dossier non rapproché, format ou taille).` : ''}`);
    } catch (e) { setError(e?.message || 'Import impossible.'); }
    finally {
      setSaving(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function runComparison() {
    if (!compareFrom || !compareTo || compareFrom === compareTo) return;
    setComparing(true); setComparison(null); setError('');
    try {
      const ids = [compareFrom, compareTo];
      const { data: records, error: recordsError } = await supabase.from('novacab_tax_notice_records')
        .select('import_id,siren,data').eq('portefeuille_id', String(portefeuilleId)).in('import_id', ids);
      if (recordsError) throw recordsError;
      const byImport = new Map(ids.map(id => [id, []]));
      for (const record of records || []) byImport.get(record.import_id)?.push({ ...(record.data || {}), siren: record.siren });
      setComparison(compareTaxNoticeSnapshots(byImport.get(compareFrom) || [], byImport.get(compareTo) || []));
    } catch (e) { setError(e?.message || 'Comparaison des imports impossible.'); }
    finally { setComparing(false); }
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
    <header className="tax-notices-hero">
      <div className="tax-notices-hero-content">
        <div className="tax-notices-hero-kicker"><span className="tax-notices-hero-mark"><FileSpreadsheet size={16}/></span> MODULE MÉTIER <i/> FISCALITÉ LOCALE</div>
        <h1>Suivi Avis</h1>
        <p>Centralisez les avis de taxe foncière et de CFE, les dettes, les paiements et les échéances des dossiers.</p>
        <div className="tax-notices-hero-tags"><span><CheckCircle2 size={14}/> Données centralisées</span><span><ShieldCheck size={14}/> Accès selon habilitations</span><span><CalendarDays size={14}/> Suivi des échéances</span></div>
      </div>
      <div className="tax-notices-hero-actions"><div className="tax-notices-hero-emblem"><Landmark size={42}/><span>FISCALITÉ<br/>LOCALE</span></div><div className="tax-notices-actions"><button className="tax-notices-hero-button" onClick={() => inputRef.current?.click()} disabled={saving || loading}><FileUp size={16}/> {saving ? 'Enregistrement…' : 'Importer un export'}</button><button className="tax-notices-hero-refresh" onClick={refresh} disabled={loading || saving}><RefreshCw size={16}/> Actualiser</button><input ref={inputRef} type="file" accept=".json,application/json" hidden onChange={event => importFile(event.target.files?.[0])}/></div></div>
    </header>
    <div className="tax-notices-local-note"><Cloud size={17}/><span><strong>Stockage partagé NOVACAB.</strong> Aucune API fiscale externe : les imports sont enregistrés dans Supabase NOVACAB, avec accès limité aux dossiers autorisés par vos habilitations.</span></div>
    {error && <div className="tax-notices-error"><AlertCircle size={17}/>{error}<button onClick={() => setError('')} aria-label="Fermer"><X size={15}/></button></div>}
    {liveNotice && <div className="tax-notices-live"><Bell size={16}/>{liveNotice}<button onClick={() => setLiveNotice('')} aria-label="Fermer"><X size={15}/></button></div>}
    {notice && <div className="tax-notices-import-meta"><CheckCircle2 size={16}/>{notice}<button className="tax-notices-dismiss" onClick={() => setNotice('')} aria-label="Fermer"><X size={15}/></button></div>}
    {loading ? <div className="tax-notices-empty"><LoaderCircle size={25}/><p>Chargement des avis enregistrés…</p></div> : !data ? <div className="tax-notices-empty"><div className="tax-notices-empty-icon"><FileJson size={28}/></div><h2>Importer les données de Suivi Avis</h2><p>Depuis l'extension Suivi Avis, utilisez « Exporter en JSON », puis importez le fichier ici. Les avis seront rapprochés des dossiers NOVACAB grâce au SIREN et conservés pour les collaborateurs autorisés.</p><button className="primary-button" onClick={() => inputRef.current?.click()} disabled={saving}><FileUp size={16}/> Choisir un fichier JSON</button><small>Format accepté : suivi-avis/1 · PDF CFE inclus si disponibles · 100 Mo maximum</small></div> : <>
      <div className="tax-notices-import-meta"><CheckCircle2 size={16}/> Données partagées · campagne {data.annee || 'non précisée'} {data.genereLe ? `· généré le ${new Date(data.genereLe).toLocaleString('fr-FR')}` : ''} <span>{rows.length} dossier(s) accessibles</span></div>
      <nav className="tax-notices-tabs" aria-label="Navigation Suivi Avis">
        <button className={activeTab === 'overview' ? 'active' : ''} onClick={() => setActiveTab('overview')}>Vue d'ensemble</button>
        <button className={activeTab === 'dossiers' ? 'active' : ''} onClick={() => setActiveTab('dossiers')}>Dossiers <span>{rows.length}</span></button>
        <button className={activeTab === 'imports' ? 'active' : ''} onClick={() => setActiveTab('imports')}>Imports</button>
      </nav>
      {activeTab === 'overview' && <div className="tax-notices-overview">
        <div className="tax-notices-section-heading"><div><span className="eyebrow">PILOTAGE FISCAL</span><h2>Vue d'ensemble</h2><p>Indicateurs calculés à partir du dernier import accessible.</p></div><button className="secondary-button" onClick={() => setActiveTab('dossiers')}>Consulter les dossiers</button></div>
        <div className="tax-notices-kpis">
          <button type="button" onClick={() => { setFilter('all'); setActiveTab('dossiers'); }}><span>Dossiers importés</span><strong>{stats.dossiers}</strong><small>Campagne {data.annee || '—'}</small></button>
          <button type="button" onClick={() => { setFilter('withAvis'); setDossierView('table'); setPage(1); setActiveTab('dossiers'); }}><span>Avis recensés</span><strong>{stats.avis}</strong><small>{stats.avisImpayes} avis signalés impayés · filtrer les dossiers avec avis</small></button>
          <button type="button" onClick={() => { setFilter('urgent'); setActiveTab('dossiers'); }}><span>Actions urgentes</span><strong>{stats.actionsUrgentes}</strong><small>Urgence source ≥ 7 · cliquer pour filtrer</small></button>
          <button type="button" onClick={() => { setFilter('unpaid'); setActiveTab('dossiers'); }}><span>Avis impayés</span><strong>{stats.avisImpayes}</strong><small>Selon le statut transmis par la source</small></button>
          <button type="button" onClick={() => { setFilter('unmatched'); setActiveTab('dossiers'); }}><span>Dossiers à rapprocher</span><strong>{rows.filter(row => !row.client).length}</strong><small>Sans correspondance unique dans NOVACAB</small></button>
          <button type="button" onClick={() => { setWorkFilter('en_cours'); setDossierView('actions'); setActiveTab('dossiers'); }}><span>Actions NOVACAB en cours</span><strong>{workStats.inProgress}</strong><small>Actions opérationnelles en cours de traitement</small></button>
          <button type="button" onClick={() => { setWorkFilter('overdue'); setDossierView('actions'); setActiveTab('dossiers'); }}><span>Actions NOVACAB en retard</span><strong>{workStats.overdue}</strong><small>Échéance dépassée, hors actions terminées</small></button>
          <button type="button" onClick={() => { setWorkFilter('unassigned'); setDossierView('actions'); setActiveTab('dossiers'); }}><span>Actions non affectées</span><strong>{workStats.unassigned}</strong><small>À prendre en charge</small></button>
          <article className="tax-notices-kpi-static"><span>Créances et AMR importés</span><strong>{euro(stats.montantCreances + stats.montantAmr)}</strong><small>Montants déclarés dans l'export, non assimilés automatiquement à des dettes exigibles</small></article>
        </div>
        <div className="tax-notices-overview-bottom"><section><h3>Situation des rapprochements</h3><div className="tax-notices-progress"><span style={{width: `${rows.length ? rows.filter(row => row.client).length / rows.length * 100 : 0}%`}}/></div><p>{rows.filter(row => row.client).length} rapproché(s) · {rows.filter(row => !row.client).length} à vérifier</p></section><section><h3>À surveiller</h3><p>{stats.actionsUrgentes} action(s) avec urgence source ≥ 7</p><p>{stats.avisImpayes} avis marqués impayés dans l'export</p><p>{workStats.inProgress} action(s) NOVACAB en cours · {workStats.overdue} en retard</p></section></div>
      </div>}
      {activeTab === 'dossiers' && <>
      <div className="tax-notices-subnav"><button className={dossierView === 'table' ? 'active' : ''} onClick={() => setDossierView('table')}>Répertoire des dossiers <span>{visible.length}</span></button><button className={dossierView === 'actions' ? 'active' : ''} onClick={() => setDossierView('actions')}>Mes actions / Pilotage <span>{workStats.total}</span></button></div>
      {dossierView === 'table' ? <>
      <div className="tax-notices-toolbar"><label className="tax-notices-search"><Search size={16}/><input value={query} onChange={event => {setQuery(event.target.value);setPage(1);}} placeholder="Rechercher un client, un SIREN…"/></label><select aria-label="Filtrer par situation" value={filter} onChange={event => {setFilter(event.target.value);setPage(1);}}><option value="all">Tous les dossiers</option><option value="withAvis">Avec avis</option><option value="urgent">Actions urgentes source</option><option value="unpaid">Avis impayés</option><option value="unmatched">Non rapprochés</option></select><select aria-label="Filtrer par responsable" value={responsibleFilter} onChange={event => {setResponsibleFilter(event.target.value);setPage(1);}}><option value="all">Tous responsables</option><option value="none">Avec action non affectée</option> {teamMembers.map(person => <option key={person.id} value={person.id}>{person.nom}</option>)}</select><select aria-label="Filtrer par créance ou AMR" value={debtFilter} onChange={event => {setDebtFilter(event.target.value);setPage(1);}}><option value="all">Créances / AMR : tous</option><option value="debt">Avec créance</option><option value="amr">Avec AMR</option><option value="debt_amr">Avec créance ou AMR</option></select><select aria-label="Filtrer par année" value={yearFilter} onChange={event => {setYearFilter(event.target.value);setPage(1);}}><option value="all">Toutes les années</option>{years.map(year => <option key={year} value={year}>{year}</option>)}</select><select aria-label="Filtrer par taxe" value={taxFilter} onChange={event => {setTaxFilter(event.target.value);setPage(1);}}><option value="all">Toutes les taxes</option><option value="CFE">CFE uniquement (avis + créances)</option><option value="TF">Taxe foncière</option></select><select aria-label="Trier les dossiers" value={`${sortKey}:${sortDirection}`} onChange={event => {const [key,direction]=event.target.value.split(':');setSortKey(key);setSortDirection(direction);}}><option value="name:asc">Nom A → Z</option><option value="name:desc">Nom Z → A</option><option value="siren:asc">SIREN croissant</option><option value="avis:desc">Plus d'avis</option><option value="debt:desc">Plus de créances / AMR</option></select><button type="button" className="secondary-button" onClick={() => downloadTaxNoticeWorkbook(visible, { campaignYear: data.annee, importedAt: lastImport?.created_at ? new Date(lastImport.created_at).toLocaleString('fr-FR') : '', sourceGeneratedAt: data.genereLe ? new Date(data.genereLe).toLocaleString('fr-FR') : '' })} disabled={!visible.length}><FileSpreadsheet size={16}/> Exporter Excel ({visible.length})</button></div>
      <div className="tax-notices-table-wrap"><table className="tax-notices-table"><thead><tr><th>Dossier</th><th>SIREN</th><th>Responsable</th><th>Statut traitement</th><th>Avis</th><th>Actions source</th><th>Créances / AMR</th><th>Rapprochement</th></tr></thead><tbody>{pageRows.map(row => {const rowWork=workItems.filter(item=>String(item.client_id)===String(row.novacabClientId));const responsible=getDossierResponsible(row);const latestStatus=rowWork.find(item=>item.status!=='terminee')?.status || rowWork[0]?.status;return <tr key={row.siren} className="tax-notices-clickable-row" onClick={() => setSelectedSiren(row.siren)} tabIndex={0} onKeyDown={event => { if (event.key === 'Enter') setSelectedSiren(row.siren); }}><td><strong>{row.client?.nom || row.nom}</strong><small>{row.code || row.client?.code || 'Code dossier non fourni'}</small></td><td className="mono">{row.siren}</td><td>{responsible.name}</td><td>{latestStatus ? ({a_traiter:'À traiter',en_cours:'En cours',en_attente:'En attente',terminee:'Terminée'}[latestStatus]) : '—'}</td><td>{(row.avis || []).filter(item => taxFilter !== 'CFE' || isCfeTax(item.taxe)).length}<small>{(row.avis || []).filter(item => (taxFilter !== 'CFE' || isCfeTax(item.taxe)) && item.etatPaiement === 'impaye').length} impayé(s)</small></td><td>{(row.actions || []).length}<small>{(row.actions || []).filter(item => Number(item.urgence) >= 7).length} urgente(s)</small></td><td>{(row.creances||[]).filter(item => taxFilter !== 'CFE' || isCfeTax(item.impot)).length} créance(s){taxFilter === 'CFE' ? ' CFE' : ` · ${(row.amr||[]).length} AMR`}</td><td><span className={`tax-notices-match ${row.client ? 'matched' : 'unmatched'}`}>{row.client ? 'Dossier NOVACAB trouvé' : 'À rapprocher'}</span></td></tr>;})}</tbody></table>{visible.length === 0 && <div className="tax-notices-no-result">Aucun dossier ne correspond aux filtres.</div>}</div>
      <div className="tax-notices-pagination"><span>{visible.length ? `${(page-1)*pageSize+1}–${Math.min(page*pageSize,visible.length)} sur ${visible.length} dossiers` : '0 dossier'}</span><div><button className="secondary-button" disabled={page<=1} onClick={()=>setPage(value=>Math.max(1,value-1))}>Précédent</button><span>Page {Math.min(page,pageCount)} / {pageCount}</span><button className="secondary-button" disabled={page>=pageCount} onClick={()=>setPage(value=>Math.min(pageCount,value+1))}>Suivant</button></div></div>
      </> : <section className="tax-notices-action-centre"><div className="tax-notices-toolbar"><label className="tax-notices-search"><Search size={16}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Rechercher une action, un dossier, un SIREN…"/></label><select value={workFilter} onChange={event=>setWorkFilter(event.target.value)} aria-label="Filtrer les actions"><option value="all">Toutes les actions</option><option value="mine">Mes actions ouvertes</option><option value="overdue">En retard</option><option value="unassigned">Non affectées</option><option value="a_traiter">À traiter</option><option value="en_cours">En cours</option><option value="en_attente">En attente</option><option value="terminee">Terminées</option></select><select value={workAssigneeFilter} onChange={event=>setWorkAssigneeFilter(event.target.value)} aria-label="Collaborateur affecté"><option value="all">Tous les collaborateurs</option><option value="none">Non affectées</option>{teamMembers.map(person=><option key={person.auth_user_id} value={person.auth_user_id}>{person.nom}</option>)}</select></div><div className="tax-notices-work-summary"><article><span>Mes actions ouvertes</span><strong>{workStats.mine}</strong></article><article><span>En cours</span><strong>{workStats.inProgress}</strong></article><article><span>En retard</span><strong>{workStats.overdue}</strong></article><article><span>Non affectées</span><strong>{workStats.unassigned}</strong></article></div><div className="tax-notices-work-list">{workItemsVisible.map(item=>{const row=clientById.get(String(item.client_id));return <article key={item.id} className="tax-notices-work-item"><div className="tax-notices-work-item-head"><div><strong>{item.title}</strong><small>{row?.client?.nom || row?.nom || 'Dossier non présent dans le dernier import'} · SIREN {item.siren} · {item.due_date?`Échéance ${item.due_date}`:'Sans échéance'} · {teamMembers.find(person=>person.auth_user_id===item.assigned_to)?.nom || (item.assigned_to?'Collaborateur affecté':'Non affectée')}</small></div><div className="tax-notices-work-controls"><select aria-label={`Affectation de ${item.title}`} value={item.assigned_to||''} disabled={workSaving} onChange={event=>saveWorkItem(item,{assigned_to:event.target.value})}><option value="">Non affectée</option>{teamMembers.map(person=><option key={person.id} value={person.auth_user_id}>{person.nom}</option>)}</select><select aria-label={`Statut de ${item.title}`} value={item.status} disabled={workSaving} onChange={event=>saveWorkItem(item,{status:event.target.value})}><option value="a_traiter">À traiter</option><option value="en_cours">En cours</option><option value="en_attente">En attente</option><option value="terminee">Terminée</option></select>{row&&<button className="secondary-button" onClick={()=>{setSelectedSiren(row.siren);setDossierView('table');}}>Ouvrir dossier</button>}</div></div>{item.priority>=7 || (item.due_date && item.due_date<today && item.status!=='terminee') ? <div className="tax-notices-work-alert"><AlertCircle size={14}/>{item.priority>=7?'Priorité élevée':''}{item.due_date && item.due_date<today && item.status!=='terminee'?' · En retard':''}</div>:null}{item.description&&<p>{item.description}</p>}</article>;})}{!workItemsVisible.length&&<p className="tax-notices-muted">Aucune action ne correspond aux filtres.</p>}</div></section>}
      {selectedRow && <section className="tax-notices-detail"><div className="tax-notices-detail-head"><div className="tax-notices-detail-identity"><span className="tax-notices-detail-avatar"><Building2 size={23}/></span><div><div className="eyebrow">FICHE FISCALE DU DOSSIER</div><h2>{selectedRow.client?.nom || selectedRow.nom}</h2><div className="tax-notices-detail-meta"><span className="mono">SIREN {selectedRow.siren}</span><span className={selectedRow.client ? 'tax-notices-status-linked' : 'tax-notices-status-unlinked'}>{selectedRow.client ? 'Dossier NOVACAB rapproché' : 'Dossier non rapproché'}</span><span>Campagne {data.annee || '—'}</span></div></div></div><button className="secondary-button" onClick={() => setSelectedSiren(null)}><X size={15}/> Fermer</button></div><div className="tax-notices-detail-quickstats"><div><ReceiptText size={17}/><span>Avis fiscaux</span><strong>{(selectedRow.avis || []).filter(item => taxFilter !== 'CFE' || isCfeTax(item.taxe)).length}</strong></div><div><Wallet size={17}/><span>{taxFilter === 'CFE' ? 'Créances CFE' : 'Créances / AMR'}</span><strong>{(selectedRow.creances || []).filter(item => taxFilter !== 'CFE' || isCfeTax(item.impot)).length + (taxFilter === 'CFE' ? 0 : (selectedRow.amr || []).length)}</strong></div><div><ClipboardList size={17}/><span>Actions source</span><strong>{(selectedRow.actions || []).length}</strong></div><div><MapPinned size={17}/><span>Locaux fonciers</span><strong>{(selectedRow.locauxVl || []).length}</strong></div></div><details className="tax-notices-detail-disclosure" open><summary>Informations fiscales, avis et suivi opérationnel</summary><div className="tax-notices-detail-grid tax-notices-detail-grid-expanded">
        <article className="tax-notices-detail-card tax-notices-detail-card-identity"><h3><Building2 size={17}/> Identité du dossier</h3><div className="tax-notices-detail-item"><strong>{selectedRow.nom || 'Nom non fourni'}</strong><span>SIREN {selectedRow.siren}</span><small>Code dossier : {selectedRow.code || 'Non fourni'} · Collaborateur source : {selectedRow.collaborateur || selectedRow.collab || 'Non fourni'}</small><small>E-mail : {selectedRow.email || 'Non fourni'}</small><small>Comptes fiscaux consultés : {(selectedRow.comptes || []).length ? selectedRow.comptes.join(', ') : 'Non précisés'}</small><small>Rapprochement NOVACAB : {selectedRow.client ? (selectedRow.client.nom || selectedRow.client.name || 'Dossier rapproché') : 'Aucun rattachement unique'}</small></div><div className="tax-notices-detail-item"><strong>Traçabilité de l'import</strong><small>Campagne : {data.annee || 'Non précisée'} · Fichier généré : {data.genereLe ? new Date(data.genereLe).toLocaleString('fr-FR') : 'Date non fournie'}</small><small>Enregistrement du dossier : {selectedRow._importRecordCreatedAt ? new Date(selectedRow._importRecordCreatedAt).toLocaleString('fr-FR') : (lastImport?.created_at ? new Date(lastImport.created_at).toLocaleString('fr-FR') : 'Non disponible')}</small></div></article>
        <article className="tax-notices-detail-card tax-notices-detail-card-avis"><h3><ReceiptText size={17}/> Avis fiscaux ({(selectedRow.avis || []).length})</h3>{(selectedRow.avis || []).filter(item => taxFilter !== 'CFE' || isCfeTax(item.taxe)).map((item,index) => <div className="tax-notices-detail-item" key={item.id || `${item.taxe}-${item.annee}-${index}`}><strong>{item.taxe || 'Avis'} · {item.annee || 'Année inconnue'}{item.acompte ? ' · Acompte' : ''}</strong><span>Montant : {euro(item.montant)} · À payer : {euro(item.montantAPayer)}</span><small>Commune : {item.commune || '—'} · NIC : {item.nic || '—'}</small><small>Référence : {item.reference || '—'} · Rôle : {item.role || '—'}</small><small>Échéance : {item.dateLimite || '—'} · Prélèvement : {item.prelevement || 'Non précisé'}</small><small>État : {item.etatPaiement || 'Non précisé'} · Paiement : {item.paiement || '—'}</small>{item.montantN1 !== undefined && <small>Montant année précédente : {euro(item.montantN1)}</small>}{item.variation?.verdict && <small>Variation : {item.variation.verdict} {item.variation.pct !== undefined ? `(${item.variation.pct} %)` : ''}</small>}{item.cfe?.anomalies?.length > 0 && <small>Anomalies CFE : {item.cfe.anomalies.join(' · ')}</small>}{item.pdf && isCfeTax(item.taxe) && (taxNoticeDocuments.some(doc => String(doc.avis_id) === String(item.id)) ? taxNoticeDocuments.filter(doc => String(doc.avis_id) === String(item.id)).map(doc => <button key={doc.id} type="button" className="secondary-button tax-notices-pdf-button" onClick={() => openTaxNoticePdf(doc)}><Eye size={14}/> Consulter le PDF CFE <Download size={14}/></button>) : <small>{documentsLoading ? 'Recherche du PDF dans NOVACAB…' : 'PDF présent sur le poste source, mais non intégré à NOVACAB dans cet import.'}</small>)}</div>)}{!(selectedRow.avis || []).length && <p className="tax-notices-muted">Aucun avis fiscal.</p>}</article>
        <article className="tax-notices-detail-card tax-notices-detail-card-debts"><h3><Wallet size={17}/> {taxFilter === 'CFE' ? 'Créances CFE uniquement' : 'Créances et AMR'}</h3>{(selectedRow.creances || []).filter(item => taxFilter !== 'CFE' || isCfeTax(item.impot)).map((item,index) => <div className="tax-notices-detail-item" key={`c-${index}`}><strong>{item.impot || 'Créance'} · {item.annee || ''}</strong><span>Solde : {euro(item.solde)} · Montant dû : {euro(item.montantDu)}</span><small>{item.nature || ''} · Commune : {item.commune || '—'} · Échéance : {item.dateLimite || '—'}</small></div>)}{(taxFilter === 'CFE' ? [] : (selectedRow.amr || [])).map((item,index) => <div className="tax-notices-detail-item" key={`a-${index}`}><strong>AMR {item.numero || ''}</strong><span>Montant : {euro(item.montant)}</span><small>SIRET : {item.siret || '—'}</small></div>)}{!(selectedRow.creances || []).filter(item => taxFilter !== 'CFE' || isCfeTax(item.impot)).length && !(taxFilter === 'CFE' ? [] : (selectedRow.amr || [])).length && <p className="tax-notices-muted">{taxFilter === 'CFE' ? 'Aucune créance identifiée comme CFE dans la source.' : 'Aucune créance ni AMR.'}</p>}{taxFilter === 'CFE' && (selectedRow.amr || []).length > 0 && <p className="tax-notices-muted">{(selectedRow.amr || []).length} AMR masqué(s) : la source ne précise pas leur rattachement à la CFE.</p>}</article>
        <article className="tax-notices-detail-card tax-notices-detail-card-actions"><h3><ClipboardList size={17}/> Actions à suivre ({(selectedRow.actions || []).length})</h3>{(selectedRow.actions || []).map((item,index) => <div className="tax-notices-detail-item" key={item.id || index}><strong>{item.libelle || item.categorie || 'Action fiscale'}</strong><span>{item.echeance ? `Échéance : ${item.echeance}` : 'Sans échéance'} · Urgence {item.urgence ?? '—'}/10</span><small>Catégorie : {item.categorie || '—'} · {item.lieu || ''} {item.montant ? `· ${euro(item.montant)}` : ''}</small></div>)}{!(selectedRow.actions || []).length && <p className="tax-notices-muted">Aucune action ouverte.</p>}</article>
        <article className="tax-notices-detail-card tax-notices-detail-card-locals"><h3><MapPinned size={17}/> Locaux fonciers ({(selectedRow.locauxVl || []).length})</h3>{(selectedRow.locauxVl || []).map((item,index) => <div className="tax-notices-detail-item" key={item.invariant || index}><strong>{item.adresse || 'Adresse non fournie'}</strong><span>{item.ville || 'Commune non précisée'} · {item.statut || 'Statut non précisé'}</span><small>Invariant : {item.invariant || '—'} · Enjeu déclaré : {item.enjeu === undefined ? '—' : euro(item.enjeu)}</small>{item.phrase && <small>{item.phrase}</small>}</div>)}{!(selectedRow.locauxVl || []).length && <p className="tax-notices-muted">Aucun local foncier transmis dans cet export.</p>}</article>
      </div>
      <section className="tax-notices-workflow"><div className="tax-notices-section-heading"><div><span className="eyebrow">SUIVI OPÉRATIONNEL</span><h3>Actions, affectations et commentaires</h3><p>Le suivi est rattaché à ce dossier fiscal. Les actions importées restent distinctes des actions de traitement NOVACAB.</p></div></div>
        {!selectedRow.novacabClientId ? <p className="tax-notices-muted">Le suivi opérationnel est disponible uniquement pour un dossier rapproché sans ambiguïté avec NOVACAB.</p> : <>
          <form className="tax-notices-work-form" onSubmit={event => { event.preventDefault(); saveWorkItem(); }}>
            <label>Titre<input value={workTitle} onChange={event => setWorkTitle(event.target.value)} minLength={2} maxLength={240} required placeholder="Ex. Vérifier le paiement de la CFE"/></label>
            <label>Description<textarea value={workDescription} onChange={event => setWorkDescription(event.target.value)} maxLength={5000} rows={2} placeholder="Précisions et prochaines étapes"/></label>
            <label>Échéance<input type="date" value={workDueDate} onChange={event => setWorkDueDate(event.target.value)}/></label>
            <label>Priorité<select value={workPriority} onChange={event => setWorkPriority(event.target.value)}>{Array.from({length:10},(_,i)=><option key={i+1} value={String(i+1)}>{i+1}/10</option>)}</select></label>
            <label>Affecter à un collaborateur<select value={workAssignee} onChange={event => setWorkAssignee(event.target.value)}><option value="">Non affectée</option>{teamMembers.map(person => <option key={person.id} value={person.auth_user_id}>{person.nom}</option>)}</select><small>L’affectation est réservée aux profils habilités à gérer le portefeuille.</small></label>
            <button className="primary-button" type="submit" disabled={workSaving || workTitle.trim().length < 2}>{workSaving ? 'Enregistrement…' : 'Créer une action'}</button>
          </form>
          <div className="tax-notices-work-list">{workItems.filter(item => String(item.client_id) === String(selectedRow.novacabClientId)).map(item => <article key={item.id} className="tax-notices-work-item"><div className="tax-notices-work-item-head"><div><strong>{item.title}</strong><small>Priorité {item.priority}/10 · {item.due_date ? `Échéance ${item.due_date}` : 'Sans échéance'} · {teamMembers.find(person => person.auth_user_id === item.assigned_to)?.nom || (item.assigned_to ? 'Collaborateur affecté' : 'Non affectée')}</small></div><div className="tax-notices-work-controls"><select aria-label={`Affectation de ${item.title}`} value={item.assigned_to || ''} disabled={workSaving} onChange={event => saveWorkItem(item, { assigned_to: event.target.value })}><option value="">Non affectée</option>{teamMembers.map(person => <option key={person.id} value={person.auth_user_id}>{person.nom}</option>)}</select><select aria-label={`Statut de ${item.title}`} value={item.status} disabled={workSaving} onChange={event => saveWorkItem(item, { status: event.target.value })}><option value="a_traiter">À traiter</option><option value="en_cours">En cours</option><option value="en_attente">En attente</option><option value="terminee">Terminée</option></select></div></div>
            {(item.priority >= 7 || (item.due_date && item.due_date < new Date().toISOString().slice(0,10) && item.status !== 'terminee')) && <div className="tax-notices-work-alert"><AlertCircle size={14}/>{item.priority >= 7 ? 'Priorité élevée' : 'Échéance dépassée'}{item.due_date && item.due_date < new Date().toISOString().slice(0,10) && item.status !== 'terminee' ? ' · En retard' : ''}</div>}
            {item.description && <p>{item.description}</p>}
            <div className="tax-notices-work-comments">{(workComments[item.id] || []).map(comment => <p key={comment.id}><span>{comment.body}</span><small>{new Date(comment.created_at).toLocaleString('fr-FR')}</small></p>)}<form onSubmit={event => { event.preventDefault(); addWorkComment(item.id); }}><input value={commentDrafts[item.id] || ''} onChange={event => setCommentDrafts(current => ({ ...current, [item.id]: event.target.value }))} maxLength={4000} placeholder="Ajouter un commentaire…"/><button type="submit" disabled={workSaving || !String(commentDrafts[item.id] || '').trim()}>Commenter</button></form></div>
          </article>)}{!workItems.some(item => String(item.client_id) === String(selectedRow.novacabClientId)) && <p className="tax-notices-muted">Aucune action de suivi NOVACAB créée pour ce dossier.</p>}</div>
        </>}
      </section></details></section>}
      {calendar.length > 0 && <details className="tax-notices-calendar"><summary><CalendarDays size={18}/> Prochaines échéances importées ({calendar.length})</summary><div>{calendar.slice().sort((a,b) => String(a.date).localeCompare(String(b.date))).slice(0,8).map((item,index) => <article key={`${item.date}-${index}`}><strong>{dateLabel(item.date)}</strong><span>{item.titre}</span><small>{item.jours === undefined ? '' : item.jours < 0 ? `En retard de ${Math.abs(item.jours)} jour(s)` : item.jours === 0 ? "Aujourd'hui" : `Dans ${item.jours} jour(s)`}</small></article>)}</div></details>}
      </>}
      {activeTab === 'imports' && <section className="tax-notices-imports-panel"><div className="tax-notices-section-heading"><div><span className="eyebrow">SOURCES ET TRAÇABILITÉ</span><h2>Historique des imports</h2><p>Chaque import est un instantané indépendant. Les données antérieures ne sont jamais remplacées.</p></div><button className="primary-button" onClick={() => inputRef.current?.click()} disabled={saving}><FileUp size={16}/> Importer un export</button></div>
        <div className="tax-notices-history-list">{importHistory.map(item => <article key={item.id} className={item.id === lastImport?.id ? 'current' : ''}><div><strong>Campagne {item.campaign_year || 'non précisée'}</strong><small>{new Date(item.created_at).toLocaleString('fr-FR')} · fichier source {item.source_generated_at ? new Date(item.source_generated_at).toLocaleDateString('fr-FR') : 'sans date'}</small></div><div><strong>{item.saved_count}</strong><small>dossiers conservés</small></div><div><strong>{item.ignored_count}</strong><small>ignorés selon droits</small></div><button className="secondary-button" onClick={async () => { try { await loadImport(item.id); setActiveTab('dossiers'); setSelectedSiren(null); } catch (e) { setError(e?.message || 'Chargement impossible.'); } }}>Consulter</button></article>)}{!importHistory.length && <p className="tax-notices-muted">Aucun import enregistré.</p>}</div>
        <div className="tax-notices-compare"><div className="tax-notices-section-heading"><div><span className="eyebrow">ANALYSE DES ÉVOLUTIONS</span><h3>Comparer deux imports</h3><p>Comparaison des dossiers par SIREN et des avis par taxe, année et référence disponible.</p></div></div><div className="tax-notices-compare-controls"><label>Import de référence<select value={compareFrom} onChange={event => setCompareFrom(event.target.value)}><option value="">Sélectionner…</option>{importHistory.map(item => <option key={item.id} value={item.id}>{item.campaign_year || '—'} · {new Date(item.created_at).toLocaleString('fr-FR')}</option>)}</select></label><label>Import à comparer<select value={compareTo} onChange={event => setCompareTo(event.target.value)}><option value="">Sélectionner…</option>{importHistory.map(item => <option key={item.id} value={item.id}>{item.campaign_year || '—'} · {new Date(item.created_at).toLocaleString('fr-FR')}</option>)}</select></label><button className="primary-button" onClick={runComparison} disabled={comparing || !compareFrom || !compareTo || compareFrom === compareTo}>{comparing ? 'Comparaison…' : 'Comparer'}</button></div>
        {comparison && <><div className="tax-notices-compare-kpis">{[['Nouveaux dossiers',comparison.counts.newDossiers],['Dossiers disparus',comparison.counts.disappearedDossiers],['Nouveaux avis',comparison.counts.newAvis],['Montants/statuts modifiés',comparison.counts.modifiedAvis],['Avis disparus',comparison.counts.disappearedAvis],['Avis inchangés',comparison.counts.unchangedAvis]].map(([label,value]) => <article key={label}><span>{label}</span><strong>{value}</strong></article>)}</div><div className="tax-notices-compare-results">{comparison.newAvis.length > 0 && <section><h4>Nouveaux avis</h4>{comparison.newAvis.map((item,index)=><p key={`n${index}`}>{item.dossier} · {item.avis.taxe || 'Taxe non précisée'} {item.avis.annee || ''} · {item.avis.reference || item.avis.numeroAvis || 'Référence non fournie'}</p>)}</section>}{comparison.modifiedAvis.length > 0 && <section><h4>Avis modifiés</h4>{comparison.modifiedAvis.map((item,index)=><p key={`m${index}`}>{item.dossier} · {item.avis?.taxe || item.after?.taxe || 'Taxe'} {item.after?.annee || ''} · {item.fields.join(', ')} · {item.before?.montant === undefined ? 'non fourni' : euro(item.before.montant)} → {item.after?.montant === undefined ? 'non fourni' : euro(item.after.montant)}</p>)}</section>}{comparison.disappearedAvis.length > 0 && <section><h4>Avis absents du nouvel import</h4>{comparison.disappearedAvis.map((item,index)=><p key={`d${index}`}>{item.dossier} · {item.avis.taxe || 'Taxe'} {item.avis.annee || ''} · {item.avis.reference || item.avis.numeroAvis || 'Référence non fournie'}</p>)}</section>}{comparison.newDossiers.length > 0 && <p><strong>Nouveaux dossiers :</strong> {comparison.newDossiers.join(', ')}</p>}{comparison.disappearedDossiers.length > 0 && <p><strong>Dossiers absents du nouvel import :</strong> {comparison.disappearedDossiers.join(', ')}</p>}{!comparison.newAvis.length && !comparison.modifiedAvis.length && !comparison.disappearedAvis.length && !comparison.newDossiers.length && !comparison.disappearedDossiers.length && <p>Aucune différence détectée sur les données comparables.</p>}</div><p className="tax-notices-footnote">« Disparu » signifie absent du nouvel export comparé, pas supprimé des données fiscales ni preuve d'une extinction de dette. Les avis sans référence distinctive peuvent être difficiles à identifier individuellement ; les différences sont calculées uniquement sur les champs source.</p></>}
        </div></section>}
      {lastImport && <p className="tax-notices-footnote">Dernier import : {new Date(lastImport.created_at).toLocaleString('fr-FR')} · {lastImport.saved_count} dossier(s) enregistrés dans cet import.</p>}
    </>}
  </section>;
}
