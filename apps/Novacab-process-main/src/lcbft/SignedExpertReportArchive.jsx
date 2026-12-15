import React, { useEffect, useRef, useState } from 'react';
import { Archive, CheckCircle2, Download, FileCheck2, LoaderCircle, Upload } from 'lucide-react';
import { supabase } from '../supabase';
import { toLocalDateOnly } from '../strategic/dateOnly';

const DOCUMENT_TYPE = 'Fiche de synthèse LCB-FT signée';
const MAX_SIZE = 15 * 1024 * 1024;
const fmtDate = value => value ? new Date(`${value}T12:00:00`).toLocaleDateString('fr-FR') : '—';

export default function SignedExpertReportArchive({ caseRow, client }) {
  const inputRef = useRef(null);
  const [documents, setDocuments] = useState([]);
  const [expertName, setExpertName] = useState('');
  const [signedAt, setSignedAt] = useState(toLocalDateOnly());
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const portfolioId = String(caseRow?.portefeuille_id || '');
  const clientId = String(client?.id || '');

  async function loadDocuments() {
    if (!portfolioId || !clientId) { setLoading(false); return; }
    setLoading(true);
    const { data, error: queryError } = await supabase.from('pilotage_client_documents')
      .select('id,name,document_type,storage_path,mime_type,size_bytes,added_at,comment')
      .eq('portefeuille_id', portfolioId).eq('client_id', clientId)
      .eq('document_type', DOCUMENT_TYPE).ilike('comment', `%Dossier LCB-FT : ${caseRow.id}%`).order('added_at', { ascending: false });
    if (queryError) setError(`Chargement des PDF signés impossible : ${queryError.message}`);
    else setDocuments(data || []);
    setLoading(false);
  }

  useEffect(() => { loadDocuments(); }, [portfolioId, clientId]);

  async function archiveFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(''); setNotice('');
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Seuls les fichiers PDF signés sont acceptés.'); event.target.value = ''; return;
    }
    if (file.size > MAX_SIZE) {
      setError('Le PDF dépasse la limite de 15 Mo.'); event.target.value = ''; return;
    }
    if (!expertName.trim() || !signedAt) {
      setError('Indiquez le nom de l’expert signataire et la date de signature.'); event.target.value = ''; return;
    }
    setBusy(true);
    let storagePath = '';
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!authData?.user?.id) throw new Error('Votre session a expiré. Reconnectez-vous avant l’archivage.');
      const safeName = file.name.replace(/[^\p{L}\p{N}._-]+/gu, '_');
      storagePath = `${portfolioId}/${clientId}/${crypto.randomUUID()}-${safeName}`;
      const { error: uploadError } = await supabase.storage.from('pilotage-client-documents')
        .upload(storagePath, file, { contentType: 'application/pdf', upsert: false });
      if (uploadError) throw uploadError;
      const archiveComment = [
        `Dossier LCB-FT : ${caseRow.id}`,
        `Expert signataire : ${expertName.trim()}`,
        `Date de signature : ${signedAt}`,
        comment.trim() ? `Note : ${comment.trim()}` : ''
      ].filter(Boolean).join('\n');
      const { data, error: insertError } = await supabase.from('pilotage_client_documents').insert({
        portefeuille_id: portfolioId, client_id: clientId, name: file.name,
        document_type: DOCUMENT_TYPE, storage_path: storagePath, mime_type: 'application/pdf',
        size_bytes: file.size, comment: archiveComment, created_by: authData.user.id
      }).select('id,name,document_type,storage_path,mime_type,size_bytes,added_at,comment').single();
      if (insertError) throw insertError;
      setDocuments(rows => [data, ...rows]);
      setNotice('PDF signé archivé dans les documents du client et associé à ce dossier LCB-FT.');
      setComment('');
      if (inputRef.current) inputRef.current.value = '';
    } catch (uploadError) {
      if (storagePath) await supabase.storage.from('pilotage-client-documents').remove([storagePath]);
      setError(uploadError.message || 'Archivage du PDF signé impossible.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function openDocument(doc) {
    setError('');
    const popup = window.open('about:blank', '_blank');
    if (!popup) { setError('Le navigateur a bloqué la fenêtre. Autorisez les fenêtres surgissantes pour consulter le PDF.'); return; }
    const { data, error: urlError } = await supabase.storage.from('pilotage-client-documents').createSignedUrl(doc.storage_path, 300);
    if (urlError) { popup.close(); setError(`Ouverture du PDF impossible : ${urlError.message}`); return; }
    popup.opener = null;
    popup.location.href = data.signedUrl;
  }

  return <section className="er-archive">
    <div className="er-archive-heading"><span className="er-archive-icon"><Archive size={17}/></span><div><h3>Archiver le PDF signé par l’expert</h3><p>Importez le document signé pour le conserver dans les pièces du client, avec son nom et sa date de signature.</p></div></div>
    <div className="er-archive-fields">
      <label>Nom de l’expert signataire<input value={expertName} onChange={e=>setExpertName(e.target.value)} placeholder="Nom et prénom" maxLength={160}/></label>
      <label>Date de signature<input type="date" value={signedAt} onChange={e=>setSignedAt(e.target.value)}/></label>
      <label className="er-archive-note">Note (facultative)<input value={comment} onChange={e=>setComment(e.target.value)} placeholder="Ex. : réserves ou référence du visa" maxLength={500}/></label>
    </div>
    <div className="er-archive-actions"><input ref={inputRef} type="file" accept="application/pdf,.pdf" onChange={archiveFile} hidden/><button type="button" className="secondary-button" onClick={()=>inputRef.current?.click()} disabled={busy || !expertName.trim() || !signedAt}><Upload size={15}/>{busy?'Archivage…':'Choisir le PDF signé'}</button><span>PDF uniquement · 15 Mo maximum · stockage privé</span></div>
    {error && <p className="er-archive-error" role="alert">{error}</p>}
    {notice && <p className="er-archive-success" role="status"><CheckCircle2 size={15}/>{notice}</p>}
    <div className="er-archive-list"><div className="er-archive-list-title"><strong>PDF signés archivés</strong><span>{documents.length}</span></div>
      {loading ? <p className="er-archive-muted"><LoaderCircle size={14}/> Chargement des archives…</p> : documents.length ? documents.map(doc => {
        const expert = doc.comment?.match(/Expert signataire : (.+)/)?.[1] || 'Expert non renseigné';
        const signed = doc.comment?.match(/Date de signature : (\d{4}-\d{2}-\d{2})/)?.[1];
        return <div className="er-archive-doc" key={doc.id}><FileCheck2 size={17}/><div><strong>{doc.name}</strong><small>{expert} · Signé le {fmtDate(signed)} · Archivé le {fmtDate(doc.added_at)}</small></div><button type="button" className="mini-action" onClick={()=>openDocument(doc)} aria-label={`Ouvrir ${doc.name}`}><Download size={14}/> Ouvrir</button></div>;
      }) : <p className="er-archive-muted">Aucun PDF signé archivé pour ce client et ce dossier.</p>}
    </div>
  </section>;
}
