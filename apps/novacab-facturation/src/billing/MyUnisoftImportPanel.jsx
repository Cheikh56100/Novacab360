import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '../supabase.js';
import { prepareMadImport, mimeFromName } from './myUnisoftMad.js';

const money = value => new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(Number(value||0));
const dateFr = value => value ? new Date(`${String(value).slice(0,10)}T12:00:00`).toLocaleDateString('fr-FR') : '—';
const safeName = value => String(value||'document').split(/[\\/]/).pop().replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,120) || 'document';
const clientName = client => client?.raisonSociale || client?.raison_sociale || client?.nom || client?.name || 'Client';
const safeExternalUrl = value => { try { const url=new URL(value); return url.protocol==='https:' ? url.href : ''; } catch { return ''; } };

export default function MyUnisoftImportPanel({ workspace, session }) {
  const portfolio = workspace?.member?.portefeuilleId;
  const clients = workspace?.clients || [];
  const [file,setFile] = useState(null), [extraFiles,setExtraFiles] = useState([]), [preview,setPreview] = useState(null);
  const [documents,setDocuments] = useState([]), [busy,setBusy] = useState(false), [message,setMessage] = useState('');
  const [filter,setFilter] = useState('all');
  const [signed,setSigned] = useState({});
  const counts = useMemo(() => ({
    sales: preview?.documents.filter(d=>d.direction==='sale').length||0,
    purchases: preview?.documents.filter(d=>d.direction==='purchase').length||0,
    credits: preview?.documents.filter(d=>d.document_type==='credit_note').length||0,
    attachments: preview?.documents.reduce((n,d)=>n+d.resolved_attachments.length,0)||0,
    unresolved: preview?.documents.reduce((n,d)=>n+d.resolved_attachments.filter(a=>!a.resolved&&a.type!=='URL').length,0)||0
  }),[preview]);

  async function loadDocuments(){
    if(!portfolio || !supabase) return;
    const {data,error} = await supabase.from('pilotage_myunisoft_documents').select('*').eq('portefeuille_id',portfolio).order('issue_date',{ascending:false}).limit(1000);
    if(error){setMessage(`${error.message} — vérifiez que la migration MyUnisoft est appliquée.`);return;}
    const rows=data||[];setDocuments(rows);
    const paths=rows.flatMap(row=>(row.attachment_paths||[]).map(item=>item.path).filter(Boolean));
    setSigned({});
    if(paths.length){
      const pairs=await Promise.all(paths.map(async path=>{const {data:result}=await supabase.storage.from('pilotage-myunisoft-attachments').createSignedUrl(path,3600);return [path,result?.signedUrl||''];}));
      setSigned(Object.fromEntries(pairs.filter(([,url])=>url)));
    }
  }
  useEffect(()=>{loadDocuments();},[portfolio]);

  async function selectFile(next){
    setFile(next||null);setPreview(null);setMessage('');
    if(!next)return;
    try{
      const result=await prepareMadImport({file:next,extraFiles});
      setPreview(result);
      if(!result.documents.length)setMessage('Le fichier MAD est valide, mais aucune écriture d’achat ou de vente avec pièce jointe n’a été détectée.');
    }catch(error){setMessage(error.message||'Lecture du fichier impossible.');}
  }
  async function addAttachments(next){
    const selected=Array.from(next||[]);setExtraFiles(selected);
    if(file && file.name.toLowerCase().endsWith('.json')){
      try{setPreview(await prepareMadImport({file,extraFiles:selected}));}catch(error){setMessage(error.message||'Lecture des pièces jointes impossible.');}
    }
  }

  async function importDocuments(){
    if(!portfolio||!session?.user?.id||!preview?.documents?.length)return;
    setBusy(true);setMessage('');
    let batchId=null, imported=0, duplicates=0, errors=0;
    try{
      const ids=preview.documents.map(d=>d.source_entry_id);
      const existing=new Set();
      for(let i=0;i<ids.length;i+=150){
        const {data,error}=await supabase.from('pilotage_myunisoft_documents').select('source_entry_id').eq('portefeuille_id',portfolio).in('source_entry_id',ids.slice(i,i+150));
        if(error)throw error;(data||[]).forEach(row=>existing.add(row.source_entry_id));
      }
      const fresh=preview.documents.filter(doc=>!existing.has(doc.source_entry_id));
      duplicates=preview.documents.length-fresh.length;
      if(!fresh.length){setMessage(`Aucun nouvel élément : ${duplicates} écriture(s) déjà importée(s).`);return;}
      const {data:batch,error:batchError}=await supabase.from('pilotage_myunisoft_import_batches').insert({
        portefeuille_id:portfolio,source_name:file?.name||'Export MAD',source_version:String(preview.metadata?.version||''),
        source_producer:String(preview.metadata?.producer||'MyUnisoft'),source_created_at:Number(preview.metadata?.createdAt)||null,
        total_entries:preview.totalEntries,duplicate_count:duplicates,created_by:session.user.id
      }).select('id').single();
      if(batchError)throw batchError;batchId=batch.id;
      for(const doc of fresh){
        const attachmentMeta=[], attachmentPaths=[];
        for(const [attachmentIndex,attachment] of doc.resolved_attachments.entries()){
          const meta={name:attachment.name,type:attachment.type,value:attachment.type==='BASE64'?'':attachment.value,origin:attachment.origin,download_status:'reference_only'};
          if(attachment.blob){
            const path=`${portfolio}/${batchId}/${safeName(doc.source_entry_id)}/${String(attachmentIndex+1).padStart(3,'0')}-${safeName(attachment.name)}`;
            const {error:uploadError}=await supabase.storage.from('pilotage-myunisoft-attachments').upload(path,attachment.blob,{upsert:false,contentType:attachment.blob.type||mimeFromName(attachment.name)});
            if(uploadError){meta.download_status='upload_error';meta.error=uploadError.message;errors++;}
            else {meta.download_status='stored';meta.storage_path=path;attachmentPaths.push({name:attachment.name,path});}
          } else if(attachment.type==='FILE') {meta.download_status='file_missing_from_archive';errors++;}
          else if(attachment.type==='BASE64') {meta.download_status='base64_invalid';errors++;}
          attachmentMeta.push(meta);
        }
        const payload={
          portefeuille_id:portfolio,batch_id:batchId,source_entry_id:doc.source_entry_id,source_invoice_number:doc.source_invoice_number,
          document_type:doc.document_type,direction:doc.direction,journal_name:doc.journal_name,journal_type:doc.journal_type,
          issue_date:doc.issue_date,due_date:doc.due_date,currency:doc.currency,party_name:doc.party_name,party_account:doc.party_account,
          totals:doc.totals,movements:doc.movements,attachments:attachmentMeta,attachment_paths:attachmentPaths,raw_entry:doc.raw_entry,created_by:session.user.id
        };
        const {error:insertError}=await supabase.from('pilotage_myunisoft_documents').insert(payload);
        if(insertError){if(insertError.code==='23505')duplicates++;else {errors++;console.error('MyUnisoft import row error',insertError);}}
        else imported++;
      }
      const {error:updateError}=await supabase.from('pilotage_myunisoft_import_batches').update({imported_count:imported,duplicate_count:duplicates,error_count:errors}).eq('id',batchId).eq('portefeuille_id',portfolio);
      if(updateError)throw updateError;
      setMessage(`Import terminé : ${imported} document(s) importé(s), ${duplicates} doublon(s) ignoré(s), ${errors} pièce(s) à vérifier.`);
      setPreview(null);setFile(null);setExtraFiles([]);await loadDocuments();
    }catch(error){setMessage(`Import interrompu : ${error.message||'erreur inconnue'}${batchId?' — le lot partiel reste consultable dans l’historique.':''}`);}
    finally{setBusy(false);}
  }

  async function assignClient(documentId,clientId){
    const {error}=await supabase.from('pilotage_myunisoft_documents').update({client_id:clientId||null}).eq('id',documentId).eq('portefeuille_id',portfolio);
    if(error)setMessage(error.message);else {setDocuments(rows=>rows.map(row=>row.id===documentId?{...row,client_id:clientId||null}:row));setMessage('Rattachement client enregistré.');}
  }

  const visible=documents.filter(doc=>filter==='all'||doc.direction===filter||(filter==='credits'&&doc.document_type==='credit_note'));
  return <section className="panel myu-import-panel">
    <div className="myu-panel-heading"><div><div className="eyebrow">TRANSFERT DEPUIS MYUNISOFT</div><h3>Importer les factures Dayboard</h3><p className="muted">Import MAD JSON ou archive ZIP MAD avec ses pièces jointes. Les documents originaux sont conservés séparément des factures NOVACAB.</p></div><button className="secondary-button" onClick={loadDocuments} disabled={busy}>Actualiser</button></div>
    <div className="myu-import-source">
      <label className="bill-field"><span>Fichier d’export MyUnisoft (.json ou .zip)</span><input type="file" accept=".json,.zip,application/json,application/zip" disabled={busy} onChange={e=>selectFile(e.target.files?.[0])}/></label>
      {file?.name.toLowerCase().endsWith('.json')&&<label className="bill-field"><span>Pièces jointes complémentaires (PDF, images…)</span><input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.tif,.tiff,.xml" disabled={busy} onChange={e=>addAttachments(e.target.files)}/><small className="muted">Sélectionnez les fichiers téléchargés depuis la GED si l’export JSON ne contient que des liens.</small></label>}
      <div className="myu-import-help"><b>Format attendu</b><span>Un export MAD complet (version 1.0.0) contenant <code>data.entries</code>. Pour récupérer les PDF, privilégiez l’archive ZIP avec les fichiers associés ; les liens GED restent référencés lorsqu’ils ne sont pas inclus.</span></div>
    </div>
    {message&&<div className="bridge-error" role="status">{message}</div>}
    {preview&&<div className="myu-preview"><div className="myu-preview-head"><div><b>Vérification avant import</b><span className="muted">{file?.name} · {preview.totalEntries} écritures dans l’export</span></div><button className="primary-button" onClick={importDocuments} disabled={busy||!preview.documents.length}>{busy?'Import en cours…':'Importer les documents'}</button></div>
      <div className="myu-stats"><div><b>{preview.documents.length}</b><span>Documents reconnus</span></div><div><b>{counts.sales}</b><span>Ventes</span></div><div><b>{counts.purchases}</b><span>Achats</span></div><div><b>{counts.credits}</b><span>Avoirs détectés</span></div><div><b>{counts.attachments}</b><span>Pièces jointes</span></div></div>
      {counts.unresolved>0&&<p className="myu-warning">{counts.unresolved} pièce(s) de type File/Base64 ne sont pas résolues. Vérifiez le contenu de l’archive avant l’import.</p>}
      <div className="table-wrap"><table><thead><tr><th>Type</th><th>Référence</th><th>Tiers</th><th>Date</th><th>HT</th><th>TVA</th><th>TTC</th><th>Pièces</th></tr></thead><tbody>{preview.documents.slice(0,12).map((doc,i)=><tr key={`${doc.source_entry_id}-${i}`}><td>{doc.document_type==='credit_note'?'Avoir':doc.direction==='sale'?'Vente':doc.direction==='purchase'?'Achat':'Autre'}</td><td>{doc.source_invoice_number}</td><td>{doc.party_name}</td><td>{dateFr(doc.issue_date)}</td><td>{money(doc.totals.ht)}</td><td>{money(doc.totals.vat)}</td><td>{money(doc.totals.ttc)}</td><td>{doc.resolved_attachments.length} ({doc.resolved_attachments.filter(a=>a.resolved).length} récupérée(s))</td></tr>)}</tbody></table></div>
      {preview.documents.length>12&&<small className="muted">Aperçu limité aux 12 premiers documents. L’import portera sur l’ensemble des {preview.documents.length} documents reconnus.</small>}
    </div>}
    <div className="myu-history"><div className="myu-history-heading"><div><h3>Documents importés</h3><p className="muted">Historique conservé pour ce portefeuille uniquement.</p></div><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Tous</option><option value="sale">Ventes</option><option value="purchase">Achats</option><option value="credits">Avoirs</option></select></div>
      {!visible.length?<p className="muted">Aucun document MyUnisoft importé pour le moment.</p>:<div className="table-wrap"><table><thead><tr><th>Référence</th><th>Type</th><th>Tiers</th><th>Date</th><th>TTC</th><th>Client NOVACAB</th><th>Pièces jointes</th></tr></thead><tbody>{visible.map(doc=><tr key={doc.id}><td><b>{doc.source_invoice_number}</b><small className="muted">{doc.journal_name}</small></td><td>{doc.document_type==='credit_note'?'Avoir':doc.direction==='sale'?'Vente':doc.direction==='purchase'?'Achat':'Autre'}</td><td>{doc.party_name}<small className="muted">{doc.party_account}</small></td><td>{dateFr(doc.issue_date)}</td><td>{money(doc.totals?.ttc)}</td><td><select aria-label={`Associer ${doc.source_invoice_number} à un client`} value={doc.client_id||''} onChange={e=>assignClient(doc.id,e.target.value)}><option value="">À associer…</option>{clients.map(client=><option key={client.id} value={client.id}>{clientName(client)}</option>)}</select></td><td>{(doc.attachment_paths||[]).map((item,i)=><a key={`${item.path}-${i}`} className="myu-file-link" href={signed[item.path]||'#'} target="_blank" rel="noreferrer" onClick={e=>{if(!signed[item.path])e.preventDefault();}}>{item.name}</a>)}{(doc.attachments||[]).filter(a=>a.type==='URL'&&safeExternalUrl(a.value)).map((item,i)=><a key={`${item.value}-${i}`} className="myu-file-link" href={safeExternalUrl(item.value)} target="_blank" rel="noreferrer">{item.name} · GED</a>)}{!(doc.attachment_paths||[]).length&&!(doc.attachments||[]).some(a=>a.type==='URL'&&safeExternalUrl(a.value))?(doc.attachments||[]).length?'Pièce non récupérée':'Aucun PDF':null}</td></tr>)}</tbody></table></div>}
    </div>
  </section>;
}
