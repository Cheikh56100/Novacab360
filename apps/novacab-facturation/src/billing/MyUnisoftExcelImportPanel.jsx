import React, { useMemo, useState } from 'react';
import { supabase } from '../supabase.js';
import { parseMyUnisoftExcel } from './myUnisoftExcel.js';

const money = value => new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(Number(value||0));
const key = value => String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLocaleLowerCase('fr');
const clientName = client => client?.raisonSociale || client?.raison_sociale || client?.nom || '';
function matchClient(invoice, clients, portfolio) {
  const available = clients.filter(c => String(c.portefeuilleId) === String(portfolio));
  const byCode = available.filter(c => key(c.codeClient || c.code_client || c.code) === key(invoice.dossier_number));
  if (byCode.length === 1) return byCode[0];
  if (byCode.length > 1) return null;
  const byName = available.filter(c => key(clientName(c)) === key(invoice.client_name));
  return byName.length === 1 ? byName[0] : null;
}

export default function MyUnisoftExcelImportPanel({ workspace, session, identity, settings, onClose, onImported }) {
  const portfolio = workspace?.member?.portefeuilleId;
  const clients = workspace?.clients || [];
  const [file,setFile] = useState(null), [rows,setRows] = useState([]), [busy,setBusy] = useState(false), [message,setMessage] = useState('');
  const prepared = useMemo(() => rows.map(invoice => ({ ...invoice, matchedClient: matchClient(invoice, clients, portfolio) })), [rows,clients,portfolio]);
  const matched = prepared.filter(x=>x.matchedClient).length;
  const unmatched = prepared.length-matched;
  async function selectFile(next) {
    setFile(next||null); setRows([]); setMessage('');
    if (!next) return;
    try {
      const parsed = await parseMyUnisoftExcel(next);
      setRows(parsed);
      setMessage(`${parsed.length} facture(s) détectée(s). Vérifiez les correspondances clients avant import.`);
    } catch (error) { setMessage(error.message || 'Lecture du fichier impossible.'); }
  }
  async function importInvoices() {
    if (!portfolio || !session?.user?.id || !prepared.length) return;
    if (unmatched) { setMessage(`${unmatched} facture(s) sans correspondance client. Corrigez les codes dossiers ou créez les fiches clients avant de poursuivre.`); return; }
    setBusy(true); setMessage('');
    let imported=0, duplicates=0, errors=0;
    const errorDetails=[];
    try {
      const existingRefs = new Set(), existingNumbers = new Set();
      for(let from=0;;from+=500){
        const {data,error}=await supabase.from('pilotage_invoices').select('source_reference,invoice_number').eq('portefeuille_id',portfolio).range(from,from+499);
        if(error) throw error;
        (data||[]).forEach(row=>{if(row.source_reference)existingRefs.add(row.source_reference);if(row.invoice_number)existingNumbers.add(row.invoice_number);});
        if(!data || data.length<500) break;
      }
      for (const invoice of prepared) {
        if (existingRefs.has(invoice.source_reference) || existingNumbers.has(invoice.invoice_number)) { duplicates++; continue; }
        const client=invoice.matchedClient;
        const lineRows=invoice.lines.map(line=>({
          category:line.category,designation:line.designation,period_label:line.period_label,periodicity:line.periodicity,
          quantity:line.quantity,unit_price_ht:line.unit_price_ht,discount_rate:line.discount_rate,vat_rate:line.vat_rate,
          total_ht:line.source_totals?.ht ?? Number(line.quantity)*Number(line.unit_price_ht),
          vat_amount:line.source_totals?.vat ?? Math.round(Number(line.source_totals?.ht ?? Number(line.quantity)*Number(line.unit_price_ht))*Number(line.vat_rate)/100*100)/100,
          total_ttc:line.source_totals?.ttc ?? (Number(line.source_totals?.ht ?? Number(line.quantity)*Number(line.unit_price_ht))+Number(line.source_totals?.vat||0)),
          source_totals:{ht:line.source_totals?.ht ?? Number(line.quantity)*Number(line.unit_price_ht),vat:line.source_totals?.vat ?? Math.round(Number(line.source_totals?.ht ?? Number(line.quantity)*Number(line.unit_price_ht))*Number(line.vat_rate)/100*100)/100,ttc:line.source_totals?.ttc ?? (Number(line.source_totals?.ht ?? Number(line.quantity)*Number(line.unit_price_ht))+Number(line.source_totals?.vat||0))},
          source_mission:line.source_mission,source_millesime:line.source_millesime,source_activity:line.source_activity,source_type:line.source_type
        }));
        const customer={id:client.id,name:clientName(client),siren:client.siren||'',siret:client.siret||'',address:client.adresse||client.address||'',address_extra:client.complementAdresse||'',postal_code:client.codePostal||client.postal_code||'',city:client.ville||client.city||'',country:client.pays||client.country||'France',vat_number:client.numeroTVA||client.vat_number||'',client_code:client.codeClient||client.code_client||client.code||invoice.dossier_number||''};
        const payload={
          portefeuille_id:portfolio,client_id:String(client.id),status:invoice.document_type==='credit_note'?'credited':'issued',invoice_number:invoice.invoice_number,issue_date:invoice.issue_date,
          currency:'EUR',client_snapshot:customer,company_snapshot:{...identity,logo_url:null},lines:lineRows,
          totals:invoice.source_totals,payment_terms:settings?.default_terms||'Paiement à 30 jours.',legal_mentions:settings?.legal_mentions||'',discount_note:settings?.discount_note||"Pas d'escompte pour paiement anticipé, passée la date d'échéance.",
          layout_snapshot:{template:'novacab-facture',source:'MyUnisoft Excel'},created_by:session.user.id,issued_at:`${invoice.issue_date}T12:00:00.000Z`,
          source_system:'myunisoft_excel',source_reference:invoice.source_reference,
          source_metadata:{client_name:invoice.client_name,dossier_number:invoice.dossier_number,ldm:invoice.ldm,source_row:invoice.source_row,original_totals:invoice.source_totals,document_type:invoice.document_type}
        };
        const {error}=await supabase.from('pilotage_invoices').insert(payload);
        if(error){
          if(error.code==='23505')duplicates++;
          else {
            errors++;
            const detail={piece:invoice.invoice_number,client:invoice.client_name,code:error.code||'?',message:error.message||'Erreur Supabase inconnue',details:error.details||'',hint:error.hint||''};
            errorDetails.push(detail);
            console.error('MyUnisoft Excel import error',detail);
          }
        }
        else imported++;
      }
      const firstErrors=errorDetails.slice(0,3).map(e=>`${e.piece} (${e.code}) : ${e.message}${e.details?` — ${e.details}`:''}`).join(' | ');
      const permissionError=errorDetails.some(e=>/row-level security|permission denied|not allowed/i.test(`${e.message} ${e.details}`));
      setMessage(`Reprise terminée : ${imported} facture(s) recréée(s), ${duplicates} doublon(s) ignoré(s), ${errors} erreur(s).${permissionError?' Les droits Supabase du compte ne permettent pas cette création.':''}${firstErrors?` Premières erreurs : ${firstErrors}`:''}`);
      if(imported) await onImported?.({imported,duplicates,errors});
    } catch(error) { setMessage(`Import interrompu : ${error.message||'erreur inconnue'}`); }
    finally { setBusy(false); }
  }
  return <section className="panel bill-list myu-excel-import">
    <div className="bill-list-head"><div><h3>Reprise des factures MyUnisoft</h3><p className="muted">Import Excel · reconstruction des lignes · génération des factures avec le modèle NOVACAB.</p></div><button className="text-button" onClick={onClose}>Fermer</button></div>
    <label className="bill-field"><span>Fichier Excel MyUnisoft (.xlsx)</span><input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={e=>selectFile(e.target.files?.[0])}/></label>
    {prepared.length>0&&<>
      <div className="bill-import-summary"><div><b>{prepared.length}</b><span>Factures détectées</span></div><div><b>{matched}</b><span>Clients reconnus</span></div><div><b>{unmatched}</b><span>À rapprocher</span></div><div><b>{money(prepared.reduce((sum,x)=>sum+x.source_totals.ttc,0))}</b><span>Total TTC</span></div></div>
      <div className="table-wrap"><table><thead><tr><th>Client</th><th>N° dossier</th><th>N° pièce</th><th>Date</th><th>Lignes</th><th className="right">TTC</th><th>Correspondance</th></tr></thead><tbody>{prepared.slice(0,100).map((invoice,i)=><tr key={`${invoice.source_reference}-${i}`}><td>{invoice.client_name}</td><td>{invoice.dossier_number}</td><td>{invoice.invoice_number}</td><td>{invoice.issue_date.split('-').reverse().join('/')}</td><td>{invoice.lines.length}</td><td className="right">{money(invoice.source_totals.ttc)}</td><td>{invoice.matchedClient?`✓ ${clientName(invoice.matchedClient)}`:'Client introuvable'}</td></tr>)}</tbody></table></div>
      {prepared.length>100&&<p className="muted">Aperçu limité aux 100 premières factures ; l’import porte sur les {prepared.length} factures.</p>}
      <button className="primary-button" onClick={importInvoices} disabled={busy||unmatched>0}>{busy?'Import en cours…':`Recréer ${prepared.length} facture(s) dans NOVACAB`}</button>
    </>}
    {message&&<div className="bridge-error" role="status">{message}</div>}
  </section>;
}
