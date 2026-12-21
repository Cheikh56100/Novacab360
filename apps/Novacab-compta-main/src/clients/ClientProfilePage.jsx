import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { lookupNafActivityLabel } from './nafActivity';
import { buildBillingSuspensionUpdate, resolveVatBillingRate } from './clientBillingRules';
import { FileSignature, Activity, ArrowLeft, Building2, CalendarClock, Check, ChevronRight, CircleAlert, Download, FileText, Globe, Landmark, Loader2, Plus, RefreshCw, Save, Search, ShieldCheck, Trash2, Users, Wallet, KeyRound, ReceiptText } from 'lucide-react';
import { supabase } from '../supabase';
import { fetchAllPages } from '../utils/fetchAllPages';
import EngagementLettersPanel from '../engagement/EngagementLettersPanel';
import SharePointLettersPanel from '../engagement/SharePointLettersPanel';
import { EMPTY_PROFILE, completeness, mapSearchResult, mergeEnrichment, normalizeLegalForm } from './clientProfile';
import { makeClientDocx, makeClientPdf, makeClientXlsx, CLIENT_KNOWLEDGE_SECTIONS } from './clientKnowledgeDocuments';
import { calculateInstallment, getFiscalModuleState, readFiscalTracking, updateFiscalModuleState } from '../tax/fiscalTracking';
import './client-profile.css';
import ClientTeamAssignmentsPanel from './ClientTeamAssignmentsPanel';
import ClientHealthProfileSection from './ClientHealthProfileSection';

// Référentiels partagés par les deux applications pour éviter les champs libres
// et garantir une valeur cohérente entre Process et Compta.
const ACCOUNTING_SOFTWARE_OPTIONS = ['ACD', 'Agiris', 'Cador', 'Cegid', 'EBP', 'Fulll', 'ISACOMPTA', 'MyUnisoft', 'Pennylane', 'Sage', 'Tiime', 'Quadratus / Quadra', 'Excel', 'Autre'];
const DOSSIER_STATUS_OPTIONS = [
  { value: 'actif', label: 'Actif' },
  { value: 'inactif', label: 'Inactif' },
];

const TABS = [
  ['company','Entreprise',Building2],['ebics','Banques & EBICS',Landmark],['finance','Finances',Wallet],
  ['followup','Contacts & suivi',Users],['fiscal','Fiscalité',ReceiptText],['documents','Fiche client',FileText],['vault','Coffre fort',KeyRound],
];
const LEGAL_ID_FIELDS = [
  ['legal_name','Raison sociale'],['capital','Capital social (€)'],
  ['siren','SIREN'],['siret','SIRET du siège'],['naf_code','Code NAF / APE'],['creation_date','Date de création','date'],['administrative_status','État administratif'],
];
const LEGAL_SELECT_FIELDS = [['legal_form','Forme juridique',['EI','EURL','SARL','SAS','SASU','SCI','SCM','SELARL','SNC','Association']]];
const TAX_PROFILE_FIELDS = [['tax_regime','Régime fiscal',['IS — Impôt sur les sociétés','IR — Impôt sur le revenu']],['tax_imposition','Régime d’imposition',['À renseigner','Réel simplifié — IS','Réel normal — IS']],['tax_category','Catégorie fiscale',['Auto-détection','BIC — bénéfices industriels et commerciaux','BNC — bénéfices non commerciaux','BA — bénéfices agricoles','EI — entreprise individuelle','IS — société à l’IS']],['first_fiscal_year_type','Premier exercice',[{value:'court_31_12',label:'Court'},{value:'long_personnalise',label:'Long'}]]];
const LEGAL_ADDRESS_FIELDS = [['head_office','Adresse du siège'],['address_extra','Complément'],['postal_code','Code postal'],['city','Ville'],['country','Pays']];
const CONTACT_TYPES = ['Contact principal','Facturation','Administratif','Comptabilité','Opérationnel','Autre'];
const DOC_TYPES = ['Fiche client','Extrait Kbis','Statuts','Attestation de vigilance','Attestation fiscale','RIB','Organigramme','Comptes annuels','Contrat','Document commercial','Autre'];
const legalFormOption = value => {
  const v=String(value||'').toLowerCase();
  if (/association/.test(v)) return 'Association';
  if (/société civile immobilière|\\bsci\\b/.test(v)) return 'SCI';
  if (/société civile de moyens|\\bscm\\b/.test(v)) return 'SCM';
  if (/selarl/.test(v)) return 'SELARL';
  if (/sasu/.test(v)) return 'SASU';
  if (/société par actions simplifiée|\\bsas\\b/.test(v)) return 'SAS';
  if (/eurl/.test(v)) return 'EURL';
  if (/sarl|responsabilité limitée/.test(v)) return 'SARL';
  if (/société en nom collectif|\\bsnc\\b/.test(v)) return 'SNC';
  if (/entrepreneur individuel|\\bei\\b/.test(v)) return 'EI';
  return value || '';
};
const fmt = v => v ? new Date(v).toLocaleDateString('fr-FR') : '—';

export default function ClientProfilePage({ client, member, userId, onBack, onDelete, onOpenDocumentary, renderVault, onClientUpdated }) {
  const portfolioId = String(member?.portefeuilleId || member?.portefeuille_id || client?.portefeuilleId || client?.portefeuille_id || '');
  const [tab,setTab] = useState('company');
  const [profile,setProfile] = useState(EMPTY_PROFILE);
  const [accountingSoftware,setAccountingSoftware] = useState(String(client?.logiciel || client?.raw_data?.logiciel || ''));
  const [dossierStatus,setDossierStatus] = useState(String(client?.statutDossier || 'actif').toLowerCase());
  const [billingSuspended,setBillingSuspended] = useState(false);
  const [billingWasSuspended,setBillingWasSuspended] = useState(false);
  const [billingSuspensionReason,setBillingSuspensionReason] = useState('');
  const [billingSuspensionExpectedResumeDate,setBillingSuspensionExpectedResumeDate] = useState('');
  const [billingResumeReason,setBillingResumeReason] = useState('');
  const [billingSuspensionHistory,setBillingSuspensionHistory] = useState([]);
  const [documents,setDocuments] = useState([]);
  const [feeHistory,setFeeHistory] = useState([]);
  const [clientBudgets,setClientBudgets] = useState([]);
  const [commercialDocs,setCommercialDocs] = useState([]);
  const [ebicsBanks,setEbicsBanks] = useState([]);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [lookup,setLookup] = useState(client?.siren || client?.siret || '');
  const [enriching,setEnriching] = useState(false);
  const [proposal,setProposal] = useState(null);
  const [uploading,setUploading] = useState(false);
  const [deleting,setDeleting] = useState(false);
  const [socialEnabled,setSocialEnabled] = useState(client?.raw_data?.socialManagementEnabled===true);
  const [socialSaving,setSocialSaving] = useState(false);

  const load = useCallback(async () => {
    if (!supabase || !client?.id || !portfolioId) { setLoading(false); return; }
    setLoading(true); setError('');
    try {
      if (client.portefeuilleId && String(client.portefeuilleId) !== portfolioId) throw new Error('Ce client ne relève pas du portefeuille actif. Les données complémentaires ne sont pas accessibles.');
      const [p,d,clientRecord] = await Promise.all([
        supabase.from('pilotage_client_profiles').select('*').eq('portefeuille_id',portfolioId).eq('client_id',String(client.id)).maybeSingle(),
        supabase.from('pilotage_client_documents').select('*').eq('portefeuille_id',portfolioId).eq('client_id',String(client.id)).order('added_at',{ascending:false}),
        supabase.from('clients').select('id,data,sync_version').eq('id',client.id).eq('portefeuille_id',String(portfolioId)).single(),
      ]);
      if (p.error) throw p.error; if (d.error) throw d.error; if (clientRecord.error) throw clientRecord.error;
      const row=p.data||{};
      const savedLegal = row.legal || {};
      // Novacab est la source de référence pour l'identité du dossier. Les
      // anciennes valeurs enregistrées dans Process ne doivent jamais écraser
      // une raison sociale, un SIREN/SIRET ou une forme juridique plus récente.
      // Les champs absents de Novacab restent récupérables depuis le profil enrichi.
      const raw={...(client.data&&typeof client.data==='object'?client.data:{}),...(client.raw_data&&typeof client.raw_data==='object'?client.raw_data:{}),...(clientRecord.data?.data&&typeof clientRecord.data.data==='object'?clientRecord.data.data:{})};
      const administration = clientRecord.data?.data?.administration || raw.administration || {};
      setAccountingSoftware(String(clientRecord.data?.data?.logiciel || raw.logiciel || client.logiciel || '').trim());
      setDossierStatus(String(raw.statutDossier || client.statutDossier || 'actif').toLowerCase());
      setBillingSuspended(raw.billingSuspended === true);
      setBillingWasSuspended(raw.billingSuspended === true);
      setBillingSuspensionReason(String(raw.billingSuspensionReason || ''));
      setBillingSuspensionExpectedResumeDate(String(raw.billingSuspensionExpectedResumeDate || ''));
      setBillingResumeReason(String(raw.billingResumeReason || ''));
      setBillingSuspensionHistory(Array.isArray(raw.billingSuspensionHistory) ? raw.billingSuspensionHistory : []);
      const savedEbicsBanks = administration?.tools?.ebicsBanks;
      setEbicsBanks(Array.isArray(savedEbicsBanks) ? savedEbicsBanks : []);
      const legalForm = legalFormOption(normalizeLegalForm(client.formeJuridique)
        || normalizeLegalForm(client.forme_juridique)
        || normalizeLegalForm(client.forme)
        || normalizeLegalForm(raw.legalForm)
        || normalizeLegalForm(savedLegal.legal_form));
      setProfile({ ...EMPTY_PROFILE, legal:{...savedLegal, legal_name:client.nom || savedLegal.legal_name || '', siren:client.siren || savedLegal.siren || '', siret:client.siret || savedLegal.siret || '', legal_form:legalForm || '', capital:savedLegal.capital||raw.capital||client.capital||'', naf_code:savedLegal.naf_code||raw.nafCode||raw.codeNaf||client.nafCode||'', creation_date:savedLegal.creation_date||raw.companyCreationDate||'', tax_regime:savedLegal.tax_regime||raw.taxRegime||'', tax_imposition:savedLegal.tax_imposition||raw.taxImposition||'À renseigner', tax_category:savedLegal.tax_category||raw.taxCategory||'Auto-détection', sector:savedLegal.sector||raw.sector||'', first_fiscal_year_type:savedLegal.first_fiscal_year_type||raw.firstFiscalYearType||'court_31_12', first_fiscal_year_end:savedLegal.first_fiscal_year_end||raw.firstFiscalYearEnd||'', vat_regime:savedLegal.vat_regime||raw.tvaRegime||'', vat_periodicity:savedLegal.vat_periodicity||raw.tvaPeriodicite||'', vat_due_day:savedLegal.vat_due_day||raw.tvaExig||'',vat_billing_rate:savedLegal.vat_billing_rate ?? (raw.tauxTvaFacture != null ? Number(raw.tauxTvaFacture) : resolveVatBillingRate({ vatRegime: savedLegal.vat_regime || raw.tvaRegime }) * 100), accounting_regime:savedLegal.accounting_regime||raw.regimeBilan||raw.accountingRegime||'', fiscal_year_start:savedLegal.fiscal_year_start||raw.dateOuvertureExercice||raw.fiscalYearStart||'', fiscal_year_end:savedLegal.fiscal_year_end||raw.dateClotureExercice||raw.fiscalYearEnd||'', closing_date:savedLegal.closing_date||raw.dateCloture||raw.closingDate||'',fiscal_tracking:readFiscalTracking({raw_data:{fiscaliteSuivi:raw.fiscaliteSuivi},fiscal_tracking:savedLegal.fiscal_tracking})}, activity:row.activity||{main_activity:raw.activity||client.activity||'',naf_label:raw.activity||client.activity||'',sector:raw.sector||client.sector||''}, leaders:row.leaders||[], shareholders:row.shareholders||[], beneficial_owners:row.beneficial_owners||[], financials:row.financials||[], contacts:row.contacts||[], relationship:{...(row.relationship||{}),sharepoint_url:row.relationship?.sharepoint_url||client.sharepointUrl||raw.sharepointUrl||raw.sharepoint_url||raw.lienSharepoint||raw.lien_sharepoint||''}, source_meta:row.source_meta||{}, client_knowledge:row.client_knowledge||{}, honoraires:row.honoraires||{} });
      // Complète automatiquement les anciennes fiches à partir du code APE.
      // Une activité déjà renseignée manuellement reste prioritaire.
      const activityCode = savedLegal.naf_code || raw.nafCode || raw.codeNaf || client.nafCode || '';
      const currentActivity = row.activity || {};
      const currentActivityLabel = currentActivity.main_activity || currentActivity.naf_label || raw.activity || client.activity || '';
      if (!currentActivityLabel && activityCode) {
        lookupNafActivityLabel(activityCode).then(async label => {
          if (!label) return;
          try {
            const { data: authData } = await supabase.auth.getUser();
            const { data: latest } = await supabase.from('pilotage_client_profiles').select('activity').eq('portefeuille_id',portfolioId).eq('client_id',String(client.id)).maybeSingle();
            const latestActivity = latest?.activity && typeof latest.activity === 'object' ? latest.activity : {};
            if (latestActivity.main_activity || latestActivity.naf_label) return;
            const { error: activitySaveError } = await supabase.from('pilotage_client_profiles').upsert({
              portefeuille_id: portfolioId, client_id: String(client.id), activity: { ...latestActivity, main_activity: label, naf_label: label },
              updated_by: authData?.user?.id || null, updated_at: new Date().toISOString(),
            }, { onConflict: 'portefeuille_id,client_id' });
            if (!activitySaveError) setProfile(current => ({ ...current, activity: { ...(current.activity || {}), main_activity: label, naf_label: label } }));
          } catch { /* l'enrichissement ne doit pas bloquer l'ouverture de la fiche */ }
        });
      }
      setDocuments(d.data||[]);
      const budgets = await fetchAllPages(() => supabase.from('process_client_budgets')
        .select('id,budget_year,client_name,cdm,billing_mode,bilan_ag_mode,invoice_count,box_ht,bilan_ag_ht,payroll_count,unit_price_ht,payroll_ht,accounting_ht,bilan_ag_monthly_ht,total_accounting_monthly_ht,total_monthly_ht,annual_payroll_ht,annual_accounting_ht,annual_total_ht,annual_accounting_ttc,annual_total_ttc,vat_billing_rate,dossier_status')
        .eq('portefeuille_id',portfolioId).eq('client_id',String(client.id)).order('budget_year',{ascending:false}));
      setClientBudgets(budgets);
      const historyResult=await supabase.from('pilotage_client_fee_history').select('id,honoraires,effective_date,recorded_at,change_type').eq('portefeuille_id',portfolioId).eq('client_id',String(client.id)).order('effective_date',{ascending:false}).order('recorded_at',{ascending:false}).limit(100);
      if(!historyResult.error)setFeeHistory(historyResult.data||[]);
      const [q,i]=await Promise.all([
        supabase.from('pilotage_quotes').select('id,quote_number,status,issue_date,totals').eq('portefeuille_id',portfolioId).eq('client_id',String(client.id)).order('created_at',{ascending:false}).limit(50),
        supabase.from('pilotage_invoices').select('id,invoice_number,status,issue_date,due_date,totals,source_quote_id').eq('portefeuille_id',portfolioId).eq('client_id',String(client.id)).order('created_at',{ascending:false}).limit(50),
      ]);
      setCommercialDocs([...(q.data||[]).map(x=>({...x,kind:'Devis',number:x.quote_number})),...(i.data||[]).map(x=>({...x,kind:'Facture',number:x.invoice_number}))].sort((a,b)=>String(b.issue_date||'').localeCompare(String(a.issue_date||''))));
    } catch(e) { setError(e.message||'Chargement de la fiche impossible.'); }
    finally { setLoading(false); }
  },[client?.id,client?.portefeuilleId,portfolioId]);
  useEffect(()=>{
    load();
    if (!supabase || !client?.id) return undefined;
    // Les deux applications lisent la même fiche. Recharger les données dès
    // qu'un autre écran met à jour le profil ou le lien SharePoint.
    const channel = supabase.channel(`novacab-client-profile-${client.id}`)
      .on('postgres_changes',{event:'*',schema:'public',table:'pilotage_client_profiles',filter:`client_id=eq.${String(client.id)}`},()=>load())
      .on('postgres_changes',{event:'*',schema:'public',table:'clients',filter:`id=eq.${String(client.id)}`},()=>load())
      .subscribe();
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      supabase.removeChannel(channel);
    };
  },[load,client?.id]);

  const pct = completeness(profile,client);
  const setGroup = (group,key,value) => setProfile(p=>({...p,[group]:{...(p[group]||{}),[key]:value}}));
  const setArray = (key,fn) => setProfile(p=>({...p,[key]:fn(p[key]||[])}));
  const setRelation = (key,value) => setGroup('relationship',key,value);
  const save = async () => {
    setSaving(true);setError('');setNotice('');
    try {
      const {data:userData,error:userError}=await supabase.auth.getUser(); if(userError)throw userError;
      const sharepointUrl=String(profile.relationship?.sharepoint_url||'').trim();
      const {data:clientRow,error:clientReadError}=await supabase.from('clients').select('id,data,sync_version').eq('id',client.id).eq('portefeuille_id',String(portfolioId)).single();
      if(clientReadError)throw clientReadError;
      const currentAdministration=clientRow?.data?.administration&&typeof clientRow.data.administration==='object'?clientRow.data.administration:{};
      const currentTools=currentAdministration.tools&&typeof currentAdministration.tools==='object'?currentAdministration.tools:{};
      const currentData=clientRow?.data&&typeof clientRow.data==='object'?clientRow.data:{};
      if (billingSuspended && !billingSuspensionReason.trim()) throw new Error('Le motif de suspension du budget est obligatoire.');
      if (currentData.billingSuspended === true && !billingSuspended && !billingResumeReason.trim()) throw new Error('Le motif de reprise des honoraires est obligatoire.');
      const suspensionUpdate=buildBillingSuspensionUpdate(currentData,{billingSuspended,billingSuspensionReason,billingSuspensionExpectedResumeDate,billingResumeReason},userData.user.id);
      const clientData={...currentData,...suspensionUpdate,logiciel:accountingSoftware.trim(),statutDossier:dossierStatus,administration:{...currentAdministration,tools:{...currentTools,ebicsBanks}},sharepointUrl,taxRegime:profile.legal?.tax_regime||'',taxImposition:profile.legal?.tax_imposition||'',taxCategory:profile.legal?.tax_category||'Auto-détection',tvaRegime:profile.legal?.vat_regime||'',tvaPeriodicite:profile.legal?.vat_periodicity||'',tvaExig:profile.legal?.vat_due_day||'',tauxTvaFacture:Number(profile.legal?.vat_billing_rate ?? 20),regimeBilan:profile.legal?.accounting_regime||'',dateOuvertureExercice:profile.legal?.fiscal_year_start||'',dateClotureExercice:profile.legal?.fiscal_year_end||'',dateCloture:profile.legal?.closing_date||'',fiscaliteSuivi:readFiscalTracking({raw_data:{fiscaliteSuivi:clientRow?.data?.fiscaliteSuivi},fiscal_tracking:profile.legal?.fiscal_tracking})};
      const clientDataPatch=Object.fromEntries(Object.entries(clientData).filter(([key,value])=>JSON.stringify(value)!==JSON.stringify(currentData[key])));
      const {data:syncResult,error:syncError}=await supabase.rpc('novacab_sync_client_profile',{
        p_client_id:String(client.id),p_portefeuille_id:String(portfolioId),p_expected_version:Number(clientRow.sync_version ?? 1),p_client_data_patch:clientDataPatch,
        p_profile_patch:{
          legal:profile.legal||{},activity:profile.activity||{},leaders:profile.leaders||[],
          shareholders:profile.shareholders||[],beneficial_owners:profile.beneficial_owners||[],
          financials:profile.financials||[],contacts:profile.contacts||[],
          relationship:profile.relationship||{},source_meta:profile.source_meta||{},
          client_knowledge:profile.client_knowledge||{},honoraires:profile.honoraires||{}
        }
      });
      if(syncError)throw new Error(syncError.code==='40001'?'Ce dossier a été modifié dans un autre espace depuis son ouverture. Rechargez la fiche avant de réessayer.':`Enregistrement synchronisé impossible : ${syncError.message}`);
      setBillingWasSuspended(suspensionUpdate.billingSuspended);setBillingSuspensionHistory(suspensionUpdate.billingSuspensionHistory);await onClientUpdated?.();setNotice('Fiche client enregistrée et synchronisée.');
    } catch(e){setError(e.message||'Enregistrement impossible.');}
    finally{setSaving(false);}
  };

  const updateEbicsBank = (index, patch) => setEbicsBanks(rows=>rows.map((row,i)=>i===index?{...row,...patch}:row));
  const addEbicsBank = () => setEbicsBanks(rows=>[...rows,{id:crypto.randomUUID(),banque:'',etapeEbics:'a_faire',active:true,lifecycle:'active',dateAjout:new Date().toISOString().slice(0,10),dateSuppression:'',accounts:[],procedures:[]}]);
  const removeEbicsBank = index => setEbicsBanks(rows=>rows.map((row,i)=>i===index?{...row,active:false,lifecycle:'supprimee',etapeEbics:'supprime',dateSuppression:new Date().toISOString().slice(0,10)}:row));
  const addEbicsAccount = index => setEbicsBanks(rows=>rows.map((row,i)=>i===index?{...row,accounts:[...(row.accounts||[]),{id:crypto.randomUUID(),label:'',type:'',iban:'',bic:'',titulaire:profile.legal?.legal_name||client.nom||'',active:true}]}:row));
  const updateEbicsAccount = (bankIndex,accountIndex,patch) => setEbicsBanks(rows=>rows.map((row,i)=>i===bankIndex?{...row,accounts:(row.accounts||[]).map((a,j)=>j===accountIndex?{...a,...patch}:a)}:row));
  const addEbicsProcedure = (index,type='custom') => setEbicsBanks(rows=>rows.map((row,i)=>i===index?{...row,procedures:[...(row.procedures||[]),{id:crypto.randomUUID(),type:type==='custom'?'custom':type,label:type==='custom'?'':type,status:'a_faire',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}]}:row));
  const updateEbicsProcedure = (bankIndex,procedureIndex,patch) => setEbicsBanks(rows=>rows.map((row,i)=>i===bankIndex?{...row,procedures:(row.procedures||[]).map((item,j)=>j===procedureIndex?{...item,...patch,updatedAt:new Date().toISOString()}:item)}:row));

  const setKnowledge = (section,key,value) => setProfile(p=>({...p,client_knowledge:{...(p.client_knowledge||{}),[section]:{...(p.client_knowledge?.[section]||{}),[key]:value}}}));
  const generateKnowledgeDocument = async format => {
    setError(''); setNotice('');
    try {
      await save();
      const docKnowledge={...(profile.client_knowledge||{}),identification:{legalForm:profile.legal.legal_form,creationDate:profile.legal.creation_date,activity:profile.activity.main_activity||profile.activity.description,address:[profile.legal.head_office,profile.legal.postal_code,profile.legal.city].filter(Boolean).join(' '),leaders:(profile.leaders||[]).map(x=>[x.first_name,x.last_name,x.function].filter(Boolean).join(' ')).filter(Boolean).join(', ')}};
      const blob = format==='docx' ? makeClientDocx(client,docKnowledge) : format==='xlsx' ? makeClientXlsx(client,docKnowledge) : makeClientPdf(client,docKnowledge);
      const ext=format==='docx'?'docx':format==='xlsx'?'xlsx':'pdf';
      const name=`FICHE CLIENT - ${(client.nom||'CLIENT').replace(/[^\p{L}\p{N}._-]+/gu,'_')}.${ext}`;
      const file=new File([blob],name,{type:blob.type});
      const path=`${portfolioId}/${client.id}/${crypto.randomUUID()}-${name.replace(/[^\p{L}\p{N}._-]+/gu,'_')}`;
      const {error:uploadError}=await supabase.storage.from('pilotage-client-documents').upload(path,file,{contentType:blob.type,upsert:false});
      if(uploadError)throw uploadError;
      const {data:userData}=await supabase.auth.getUser();
      const {data:doc,error:insertError}=await supabase.from('pilotage_client_documents').insert({portefeuille_id:portfolioId,client_id:String(client.id),name,document_type:'Fiche client',storage_path:path,mime_type:blob.type,size_bytes:blob.size,created_by:userData.user.id,comment:'Fiche client générée depuis Novacab Process'}).select().single();
      if(insertError){await supabase.storage.from('pilotage-client-documents').remove([path]);throw insertError;}
      setDocuments(ds=>[doc,...ds]);
      const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);
      setNotice(`Fiche client ${ext.toUpperCase()} générée, téléchargée et archivée.`);
    } catch(e){setError(e.message||'Génération de la fiche client impossible.');}
  };

  const enrich = async () => {
    const id=lookup.replace(/\s/g,'');
    if(!/^\d{9}(\d{5})?$/.test(id)){setError('Saisissez un SIREN (9 chiffres) ou un SIRET (14 chiffres).');return;}
    setEnriching(true);setError('');setNotice('');setProposal(null);
    try {
      const response=await fetch(`https://recherche-entreprises.api.gouv.fr/search?q=${encodeURIComponent(id)}&per_page=10`);
      if(!response.ok)throw new Error(`Le service public de recherche est indisponible (${response.status}).`);
      const json=await response.json();
      const result=(json.results||[]).find(x=>x.siren===id.slice(0,9)||(x.siege?.siret===id)) || json.results?.[0];
      if(!result)throw new Error('Aucune entreprise trouvée pour cet identifiant.');
      const incoming=mapSearchResult(result);
      if (!incoming.naf_label && incoming.naf_code) { const nafLabel = await lookupNafActivityLabel(incoming.naf_code); if (nafLabel) { incoming.naf_label = nafLabel; incoming.main_activity = nafLabel; } }
      const activityKeys=['naf_label','main_activity','workforce_band','sector'];
      const visibleLegalKeys=new Set(['legal_name','legal_form','capital','siren','siret','naf_code','creation_date','administrative_status','head_office','address_extra','postal_code','city','country']);
      const suggestedLeaders=incoming.leaders||[];
      const leaderKey = person => `${String(person.first_name||'').trim()} ${String(person.last_name||'').trim()}`.trim().toLocaleLowerCase('fr');
      const existingLeaderKeys = new Set((profile.leaders||[]).map(leaderKey).filter(Boolean));
      const leadersToAdd = suggestedLeaders.filter(person => { const key=leaderKey(person); return key && !existingLeaderKeys.has(key); });
      const legalIncoming=Object.fromEntries(Object.entries(incoming).filter(([k])=>visibleLegalKeys.has(k)));
      const activityIncoming=Object.fromEntries(Object.entries(incoming).filter(([k])=>activityKeys.includes(k)));
      const legalMerge=mergeEnrichment(profile.legal||{},legalIncoming);
      const activityMerge=mergeEnrichment(profile.activity||{},activityIncoming);
      const conflicts=[...legalMerge.conflicts.map(c=>({...c,group:'legal'})),...activityMerge.conflicts.map(c=>({...c,group:'activity'}))];
      const applied=[...legalMerge.applied.map(key=>({group:'legal',key})),...activityMerge.applied.map(key=>({group:'activity',key}))];
      setProposal({mergedLegal:legalMerge.merged,mergedActivity:activityMerge.merged,suggestedLeaders,leadersToAdd,conflicts,applied,source:'API Recherche d’entreprises (État)',retrievedAt:new Date().toISOString()});
      setNotice(`${applied.length} champ(s) pourront être complétés. ${leadersToAdd.length} nouveau(x) dirigeant(s) détecté(s). ${conflicts.length} différence(s) nécessitent ton arbitrage.`);
    } catch(e){setError(e.message||'Enrichissement impossible.');}
    finally{setEnriching(false);}
  };
  const applyProposal = (keys=null) => {
    if(!proposal)return;
    const legal={...proposal.mergedLegal}, activity={...proposal.mergedActivity};
    if (legal.legal_form) legal.legal_form=legalFormOption(legal.legal_form);
    if(!legal.tax_category || legal.tax_category==='Auto-détection'){
      const code=String(legal.naf_code||'').slice(0,2), form=String(legal.legal_form||'').toUpperCase();
      legal.tax_category=String(legal.tax_regime||'').startsWith('IS')?'IS — société à l’IS':['01','02','03'].includes(code)?'BA — bénéfices agricoles':['69','70','71','72','73','74','75','85','86','87','88'].includes(code)?'BNC — bénéfices non commerciaux':form==='EI'?'EI — entreprise individuelle':'Auto-détection';
    }
    proposal.conflicts.forEach(c=>{if(!keys || keys.includes(`${c.group}:${c.key}`)){if(c.group==='legal')legal[c.key]=c.proposed;else activity[c.key]=c.proposed;}});
    const sourceMeta={...(profile.source_meta||{})};
    const sourced=[...(proposal.applied||[]),...proposal.conflicts.filter(c=>!keys||keys.includes(`${c.group}:${c.key}`)).map(c=>({group:c.group,key:c.key}))];
    sourced.forEach(({key})=>{sourceMeta[key]={source:proposal.source,retrieved_at:proposal.retrievedAt,status:'à vérifier'};});
    const includeSuggested=!keys||keys.length===0;
    if(includeSuggested&&proposal.leadersToAdd?.length)sourceMeta.dirigeants={source:proposal.source,retrieved_at:proposal.retrievedAt,status:'à vérifier'};
    setProfile(p=>({...p,legal,activity,leaders:includeSuggested?[...(p.leaders||[]),...(proposal.leadersToAdd||[])]:p.leaders,source_meta:sourceMeta}));
    setProposal(null);setNotice('Données proposées intégrées à la fiche. Enregistre pour les conserver.');
  };
  const uploadDoc = async e => {
    const file=e.target.files?.[0]; if(!file)return;
    if(file.size>15*1024*1024){setError('Le fichier dépasse la limite de 15 Mo.');return;}
    setUploading(true);setError('');
    try {
      const safe=file.name.replace(/[^\p{L}\p{N}._-]+/gu,'_');
      const path=`${portfolioId}/${client.id}/${crypto.randomUUID()}-${safe}`;
      const {error:upErr}=await supabase.storage.from('pilotage-client-documents').upload(path,file,{contentType:file.type,upsert:false});if(upErr)throw upErr;
      const {data:userData}=await supabase.auth.getUser();
      const {data,error:dbErr}=await supabase.from('pilotage_client_documents').insert({portefeuille_id:portfolioId,client_id:String(client.id),name:file.name,document_type:'Autre',storage_path:path,mime_type:file.type,size_bytes:file.size,created_by:userData.user.id}).select().single();
      if(dbErr){await supabase.storage.from('pilotage-client-documents').remove([path]);throw dbErr;}
      setDocuments(ds=>[data,...ds]);setNotice('Document ajouté.');
    }catch(e2){setError(e2.message||'Import du document impossible.');}
    finally{setUploading(false);e.target.value='';}
  };
  const openDoc = async doc => { const {data,error:e}=await supabase.storage.from('pilotage-client-documents').createSignedUrl(doc.storage_path,300); if(e){setError(e.message);return;} window.open(data.signedUrl,'_blank','noopener,noreferrer'); };
  const updateDoc = async (doc,patch) => { const {data,error:e}=await supabase.from('pilotage_client_documents').update(patch).eq('id',doc.id).eq('portefeuille_id',portfolioId).select().single(); if(e){setError(e.message);return;} setDocuments(ds=>ds.map(x=>x.id===doc.id?data:x)); };
  const deleteDoc = async doc => { if(!window.confirm(`Supprimer le document « ${doc.name} » ?`))return; const {error:e}=await supabase.from('pilotage_client_documents').delete().eq('id',doc.id).eq('portefeuille_id',portfolioId);if(e){setError(e.message);return;}await supabase.storage.from('pilotage-client-documents').remove([doc.storage_path]);setDocuments(ds=>ds.filter(x=>x.id!==doc.id)); };

  if(!client)return null;
  return <div className="client-profile-page">
    <div className="client-profile-topline"><button className="back-link" onClick={onBack}><ArrowLeft size={15}/> Retour aux clients</button><div className="client-profile-actions"><button className="secondary-button" onClick={onOpenDocumentary}><FileText size={14}/> Dossier documentaire</button><button className="secondary-button" onClick={load} disabled={loading||deleting}><RefreshCw size={14}/> Actualiser</button><button className="primary-button" onClick={save} disabled={saving||loading||deleting}><Save size={14}/> {saving?'Enregistrement…':'Enregistrer la fiche'}</button></div></div>
    <section className="client-hero panel"><div className="client-hero-main"><div className="client-hero-logo">{(profile.legal.legal_name||client.nom||'?').slice(0,1).toUpperCase()}</div><div className="client-hero-copy"><div className="eyebrow">DOSSIER ENTREPRISE · RÉF. {client.id}</div><h1>{profile.legal.legal_name||client.nom}</h1><p>{profile.legal.legal_form||'Forme juridique à compléter'} <span>·</span> {profile.activity.main_activity||'Activité à renseigner'}</p><div className="client-hero-tags"><span>{profile.legal.siren||client.siren||'SIREN non renseigné'}</span><span>{profile.legal.siret||client.siret||'SIRET non renseigné'}</span><span>{[profile.legal.postal_code,profile.legal.city].filter(Boolean).join(' ')||'Siège non renseigné'}</span><b className={profile.legal.administrative_status==='A'?'active':''}>{profile.legal.administrative_status==='A'?'Active':profile.legal.administrative_status||'Statut à vérifier'}</b></div></div></div><aside className={`client-profile-completion tone-${pct>=80?'good':pct>=40?'mid':'low'}`} aria-label={`Fiche complétée à ${pct} %`}>
      <div className="client-profile-completion-head"><span>COMPLÉTUDE DU DOSSIER</span><strong>{pct}<small>%</small></strong></div>
      <div className="client-profile-completion-track" role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100" aria-label="Pourcentage de complétude"><i style={{width:`${pct}%`}}/></div>
      <div className="client-profile-completion-foot"><span>{pct>=80?'Dossier bien renseigné':pct>=40?'Informations à compléter':'Dossier à enrichir'}</span><span>{pct>=80?'Bon niveau':pct>=40?'À compléter':'Prioritaire'}</span></div>
    </aside></section>
    <section className="client-quick-facts" aria-label="Synthèse du dossier">
      <div className="client-quick-fact"><span>Logiciel comptable</span><strong>{accountingSoftware || 'À renseigner'}</strong></div>
      <div className="client-quick-fact"><span>Régime fiscal</span><strong>{profile.legal.tax_regime || 'À confirmer'}</strong></div>
      <div className="client-quick-fact"><span>Régime TVA</span><strong>{profile.legal.vat_regime || 'À renseigner'}</strong></div>
      <div className="client-quick-fact"><span>Clôture de l’exercice</span><strong>{fmt(profile.legal.fiscal_year_end || profile.legal.closing_date || client.date_cloture) || '—'}</strong></div>
    </section>
    <section className="accounting-software-editor" aria-label="Logiciel comptable utilisé">
      <div className="accounting-software-editor-copy"><strong>Logiciel comptable utilisé</strong><span>Renseignez ici le logiciel qui tient la comptabilité de ce dossier. Cette information est partagée avec Novacab Process.</span></div>
      <label className="profile-field"><span>Logiciel comptable</span><select value={accountingSoftware} onChange={e=>setAccountingSoftware(e.target.value)}><option value="">— À renseigner —</option>{ACCOUNTING_SOFTWARE_OPTIONS.map(option=><option key={option} value={option}>{option}</option>)}{accountingSoftware && !ACCOUNTING_SOFTWARE_OPTIONS.includes(accountingSoftware) && <option value={accountingSoftware}>{accountingSoftware} · valeur existante</option>}</select></label>
      <small>La modification sera enregistrée avec le bouton « Enregistrer la fiche ».</small>
    </section>
    <section className="client-lifecycle-panel panel" aria-label="Cycle de vie et facturation du dossier">
      <div className="client-lifecycle-heading"><div><strong>Cycle de vie du dossier</strong><span>Gérez l’activité du dossier et la suspension de sa facturation indépendamment de la fin de mission.</span></div></div>
      <div className="client-lifecycle-fields">
        <label className="profile-field"><span>Statut du dossier</span><select value={dossierStatus} onChange={e=>setDossierStatus(e.target.value)}>{DOSSIER_STATUS_OPTIONS.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
        <label className="profile-field client-billing-toggle"><input type="checkbox" checked={billingSuspended} onChange={e=>setBillingSuspended(e.target.checked)}/><span>Budget suspendu</span></label>
        {billingSuspended&&<>
          <label className="profile-field client-billing-reason"><span>Motif de suspension (obligatoire)</span><input value={billingSuspensionReason} onChange={e=>setBillingSuspensionReason(e.target.value)} maxLength={250} required placeholder="Ex. demande du client, litige, attente de pièces"/></label>
          <label className="profile-field"><span>Date prévisionnelle de reprise</span><input type="date" value={billingSuspensionExpectedResumeDate} onChange={e=>setBillingSuspensionExpectedResumeDate(e.target.value)}/></label>
        </>}
        {!billingSuspended&&billingWasSuspended&&<label className="profile-field client-billing-reason"><span>Motif de reprise des honoraires (obligatoire)</span><input value={billingResumeReason} onChange={e=>setBillingResumeReason(e.target.value)} maxLength={250} required placeholder="Motif de la reprise"/></label>}
      </div>
      {billingSuspensionHistory.length>0&&<div className="client-billing-history"><strong>Historique des suspensions et reprises</strong><ol>{[...billingSuspensionHistory].reverse().slice(0,8).map((entry,index)=><li key={`${entry.at||'event'}-${index}`}><span>{entry.event==='suspension'?'Suspension':entry.event==='reprise'?'Reprise des honoraires':'Mise à jour de la suspension'}</span><time dateTime={entry.at||undefined}>{fmt(entry.at)}</time>{entry.reason&&<small>{entry.reason}</small>}{entry.expectedResumeDate&&<small>Reprise prévisionnelle : {fmt(entry.expectedResumeDate)}</small>}</li>)}</ol></div>}
      <small>La date prévisionnelle est indicative : la reprise n’est jamais déclenchée automatiquement et aucune facture n’est créée à la date prévue. La reprise effective doit être validée manuellement avec son motif.</small>
    </section>
    {(error||notice)&&<div className={`client-flash ${error?'error':''}`}>{error?<CircleAlert size={16}/>:<Check size={16}/>}<span>{error||notice}</span><button onClick={()=>{setError('');setNotice('');}}>×</button></div>}
    <div className="client-profile-tabs">{TABS.map(([id,label,Icon])=><button key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}><Icon size={15}/>{label}{id==='documents'&&documents.length>0&&<i>{documents.length}</i>}</button>)}</div>
    {loading?<div className="panel profile-loading"><Loader2 className="spin"/> Chargement du dossier entreprise…</div>:<div className="client-profile-content">
      {tab==='team'&&<ClientTeamAssignmentsPanel client={client} member={member} userId={userId}/>}
      {tab==='company'&&<><Section title="Gestion sociale" subtitle="Activez ce dossier dans le module Social uniquement s’il comporte des salariés."><label className="profile-field" style={{display:'flex',alignItems:'center',gap:10}}><input type="checkbox" checked={socialEnabled} disabled={socialSaving} onChange={async e=>{const value=e.target.checked;setSocialEnabled(value);setSocialSaving(true);try{const {data:row,error:saveError}=await supabase.from('clients').select('data').eq('id',client.id).single();if(saveError)throw saveError;const next={...(row?.data||{}),socialManagementEnabled:value};const {error:updateError}=await supabase.from('clients').update({data:next}).eq('id',client.id);if(updateError)throw updateError;}catch(err){setSocialEnabled(!value);setError(err.message||'Mise à jour impossible');}finally{setSocialSaving(false)}}}/><span>Gestion sociale avec salariés {socialSaving?'· Enregistrement…':''}</span></label></Section><Section title="Identification juridique" subtitle="Les informations essentielles de l’entreprise. Les identifiants SIREN et SIRET restent synchronisés avec le dossier Novacab."><EnrichBox lookup={lookup} setLookup={setLookup} onSearch={enrich} loading={enriching}/><Fields fields={LEGAL_ID_FIELDS} value={profile.legal} onChange={(k,v)=>setGroup('legal',k,v)}/><SelectFields fields={LEGAL_SELECT_FIELDS} value={profile.legal} onChange={(k,v)=>setGroup('legal',k,v)}/></Section><Section title="Situation fiscale" subtitle="Renseignez les choix fiscaux confirmés à partir des documents de l’entreprise. Le SIREN ne permet pas de déduire avec certitude l’option fiscale."><SelectFields fields={TAX_PROFILE_FIELDS} value={profile.legal} onChange={(k,v)=>setGroup('legal',k,v)}/><Fields fields={ [['sector','Secteur d’activité'],['first_fiscal_year_end','Clôture du premier exercice','date']] } value={profile.legal} onChange={(k,v)=>setGroup('legal',k,v)}/><div className="profile-fields"><label className="profile-field"><span>Régime TVA</span><select value={profile.legal.vat_regime||''} onChange={e=>setGroup('legal','vat_regime',e.target.value)}><option value="">— À renseigner —</option><option value="CA3">CA3</option><option value="CA12">CA12</option><option value="Franchise en base">Franchise en base</option><option value="Non soumis à la TVA">Non soumis à la TVA</option><option value="Non applicable">Non applicable (ancienne valeur)</option></select></label><label className="profile-field"><span>Taux de TVA facturé (%)</span><input type="number" min="0" max="100" step="0.01" list="novacab-profile-vat-rates" value={String(profile.legal.vat_billing_rate ?? 20)} onChange={e=>setGroup('legal','vat_billing_rate',e.target.value === '' ? 20 : Number(e.target.value))}/><datalist id="novacab-profile-vat-rates"><option value="0"/><option value="5.5"/><option value="10"/><option value="20"/></datalist></label><label className="profile-field"><span>Périodicité de déclaration</span><select value={profile.legal.vat_periodicity||''} onChange={e=>setGroup('legal','vat_periodicity',e.target.value)}><option value="">— À renseigner —</option><option value="Mensuelle">Mensuelle</option><option value="Trimestrielle">Trimestrielle</option><option value="Annuelle">Annuelle (CA12)</option><option value="Sans objet">Sans objet</option></select></label><label className="profile-field"><span>Jour limite de déclaration</span><input type="number" min="1" max="31" value={profile.legal.vat_due_day||''} onChange={e=>setGroup('legal','vat_due_day',e.target.value)} placeholder="Ex. 19"/></label><label className="profile-field"><span>Régime du bilan / bénéfices</span><select value={profile.legal.accounting_regime||''} onChange={e=>setGroup('legal','accounting_regime',e.target.value)}><option value="">— À renseigner —</option><option value="BIC réel normal">BIC — réel normal</option><option value="BIC réel simplifié">BIC — réel simplifié</option><option value="BNC déclaration contrôlée">BNC — déclaration contrôlée</option><option value="BA réel normal">BA — réel normal</option><option value="BA réel simplifié">BA — réel simplifié</option><option value="Micro">Micro-entreprise</option><option value="Autre">Autre / spécifique</option></select></label><label className="profile-field"><span>Début de l'exercice</span><input type="date" value={profile.legal.fiscal_year_start||''} onChange={e=>setGroup('legal','fiscal_year_start',e.target.value)}/></label><label className="profile-field"><span>Fin de l'exercice / clôture</span><input type="date" value={profile.legal.fiscal_year_end||profile.legal.closing_date||''} onChange={e=>{setGroup('legal','fiscal_year_end',e.target.value);setGroup('legal','closing_date',e.target.value)}}/></label></div></Section><Section title="Activité et classification" subtitle="Code APE et secteur proposés par le registre public ; la catégorie fiscale reste à confirmer selon la situation réelle."><Fields fields={ [['main_activity','Activité principale']] } value={profile.activity} onChange={(k,v)=>setGroup('activity',k,v)}/></Section><Section title="Siège social" subtitle="Adresse officielle de l’entreprise."><Fields fields={LEGAL_ADDRESS_FIELDS} value={profile.legal} onChange={(k,v)=>setGroup('legal',k,v)}/></Section></>}
      {tab==='company'&&<><Section title="Dirigeants et mandataires sociaux" action={<button className="mini-action" onClick={()=>setArray('leaders',a=>[...a,{first_name:'',last_name:'',function:'Président',appointment_date:'',end_date:'',professional_address:'',email:'',phone:'',mandate_status:'En fonction'}])}><Plus size={13}/> Ajouter un dirigeant</button>}><RepeatRows rows={profile.leaders} fields={ [['first_name','Prénom'],['last_name','Nom'],['function','Fonction'],['appointment_date','Nomination','date'],['end_date','Fin de mandat','date'],['email','E-mail'],['phone','Téléphone'],['mandate_status','Statut']] } onChange={rows=>setProfile(p=>({...p,leaders:rows}))}/></Section></>}
      {tab==='fiscal'&&<FiscalTrackingClientEditor client={client} value={profile.legal?.fiscal_tracking||{}} onChange={value=>setGroup('legal','fiscal_tracking',value)}/> }
      {tab==='ebics'&&<div className="ebics-client-workspace"><Section title="Banques & procédures EBICS" subtitle="Renseignez ici les banques, comptes bancaires et procédures EBICS du dossier. Ces informations sont enregistrées dans le référentiel client Novacab et reprises par Novacab Process.">
  <div className="ebics-client-summary"><div><small>NOMBRE DE BANQUES</small><strong>{ebicsBanks.filter(b=>b.lifecycle!=='supprimee'&&b.lifecycle!=='inactive'&&b.active!==false&&b.etapeEbics!=='supprime').length}</strong><span>banques actives ou suivies</span></div><p>Chaque dossier peut avoir plusieurs banques. Les banques supprimées sont conservées avec leur date et leur historique EBICS.</p><button type="button" className="primary-button" onClick={addEbicsBank}><Plus size={14}/> Ajouter une banque</button></div>
  {!ebicsBanks.length&&<p className="profile-empty">Aucune banque renseignée pour ce dossier.</p>}
  {ebicsBanks.map((bank,index)=><div className="ebics-client-bank" key={bank.id||index}>
    <div className="ebics-client-bank-grid">
      <label className="profile-field"><span>Banque</span><input value={bank.banque||''} onChange={e=>updateEbicsBank(index,{banque:e.target.value})} placeholder="Nom de la banque"/></label>
      <label className="profile-field"><span>Étape EBICS / activité EBICS</span><select value={bank.etapeEbics||'a_faire'} onChange={e=>updateEbicsBank(index,{etapeEbics:e.target.value,lifecycle:e.target.value==='supprime'?'supprimee':(bank.lifecycle==='supprimee'?'active':bank.lifecycle||'active'),active:e.target.value!=='supprime'})}><option value="a_faire">À faire</option><option value="en_cours">En cours</option><option value="attente_banque">En attente banque</option><option value="valide">Validé</option><option value="refuse">Refusé</option><option value="suspendu">Suspendu</option><option value="supprime">Supprimé</option></select></label>
      <label className="profile-field"><span>Statut banque</span><select value={bank.lifecycle==='supprimee'?'supprimee':bank.lifecycle==='inactive'?'inactive':'active'} onChange={e=>updateEbicsBank(index,{lifecycle:e.target.value,active:e.target.value==='active',etapeEbics:e.target.value==='active'&&bank.etapeEbics==='supprime'?'a_faire':bank.etapeEbics,dateSuppression:e.target.value==='supprimee'?new Date().toISOString().slice(0,10):'',dateAjout:bank.dateAjout||new Date().toISOString().slice(0,10)})}><option value="active">Active</option><option value="inactive">Inactive</option><option value="supprimee">Supprimée</option></select></label>
      <div className="profile-field"><span>Ajout / suppression</span><small>Ajout {fmt(bank.dateAjout)}{bank.dateSuppression?` · Suppression ${fmt(bank.dateSuppression)}`:''}</small><button type="button" className="mini-action danger" onClick={()=>removeEbicsBank(index)} disabled={bank.lifecycle==='supprimee'}><Trash2 size={13}/> Supprimer</button></div>
    </div>
    <div className="ebics-client-subpanel"><div className="profile-section-heading"><div><h3>Comptes bancaires</h3><p>Comptes rattachés à cette banque, indépendamment des procédures EBICS.</p></div><button type="button" className="mini-action" onClick={()=>addEbicsAccount(index)}><Plus size={13}/> Compte</button></div>
      {(bank.accounts||[]).length===0?<p className="profile-empty">Aucun compte bancaire renseigné.</p>:(bank.accounts||[]).map((account,ai)=><div className="ebics-client-account" key={account.id||ai}><label className="profile-field"><span>Intitulé</span><input value={account.label||''} onChange={e=>updateEbicsAccount(index,ai,{label:e.target.value})} placeholder="Compte courant, dépôt…"/></label><label className="profile-field"><span>Type</span><input value={account.type||''} onChange={e=>updateEbicsAccount(index,ai,{type:e.target.value})} placeholder="Professionnel"/></label><label className="profile-field"><span>IBAN</span><input value={account.iban||''} onChange={e=>updateEbicsAccount(index,ai,{iban:e.target.value.toUpperCase().replace(/\s/g,'')})} placeholder="FR…"/></label><label className="profile-field"><span>BIC</span><input value={account.bic||''} onChange={e=>updateEbicsAccount(index,ai,{bic:e.target.value.toUpperCase()})} placeholder="Code BIC"/></label><label className="profile-field"><span>Titulaire</span><input value={account.titulaire||''} onChange={e=>updateEbicsAccount(index,ai,{titulaire:e.target.value})}/></label></div>)}
    </div>
    <div className="ebics-client-procedures"><div className="profile-section-heading"><strong>Procédures ({(bank.procedures||[]).length})</strong><div className="ebics-client-procedure-actions"><select aria-label="Type de procédure EBICS" id={`ebics-proc-${index}`}><option value="Ouverture EBICS">Ouverture EBICS</option><option value="Ajout utilisateur">Ajout utilisateur</option><option value="Modification des droits">Modification des droits</option><option value="Ajout de compte bancaire">Ajout de compte bancaire</option><option value="Renouvellement certificat">Renouvellement certificat</option><option value="Suspension">Suspension</option><option value="Suppression EBICS">Suppression EBICS</option></select><button type="button" className="mini-action" onClick={()=>{const el=document.getElementById(`ebics-proc-${index}`);addEbicsProcedure(index,el?.value||'Ouverture EBICS')}}><Plus size={13}/> Procédure</button><button type="button" className="mini-action" onClick={()=>addEbicsProcedure(index,'custom')}><Plus size={13}/> Personnalisée</button></div></div>
      {(bank.procedures||[]).map((proc,pi)=><div className="ebics-client-procedure" key={proc.id||pi}><input aria-label="Nom de la procédure" value={proc.label||proc.type||''} onChange={e=>updateEbicsProcedure(index,pi,{label:e.target.value})} placeholder="Nom de la procédure"/><select aria-label="Statut de la procédure" value={proc.status||'a_faire'} onChange={e=>updateEbicsProcedure(index,pi,{status:e.target.value})}><option value="a_faire">À faire</option><option value="en_cours">En cours</option><option value="en_attente">En attente</option><option value="terminee">Terminée</option><option value="bloquee">Bloquée</option></select><button type="button" className="mini-action danger" onClick={()=>setEbicsBanks(rows=>rows.map((b,i)=>i===index?{...b,procedures:(b.procedures||[]).filter((_,j)=>j!==pi)}:b))}><Trash2 size={13}/></button></div>)}
    </div>
  </div>)}
</Section></div>}
      {tab==='finance'&&<ClientBudgetSection rows={clientBudgets} onUpdate={async (id,updates)=>{const {error:updateError}=await supabase.from('process_client_budgets').update({...updates,updated_at:new Date().toISOString()}).eq('id',id);if(updateError)throw updateError;setClientBudgets(rows=>rows.map(row=>row.id===id?{...row,...updates}:row));}}/> }
      
      {tab==='documents'&&<>
        <Section title="Fiche client AXE-EXPERTS" subtitle="Document de connaissance client · 9 rubriques pour structurer les informations essentielles et le suivi du dossier." action={<div className="knowledge-actions"><button className="secondary-button" onClick={()=>generateKnowledgeDocument('xlsx')}><FileText size={14}/> Excel</button><button className="secondary-button" onClick={()=>generateKnowledgeDocument('docx')}><FileText size={14}/> Word</button><button className="primary-button" onClick={()=>generateKnowledgeDocument('pdf')}><Download size={14}/> PDF</button></div>}>
          <div className="knowledge-cover"><div className="knowledge-cover-mark"><Building2 size={22}/></div><div className="knowledge-cover-main"><span className="knowledge-kicker">AXE-EXPERTS · CONNAISSANCE CLIENT</span><h2>{client.nom||'Fiche entreprise'}</h2><p>{profile.legal.legal_form||'Forme juridique à compléter'} <span>·</span> SIREN {profile.legal.siren||client.siren||'À compléter'}</p><small>{profile.activity.main_activity||profile.activity.description||'Activité principale à renseigner'}</small></div><div className="knowledge-cover-status"><span>Référence dossier</span><strong>{client.id}</strong><span>Novacab Process</span></div></div>
          <div className="knowledge-intro"><strong>Connaissance de l’entreprise</strong><span>Renseignez les éléments recueillis lors de l’entrée en relation et des échanges avec le client. Les champs peuvent être complétés progressivement.</span></div>
          <div className="knowledge-grid"><div className="knowledge-section knowledge-section-identity"><div className="knowledge-section-head"><span className="knowledge-index">01</span><div><h4>Identification de l’entreprise</h4><small>Informations générales et identité légale</small></div></div><div className="knowledge-identity-grid"><div><span>Raison sociale</span><strong>{client.nom||'À compléter'}</strong></div><div><span>Forme juridique</span><strong>{profile.legal.legal_form||'À compléter'}</strong></div><div><span>SIREN</span><strong>{profile.legal.siren||client.siren||'À compléter'}</strong></div><div><span>Date de création</span><strong>{profile.legal.creation_date||'À compléter'}</strong></div><div className="wide"><span>Activité principale</span><strong>{profile.activity.main_activity||profile.activity.description||'À compléter'}</strong></div></div></div>
            {CLIENT_KNOWLEDGE_SECTIONS.slice(1).map(([key,title],index)=><div className={`knowledge-section ${key==='conclusion'?'knowledge-section-conclusion':''}`} key={key}><div className="knowledge-section-head"><span className="knowledge-index">{String(index+2).padStart(2,'0')}</span><div><h4>{title.replace(/^\d+\.\s*/, '')}</h4><small>{key==='origin'?'Historique et origine':key==='organization'?'Fonctionnement et organisation':key==='economy'?'Données du dernier exercice':key==='market'?'Positionnement et clientèle':key==='difficulties'?'Points de vigilance':key==='outlook'?'Développement et perspectives':key==='relationship'?'Échanges et attentes': 'Synthèse et appréciation du dossier'}</small></div></div><label className="profile-field full"><span>Informations recueillies / commentaires</span><textarea rows={key==='conclusion'?4:3} value={profile.client_knowledge?.[key]?.notes||''} onChange={e=>setKnowledge(key,'notes',e.target.value)} placeholder="Saisir les informations recueillies…"/></label></div>)}
          </div>
          <div className="finance-source-note"><ShieldCheck size={14}/> Les informations sont enregistrées dans la fiche client. Les exports PDF, Word et Excel reprennent les éléments saisis.</div>
        </Section>
      </>}
      {tab==='documents'&&<Section title="Espace documentaire sécurisé" subtitle="Fichiers privés accessibles uniquement aux utilisateurs autorisés du portefeuille." action={<label className="mini-action upload-action"><Plus size={13}/>{uploading?'Import…':'Ajouter un document'}<input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx" onChange={uploadDoc} disabled={uploading}/></label>}><Documents rows={documents} onOpen={openDoc} onDelete={deleteDoc} onUpdate={updateDoc}/></Section>}
      {tab==='vault'&&renderVault?.()}
      {tab==='documents'&&<Section title="Lettres de mission" subtitle="Suivi par type de lettre : envoyée au client, signée par le client, signée par l’expert."><EngagementLettersPanel ownerKind="client" ownerId={String(client.id)} portefeuilleId={portfolioId} userId={userId} /></Section>}
      {tab==='documents'&&<SharePointLettersPanel portefeuilleId={portfolioId} clientId={String(client.id)} clientName={client.nom}/>} 
      {tab==='followup'&&<>
        <Section title="Situation globale et fiabilité du client" subtitle="Évaluation structurée du dirigeant, de l’organisation, de la comptabilité, des paiements et du respect des obligations.">
  <ClientHealthProfileSection value={profile.relationship?.healthProfile || {}} onChange={next=>setGroup('relationship','healthProfile',next)}/>
</Section>
        <Section title="Contacts de l’entreprise" action={<button className="mini-action" onClick={()=>setArray('contacts',a=>[...a,{first_name:'',last_name:'',function:'',department:'',phone:'',email:'',types:['Contact principal'],is_primary:a.length===0}])}><Plus size={13}/> Ajouter un contact</button>}><Contacts rows={profile.contacts} onChange={rows=>setProfile(p=>({...p,contacts:rows}))}/></Section>
        <Section title="Suivi de la relation client"><Fields fields={ [['entry_date','Date d’entrée en relation','date'],['origin','Origine du client'],['owner','Responsable du dossier'],['services','Services souscrits'],['status','Statut de la relation'],['last_interaction','Dernière interaction','date'],['next_action','Prochaine action'],['next_action_date','Date de prochaine action','date']] } value={profile.relationship} onChange={setRelation}/><label className="profile-field full"><span>Lien du dossier SharePoint</span><input type="url" value={profile.relationship.sharepoint_url||''} onChange={e=>setRelation('sharepoint_url',e.target.value)} placeholder="https://...sharepoint.com/..." /></label><div className="sharepoint-access-card"><div className="sharepoint-access-icon"><Globe size={19}/></div><div className="sharepoint-access-copy"><strong>Dossier documentaire SharePoint</strong><span>Accédez aux documents et pièces du client dans l’espace partagé du cabinet.</span></div>{profile.relationship.sharepoint_url?<a className="sharepoint-open-link" href={profile.relationship.sharepoint_url} target="_blank" rel="noreferrer">Ouvrir le dossier <ChevronRight size={15}/></a>:<span className="sharepoint-not-configured">Lien non renseigné</span>}</div><label className="profile-field full"><span>Notes internes</span><textarea rows="4" value={profile.relationship.notes||''} onChange={e=>setRelation('notes',e.target.value)}/></label></Section><Section title="Documents commerciaux liés" subtitle="Devis et factures déjà rattachés à ce client dans Novacab Process."><CommercialDocs rows={commercialDocs}/></Section><Section title="Historique chronologique" action={<button className="mini-action" onClick={()=>setRelation('events',[...(profile.relationship.events||[]),{date:new Date().toISOString().slice(0,10),type:'Note',title:'',details:''}])}><Plus size={13}/> Ajouter un événement</button>}><Timeline rows={profile.relationship.events||[]} onChange={rows=>setRelation('events',rows)}/></Section></>}
    </div>}
    {proposal&&<div className="enrich-modal-backdrop"><div className="enrich-modal panel"><div className="panel-heading"><div><div className="eyebrow">SOURCE PUBLIQUE</div><h3>Proposition d’enrichissement</h3><p>{proposal.source} · récupéré le {fmt(proposal.retrievedAt)}</p></div><button className="icon-button" onClick={()=>setProposal(null)}>×</button></div><p className="enrich-help">Les champs vides peuvent être complétés. Les différences avec tes saisies manuelles sont soumises à confirmation.</p>{proposal.applied.length>0&&<div className="enrich-good"><Check size={14}/> {proposal.applied.length} champ(s) actuellement vides à compléter.</div>}{proposal.leadersToAdd?.length>0&&<div className="enrich-good"><Users size={14}/> {proposal.leadersToAdd.length} nouveau(x) dirigeant(s) trouvé(s). Les dirigeants déjà présents seront conservés.</div>}{proposal.conflicts.map(c=><div className="enrich-conflict" key={c.key}><strong>{fieldLabel(c.key)}</strong><span>Actuel : {String(c.current)}</span><span>Source : {String(c.proposed)}</span><button className="mini-action" onClick={()=>applyProposal([`${c.group}:${c.key}`])}>Remplacer ce champ</button></div>)}<div className="enrich-modal-actions"><button className="secondary-button" onClick={()=>setProposal(null)}>Ignorer</button><button className="primary-button" onClick={()=>applyProposal([])}>Compléter les champs vides{proposal.leadersToAdd?.length?' + dirigeants':''}</button></div></div></div>}
  </div>;
}



function CommercialDocs({rows}){return <div className="commercial-docs">{rows.length===0?<p className="profile-empty">Aucun devis ou facture enregistré pour ce client.</p>:rows.map((r,i)=><div className="commercial-doc-row" key={`${r.kind}-${r.id}`}><span className="commercial-doc-type">{r.kind}</span><strong>{r.number||'Brouillon sans numéro'}</strong><span>{fmt(r.issue_date)}</span><b>{r.status||'—'}</b><span>{r.totals?.totalTtc!==undefined?`${Number(r.totals.totalTtc).toLocaleString('fr-FR',{style:'currency',currency:'EUR'})}`:r.totals?.ttc!==undefined?`${Number(r.totals.ttc).toLocaleString('fr-FR',{style:'currency',currency:'EUR'})}`:'Montant non disponible'}</span></div>)}</div>}

function FeeHistorySection({rows}) {
  const euro=v=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(Number(v)||0);
  return <Section title="Historique des honoraires" subtitle="Chaque modification enregistrée conserve un instantané des tarifs et sa date d'effet.">
    {rows.length ? <div className="table-wrap"><table><thead><tr><th>Date d'effet</th><th>Ancien HT/an</th><th>Nouveau HT/an</th><th>Variation</th><th>Enregistré le</th></tr></thead><tbody>{[...rows].reverse().map((row,index,ordered)=>{const h=row.honoraires||{};const compta=Number(h.compta_ht_annuel)||0;const paie=h.paie_active?(Number(h.paie_ht_mensuel)||0)*12:0;const total=compta+paie;const previous=index?(()=>{const old=ordered[index-1].honoraires||{};return (Number(old.compta_ht_annuel)||0)+(old.paie_active?(Number(old.paie_ht_mensuel)||0)*12:0);})():null;const pct=previous?((total-previous)/previous*100):null;return <tr key={row.id}><td>{fmt(row.effective_date)}</td><td>{previous===null?'—':euro(previous)}</td><td><b>{euro(total)}</b></td><td>{pct===null?'—':`${pct>0?'+':''}${pct.toLocaleString('fr-FR',{maximumFractionDigits:1})} %`}</td><td>{fmt(row.recorded_at)}</td></tr>;})}</tbody></table></div> : <div className="admin-empty"><span>L'historique sera alimenté à partir de l'application de la migration dédiée.</span></div>}
  </Section>;
}

function ClientBudgetSection({rows=[],onUpdate}) {
  const [drafts,setDrafts]=useState({});
  const [saving,setSaving]=useState('');
  const [message,setMessage]=useState('');
  const money = value => value == null || value === '' ? '—' : new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR',maximumFractionDigits:2}).format(Number(value)||0);
  const draftFor = row => drafts[row.id] || {mode:row.bilan_ag_mode || 'Annuel', amount:String((row.bilan_ag_mode || 'Annuel')==='Mensuel' ? (row.bilan_ag_monthly_ht ?? (row.bilan_ag_ht==null?'':Number(row.bilan_ag_ht)/12)) : (row.bilan_ag_ht ?? ''))};
  const change=(row,patch)=>setDrafts(current=>({...current,[row.id]:{...draftFor(row),...patch}}));
  const save=async row=>{
    const d=draftFor(row); const raw=String(d.amount??'').trim().replace(/[\s\u00a0\u202f]/g,'').replace(',','.');
    const amount=raw===''?null:Number(raw);
    if(amount!==null&&(!Number.isFinite(amount)||amount<0)){setMessage('Saisissez un montant de bilan valide.');return;}
    const annual=d.mode==='Mensuel'?(amount===null?null:amount*12):amount;
    const monthly=d.mode==='Mensuel'?amount:(amount===null?null:amount/12);
    const round=v=>v==null?null:Math.round((v+Number.EPSILON)*100)/100;
    const bilanAnnual=round(annual), bilanMonthly=round(monthly);
    const accountingMonthly=Number(row.accounting_ht||0)+Number(row.box_ht||0)+Number(bilanMonthly||0);
    const annualAccounting=round(accountingMonthly*12); const annualTotal=round(annualAccounting+Number(row.annual_payroll_ht||0)); const rate=row.vat_billing_rate==null?20:Number(row.vat_billing_rate); const toTtc=ht=>round(ht*(1+rate/100)); const updates={bilan_ag_mode:d.mode,bilan_ag_ht:bilanAnnual,bilan_ag_monthly_ht:bilanMonthly,total_accounting_monthly_ht:round(accountingMonthly),total_monthly_ht:round(accountingMonthly+Number(row.payroll_ht||0)),annual_accounting_ht:annualAccounting,annual_accounting_ttc:toTtc(annualAccounting),annual_total_ht:annualTotal,annual_total_ttc:toTtc(annualTotal)};
    setSaving(row.id);setMessage('');
    try{await onUpdate?.(row.id,updates);setDrafts(current=>{const next={...current};delete next[row.id];return next;});setMessage('Budget du bilan enregistré et totaux recalculés.');}
    catch(e){setMessage(e.message||'Enregistrement du bilan impossible.');}
    finally{setSaving('');}
  };
  return <Section title="Budgets du dossier" subtitle="Les honoraires de bilan peuvent être saisis au mois ou à l’année. Les deux montants et les totaux du budget sont automatiquement rapprochés.">
    {!rows.length ? <p className="profile-empty">Aucun budget n’est actuellement rattaché à ce client. Les budgets importés apparaîtront ici automatiquement.</p> : rows.map(row=>{const d=draftFor(row);return <div className="client-budget-card" key={row.id}>
      <div className="profile-section-heading"><div><h3>Budget {row.budget_year}</h3><p>{row.cdm ? `CDM : ${row.cdm} · ` : ''}{row.billing_mode || 'Périodicité non renseignée'} · {row.dossier_status || 'Statut non précisé'}</p></div><strong>{money(row.annual_total_ht)} HT / an</strong></div>
      <div className="profile-fields"><label className="profile-field"><span>Mode de saisie du bilan + AG</span><select value={d.mode} onChange={e=>change(row,{mode:e.target.value,amount:String(e.target.value==='Mensuel'?(row.bilan_ag_monthly_ht??(row.bilan_ag_ht==null?'':Number(row.bilan_ag_ht)/12)):(row.bilan_ag_ht??''))})}><option value="Annuel">Annuel</option><option value="Mensuel">Mensuel</option></select></label><label className="profile-field"><span>Bilan + AG HT {d.mode==='Mensuel'?'par mois':'par an'} (€)</span><input type="number" min="0" step="0.01" value={d.amount} onChange={e=>change(row,{amount:e.target.value})} placeholder="0,00"/></label><div className="profile-field"><span>Équivalent {d.mode==='Mensuel'?'annuel':'mensuel'}</span><strong>{money(d.mode==='Mensuel'?(Number(d.amount||0)*12):(Number(d.amount||0)/12))}</strong></div><div className="profile-field" style={{justifyContent:'end'}}><button type="button" className="primary-button" disabled={saving===row.id} onClick={()=>save(row)}>{saving===row.id?'Enregistrement…':'Enregistrer le bilan'}</button></div></div>
      <div className="honoraires-annual-preview"><div><small>Comptabilité HT / mois</small><strong>{money(row.accounting_ht)}</strong></div><div><small>Comptabilité avec AGO + BOX HT / mois</small><strong>{money(row.total_accounting_monthly_ht)}</strong></div><div><small>BOX HT</small><strong>{money(row.box_ht)}</strong></div><div><small>Paie HT / mois</small><strong>{money(row.payroll_ht)}</strong></div><div><small>Paie HT / an</small><strong>{money(row.annual_payroll_ht)}</strong></div><div><small>Bilan + AG HT / an</small><strong>{money(row.bilan_ag_ht)}</strong></div><div><small>Total annuel HT</small><strong>{money(row.annual_total_ht)}</strong></div><div><small>Total annuel TTC</small><strong>{money(row.annual_total_ttc)}</strong></div></div>
    </div>})}
    {message&&<p className="profile-save-note">{message}</p>}
  </Section>;
}

function HonorairesSection({value,onChange}) {
  const h={mensualises:false,periodicite:'mensuelle',compta_ht_annuel:'',compta_ttc_annuel:'',paie_active:false,paie_ht_mensuel:'',paie_ttc_mensuel:'',date_effet:'',date_revision:'',statut:'actif',notes:'',...value};
  const set=(key,v)=>onChange({...h,[key]:v});
  const num=v=>Number(String(v||'').replace(',','.'))||0;
  const payrollHt=h.paie_active?num(h.paie_ht_mensuel)*12:0;
  const payrollTtc=h.paie_active?num(h.paie_ttc_mensuel)*12:0;
  const totalHt=num(h.compta_ht_annuel)+payrollHt;
  const totalTtc=num(h.compta_ttc_annuel)+payrollTtc;
  const money=v=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(v);
  const field=(label,key,opts={})=><label className="profile-field"><span>{label}</span><input type={opts.type||'number'} min={opts.type==='date'?undefined:'0'} step={opts.type==='date'?undefined:'0.01'} value={h[key]??''} onChange={e=>set(key,e.target.value)} placeholder={opts.placeholder||'0,00'} /></label>;
  return <><Section title="Honoraires comptables" subtitle="Montants contractuels du dossier, hors données issues des comptes annuels.">
    <div className="profile-fields">
      <label className="profile-field"><span>Honoraires mensualisés ?</span><select value={h.mensualises?'oui':'non'} onChange={e=>set('mensualises',e.target.value==='oui')}><option value="oui">Oui</option><option value="non">Non</option></select></label>
      <label className="profile-field"><span>Modalité de facturation</span><select value={h.periodicite} onChange={e=>set('periodicite',e.target.value)}><option value="mensuelle">Mensuelle</option><option value="trimestrielle">Trimestrielle</option><option value="semestrielle">Semestrielle</option><option value="annuelle">Annuelle</option><option value="ponctuelle">Ponctuelle</option></select></label>
      {field('Honoraires comptables annuels HT (€)','compta_ht_annuel')}
      {field('Honoraires comptables annuels TTC (€)','compta_ttc_annuel')}
      {field('Date de prise d’effet','date_effet',{type:'date'})}
      {field('Date de dernière / prochaine révision','date_revision',{type:'date'})}
      <label className="profile-field"><span>Statut des honoraires</span><select value={h.statut} onChange={e=>set('statut',e.target.value)}><option value="actif">Actifs</option><option value="a_revoir">À revoir</option><option value="suspendu">Suspendus</option></select></label>
    </div>
  </Section>
  <Section title="Prestations de paie" subtitle="Activez cette rubrique uniquement si le cabinet réalise la paie pour ce client.">
    <div className="profile-fields">
      <label className="profile-field"><span>Le dossier comporte de la paie ?</span><select value={h.paie_active?'oui':'non'} onChange={e=>set('paie_active',e.target.value==='oui')}><option value="non">Non</option><option value="oui">Oui</option></select></label>
      {h.paie_active&&<>{field('Honoraires de paie mensuels HT (€)','paie_ht_mensuel')}{field('Honoraires de paie mensuels TTC (€)','paie_ttc_mensuel')}</>}
    </div>
    {h.paie_active&&<div className="honoraires-annual-preview"><div><small>Paie annualisée HT</small><strong>{money(payrollHt)}</strong></div><div><small>Paie annualisée TTC</small><strong>{money(payrollTtc)}</strong></div></div>}
  </Section>
  <Section title="Récapitulatif annuel du dossier" subtitle="La paie est annualisée sur 12 mois à partir du tarif mensuel saisi.">
    <div className="honoraires-annual-preview"><div><small>Total annuel HT</small><strong>{money(totalHt)}</strong></div><div><small>Total annuel TTC</small><strong>{money(totalTtc)}</strong></div><div><small>Équivalent mensuel HT</small><strong>{money(totalHt/12)}</strong></div></div>
    <label className="profile-field full"><span>Observations / conditions particulières</span><textarea rows="3" value={h.notes} onChange={e=>set('notes',e.target.value)} placeholder="Périmètre des prestations, nombre de bulletins inclus, modalités particulières…"/></label>
  </Section></>;
}

function FiscalTrackingClientEditor({client,value,onChange}) {
  const [year,setYear]=useState(new Date().getFullYear());
  const sourceClient={...client,raw_data:{...(client.raw_data||{}),fiscaliteSuivi:value||{}}};
  const update=(module,changes)=>{
    const current=getFiscalModuleState(sourceClient,module,year);
    const next={...current,...changes};
    onChange(updateFiscalModuleState(value||{},module,year,next,next.applicable));
  };
  const input=(label,current,onChangeValue,type='text',step)=> <label className="profile-field"><span>{label}</span><input type={type} step={step} value={current??''} onChange={e=>onChangeValue(e.target.value)}/></label>;
  const check=(label,checked,onChangeValue)=><label className="fiscal-profile-check"><input type="checkbox" checked={!!checked} onChange={e=>onChangeValue(e.target.checked)}/><span>{label}</span></label>;
  const moduleState=module=>getFiscalModuleState(sourceClient,module,year);
  const installmentFields=(module,state,index,key='installments')=>{
    const item=(state[key]||[])[index]||{};
    const patch=changes=>{const items=[...(state[key]||[])];items[index]={...item,...changes};update(module,{[key]:items});};
    return <div className="fiscal-profile-installment" key={`${module}-${key}-${index}`}><strong>{module==='IS'?`Acompte ${index+1}`:module==='CVAE'?(index===0?'Acompte de juin':'Acompte de septembre'):'Acompte de juin'}</strong><div className="profile-fields">{input('Montant (€)',item.amount,v=>patch({amount:v}),'number','0.01')}{check('Déclaré',item.declared,v=>patch({declared:v,declarationDate:v?(item.declarationDate||new Date().toISOString().slice(0,10)):''}))}{check('Payé',item.paid,v=>patch({paid:v,paymentDate:v?(item.paymentDate||new Date().toISOString().slice(0,10)):''}))}{item.declared&&input('Date de déclaration',item.declarationDate,v=>patch({declarationDate:v}),'date')}{item.paid&&input('Date de paiement',item.paymentDate,v=>patch({paymentDate:v}),'date')}</div></div>;
  };
  const is=moduleState('IS'),ir=moduleState('IR'),cfe=moduleState('CFE'),cvae=moduleState('CVAE');
  const isReferenceAmount=Number(is.referenceAmount||getFiscalModuleState(sourceClient,'IS',year-1).annualAmount||is.annualAmount||0);
  const isInstallmentsEnabled=is.installmentsEnabled==null?isReferenceAmount>3000:!!is.installmentsEnabled;
  const cvaeReferenceAmount=Number(getFiscalModuleState(sourceClient,'CVAE',year-1).amount||0);
  const cvaeInstallmentsEnabled=cvae.installmentsEnabled==null?cvaeReferenceAmount>1500:!!cvae.installmentsEnabled;
  return <div className="fiscal-profile-editor">
    <Section title="Suivi fiscal du dossier" subtitle="Les paramètres et états enregistrés ici sont partagés avec le tableau TVA & Fiscalité.">
      <div className="fiscal-profile-year"><span>Exercice</span><button type="button" onClick={()=>setYear(v=>v-1)}>‹</button><strong>{year}</strong><button type="button" onClick={()=>setYear(v=>v+1)}>›</button></div>
    </Section>
    <Section title="IS — Impôt sur les sociétés">{check('Dossier soumis à l’IS',is.applicable,v=>update('IS',{applicable:v}))}<div className="profile-fields">{input('Montant annuel IS (€)',is.annualAmount,v=>update('IS',{annualAmount:v,installments:(is.installments||[]).map(item=>item.amountManual?item:{...item,amount:calculateInstallment(is.referenceAmount||getFiscalModuleState(sourceClient,'IS',year-1).annualAmount||v,4)})}),'number','0.01')}{input('IS de référence N-1 (€)',is.referenceAmount||getFiscalModuleState(sourceClient,'IS',year-1).annualAmount||'',v=>update('IS',{referenceAmount:v,installments:(is.installments||[]).map(item=>item.amountManual?item:{...item,amount:calculateInstallment(v,4)})}),'number','0.01')}{check('Déclaration effectuée',is.declared,v=>update('IS',{declared:v,declarationDate:v?(is.declarationDate||new Date().toISOString().slice(0,10)):''}))}{is.declared&&input('Date de déclaration',is.declarationDate,v=>update('IS',{declarationDate:v}),'date')}{check('IS payé',is.paid,v=>update('IS',{paid:v,paymentDate:v?(is.paymentDate||new Date().toISOString().slice(0,10)):''}))}{is.paid&&input('Date de paiement',is.paymentDate,v=>update('IS',{paymentDate:v}),'date')}{check('Activer les quatre acomptes',isInstallmentsEnabled,v=>update('IS',{installmentsEnabled:v,installments:v?(is.installments||[]).map(item=>item.amountManual?item:{...item,amount:calculateInstallment(is.referenceAmount||getFiscalModuleState(sourceClient,'IS',year-1).annualAmount||is.annualAmount,4)}):is.installments}))}</div>{isInstallmentsEnabled&&<div className="fiscal-profile-installments">{[0,1,2,3].map(index=>installmentFields('IS',is,index))}</div>}</Section>
    <Section title="IR — Impôt sur le revenu">{check('Dossier soumis à l’IR',ir.applicable,v=>update('IR',{applicable:v}))}<div className="profile-fields">{input('Montant IR (€)',ir.amount,v=>update('IR',{amount:v}),'number','0.01')}{check('IR payé',ir.paid,v=>update('IR',{paid:v,paymentDate:v?(ir.paymentDate||new Date().toISOString().slice(0,10)):''}))}{ir.paid&&input('Date de paiement',ir.paymentDate,v=>update('IR',{paymentDate:v}),'date')}{check('Le gérant a pris des dividendes',ir.dividendsTaken,v=>update('IR',{dividendsTaken:v,dividendsAmount:v?ir.dividendsAmount:''}))}{ir.dividendsTaken&&input('Montant des dividendes (€)',ir.dividendsAmount,v=>update('IR',{dividendsAmount:v}),'number','0.01')}<label className="profile-field"><span>Suivi de déclaration</span><select value={ir.declarationStatus||'cabinet_to_declare'} onChange={e=>update('IR',{declarationStatus:e.target.value,informedDate:e.target.value==='manager_informed'?(ir.informedDate||new Date().toISOString().slice(0,10)):'',declarationDate:e.target.value==='completed'?(ir.declarationDate||new Date().toISOString().slice(0,10)):''})}><option value="cabinet_to_declare">À déclarer par le cabinet</option><option value="manager_informed">Gérant informé</option><option value="completed">Déclaration effectuée</option></select></label>{ir.informedDate&&input('Date d’information',ir.informedDate,v=>update('IR',{informedDate:v}),'date')}{ir.declarationDate&&input('Date de déclaration',ir.declarationDate,v=>update('IR',{declarationDate:v}),'date')}</div></Section>
    <Section title="CFE — Cotisation foncière des entreprises">{check('Dossier concerné par la CFE',cfe.applicable,v=>update('CFE',{applicable:v}))}<div className="profile-fields">{check('CFE mensualisée',cfe.monthly,v=>update('CFE',{monthly:v}))}{input('Montant CFE (€)',cfe.amount,v=>update('CFE',{amount:v}),'number','0.01')}{check('CFE payée',cfe.paid,v=>update('CFE',{paid:v,paymentDate:v?(cfe.paymentDate||new Date().toISOString().slice(0,10)):''}))}{cfe.paid&&input('Date de paiement',cfe.paymentDate,v=>update('CFE',{paymentDate:v}),'date')}{check('Acompte de juin à suivre',cfe.juneDepositEnabled,v=>update('CFE',{juneDepositEnabled:v}))}</div>{cfe.juneDepositEnabled&&<div className="fiscal-profile-installment"><strong>Acompte de juin</strong><div className="profile-fields">{input('Montant (€)',cfe.juneDeposit?.amount,v=>update('CFE',{juneDeposit:{...(cfe.juneDeposit||{}),amount:v}}),'number','0.01')}{check('Déclaré',cfe.juneDeposit?.declared,v=>update('CFE',{juneDeposit:{...(cfe.juneDeposit||{}),declared:v,declarationDate:v?(cfe.juneDeposit?.declarationDate||new Date().toISOString().slice(0,10)):''}}))}{check('Payé',cfe.juneDeposit?.paid,v=>update('CFE',{juneDeposit:{...(cfe.juneDeposit||{}),paid:v,paymentDate:v?(cfe.juneDeposit?.paymentDate||new Date().toISOString().slice(0,10)):''}}))}{cfe.juneDeposit?.declared&&input('Date de déclaration',cfe.juneDeposit?.declarationDate,v=>update('CFE',{juneDeposit:{...(cfe.juneDeposit||{}),declarationDate:v}}),'date')}{cfe.juneDeposit?.paid&&input('Date de paiement',cfe.juneDeposit?.paymentDate,v=>update('CFE',{juneDeposit:{...(cfe.juneDeposit||{}),paymentDate:v}}),'date')}</div></div>}</Section>
    <Section title="CVAE — Cotisation sur la valeur ajoutée">{check('Dossier concerné par la CVAE',cvae.applicable,v=>update('CVAE',{applicable:v}))}<div className="profile-fields">{input('Chiffre d’affaires HT (€)',cvae.turnover,v=>update('CVAE',{turnover:v,declaration1330Required:Number(v)>152500}),'number','0.01')}{input('Valeur ajoutée (€)',cvae.valueAdded,v=>update('CVAE',{valueAdded:v}),'number','0.01')}{input('Montant CVAE estimé (€)',cvae.amount,v=>update('CVAE',{amount:v}),'number','0.01')}{check('Acomptes activés',cvaeInstallmentsEnabled,v=>update('CVAE',{installmentsEnabled:v,installments:v?(cvae.installments||[]).map(item=>item.amountManual?item:{...item,amount:calculateInstallment(cvaeReferenceAmount,2)}):cvae.installments}))}{check('Déclaration 1330 requise',cvae.declaration1330Required,v=>update('CVAE',{declaration1330Required:v}))}<label className="profile-field"><span>Déclaration 1330</span><select value={cvae.declaration1330Status||'a_faire'} onChange={e=>update('CVAE',{declaration1330Status:e.target.value,declaration1330Date:e.target.value==='declared'?(cvae.declaration1330Date||new Date().toISOString().slice(0,10)):''})}><option value="a_faire">À faire</option><option value="declared">Déclarée</option><option value="not_required">Non requise</option></select></label>{cvae.declaration1330Date&&input('Date 1330',cvae.declaration1330Date,v=>update('CVAE',{declaration1330Date:v}),'date')}{check('Liquidation 1329-DEF déclarée',cvae.liquidationDeclared,v=>update('CVAE',{liquidationDeclared:v,liquidationDate:v?(cvae.liquidationDate||new Date().toISOString().slice(0,10)):''}))}{cvae.liquidationDeclared&&input('Date de liquidation',cvae.liquidationDate,v=>update('CVAE',{liquidationDate:v}),'date')}{input('Solde à payer (€)',cvae.balance,v=>update('CVAE',{balance:v}),'number','0.01')}{check('Solde payé',cvae.balancePaid,v=>update('CVAE',{balancePaid:v,balancePaymentDate:v?(cvae.balancePaymentDate||new Date().toISOString().slice(0,10)):''}))}{cvae.balancePaid&&input('Date de paiement du solde',cvae.balancePaymentDate,v=>update('CVAE',{balancePaymentDate:v}),'date')}</div>{cvaeInstallmentsEnabled&&<div className="fiscal-profile-installments">{[0,1].map(index=>installmentFields('CVAE',cvae,index))}</div>}</Section>
  </div>;
}

function Section({title,subtitle,action,children}){return <section className="panel profile-section"><div className="profile-section-heading"><div><h3>{title}</h3>{subtitle&&<p>{subtitle}</p>}</div>{action}</div>{children}</section>}
function EnrichBox({lookup,setLookup,onSearch,loading}){return <div className="enrich-box"><div><strong>Actualisation de la fiche client et des dirigeants</strong><small>Recherche par SIREN ou SIRET · API officielle Recherche d’entreprises</small></div><div className="enrich-controls"><input value={lookup} onChange={e=>setLookup(e.target.value)} placeholder="SIREN ou SIRET"/><button className="secondary-button" onClick={onSearch} disabled={loading}>{loading?<Loader2 size={14} className="spin"/>:<Search size={14}/>} Actualiser les données</button></div></div>}
function SelectFields({fields,value,onChange}){return <div className="profile-fields">{fields.map(([key,label,options])=><label className="profile-field" key={key}><span>{label}</span><select value={value?.[key]||''} onChange={e=>onChange(key,e.target.value)}><option value="">— À renseigner —</option>{options.map(option=>{const optionValue=typeof option==='string'?option:option.value;const optionLabel=typeof option==='string'?option:option.label;return <option key={optionValue} value={optionValue}>{optionLabel}</option>})}</select></label>)}</div>}
function Fields({fields,value,onChange}){return <div className="profile-fields">{fields.map(([key,label,type])=><label className="profile-field" key={key}><span>{label}</span><input type={type||'text'} value={value?.[key]||''} onChange={e=>onChange(key,e.target.value)} placeholder="Non renseigné"/></label>)}</div>}
function RepeatRows({rows=[],fields,onChange}){return <div className="repeat-list">{rows.length===0&&<p className="profile-empty">Aucune information enregistrée.</p>}{rows.map((row,i)=><div className="repeat-card" key={i}><div className="repeat-card-title"><strong>Élément {i+1}</strong><button className="icon-button danger" onClick={()=>onChange(rows.filter((_,n)=>n!==i))}><Trash2 size={14}/></button></div><div className="profile-fields">{fields.map(([key,label,type])=><label className="profile-field" key={key}><span>{label}</span><input type={type||'text'} value={row[key]||''} onChange={e=>onChange(rows.map((r,n)=>n===i?{...r,[key]:e.target.value}:r))}/></label>)}</div></div>)}</div>}
function Financials({rows,onChange}){const fields=[['year','Exercice'],['revenue','Chiffre d’affaires (€)'],['net_result','Résultat net (€)'],['operating_result','Résultat exploitation (€)'],['equity','Capitaux propres (€)'],['total_assets','Total bilan (€)'],['debt','Endettement (€)'],['closing_date','Clôture','date'],['source','Source']];return <div className="finance-table-wrap"><table className="finance-table"><thead><tr>{fields.map(f=><th key={f[0]}>{f[1]}</th>)}<th/></tr></thead><tbody>{rows.length===0?<tr><td colSpan="10" className="profile-empty">Non disponible — ajoutez un exercice pour afficher les données.</td></tr>:rows.map((r,i)=><tr key={i}>{fields.map(([k,l,t])=><td key={k}><input type={t||'text'} value={r[k]||''} onChange={e=>onChange(rows.map((x,n)=>n===i?{...x,[k]:e.target.value}:x))} placeholder="—"/></td>)}<td><button className="icon-button danger" onClick={()=>onChange(rows.filter((_,n)=>n!==i))}><Trash2 size={13}/></button></td></tr>)}</tbody></table><div className="finance-source-note"><ShieldCheck size={14}/> Source de chaque exercice à préciser : comptes publics, document client ou saisie manuelle.</div></div>}
function FinanceChart({rows}){const data=rows.filter(r=>Number(r.revenue)>0).sort((a,b)=>String(a.year).localeCompare(String(b.year))).slice(-6);const max=Math.max(1,...data.map(r=>Number(r.revenue)));return <div className="finance-chart">{data.length?data.map((r,i)=><div className="finance-bar-col" key={`${r.year}-${i}`}><strong>{Number(r.revenue).toLocaleString('fr-FR')} €</strong><div className="finance-bar-track"><i style={{height:`${Math.max(4,Number(r.revenue)/max*100)}%`}}/></div><small>{r.year}</small></div>):<div className="profile-empty">Données financières non disponibles.</div>}</div>}
function Contacts({rows,onChange}){return <div className="repeat-list">{rows.length===0&&<p className="profile-empty">Aucun contact renseigné.</p>}{rows.map((r,i)=><div className="repeat-card" key={i}><div className="repeat-card-title"><strong>{[r.first_name,r.last_name].filter(Boolean).join(' ')||`Contact ${i+1}`}</strong><label className="primary-contact"><input type="radio" checked={!!r.is_primary} onChange={()=>onChange(rows.map((x,n)=>({...x,is_primary:n===i})))}/> Contact principal</label><button className="icon-button danger" onClick={()=>onChange(rows.filter((_,n)=>n!==i))}><Trash2 size={14}/></button></div><div className="profile-fields">{[['first_name','Prénom'],['last_name','Nom'],['function','Fonction'],['department','Service'],['phone','Téléphone'],['email','E-mail']].map(([k,l])=><label className="profile-field" key={k}><span>{l}</span><input value={r[k]||''} onChange={e=>onChange(rows.map((x,n)=>n===i?{...x,[k]:e.target.value}:x))}/></label>)}<label className="profile-field"><span>Type de contact</span><select value={r.types?.[0]||'Autre'} onChange={e=>onChange(rows.map((x,n)=>n===i?{...x,types:[e.target.value]}:x))}>{CONTACT_TYPES.map(t=><option key={t}>{t}</option>)}</select></label></div></div>)}</div>}
function Documents({rows,onOpen,onDelete,onUpdate}){return <div className="document-list">{rows.length===0&&<p className="profile-empty">Aucun document ajouté.</p>}{rows.map(d=><div className="document-row" key={d.id}><div className="document-icon"><FileText size={17}/></div><div className="document-copy"><strong>{d.name}</strong><small>Ajouté le {fmt(d.added_at)} · {d.size_bytes?`${(d.size_bytes/1024).toFixed(0)} Ko`:''}</small><div className="document-meta-edit"><select value={d.document_type||'Autre'} onChange={e=>onUpdate(d,{document_type:e.target.value})}>{DOC_TYPES.map(t=><option key={t}>{t}</option>)}</select><input aria-label="Date d’expiration" type="date" value={d.expires_at||''} onChange={e=>onUpdate(d,{expires_at:e.target.value||null})}/><input aria-label="Commentaire" placeholder="Commentaire" value={d.comment||''} onChange={e=>onUpdate(d,{comment:e.target.value})} onBlur={e=>onUpdate(d,{comment:e.target.value})}/></div>{d.expires_at&&<small className={new Date(d.expires_at)<new Date()?'expired':''}>{new Date(d.expires_at)<new Date()?'Expiré':'Expire le'} {fmt(d.expires_at)}</small>}</div><button className="icon-button" title="Ouvrir" onClick={()=>onOpen(d)}><Download size={15}/></button><button className="icon-button danger" title="Supprimer" onClick={()=>onDelete(d)}><Trash2 size={14}/></button></div>)}</div>}
function Timeline({rows,onChange}){return <div className="timeline-list">{rows.length===0&&<p className="profile-empty">Aucun événement enregistré.</p>}{rows.map((r,i)=><div className="timeline-row" key={i}><input type="date" value={r.date||''} onChange={e=>onChange(rows.map((x,n)=>n===i?{...x,date:e.target.value}:x))}/><div><input value={r.title||''} placeholder="Titre de l’événement" onChange={e=>onChange(rows.map((x,n)=>n===i?{...x,title:e.target.value}:x))}/><textarea rows="2" value={r.details||''} placeholder="Compte rendu, échange ou action…" onChange={e=>onChange(rows.map((x,n)=>n===i?{...x,details:e.target.value}:x))}/></div><button className="icon-button danger" onClick={()=>onChange(rows.filter((_,n)=>n!==i))}><Trash2 size={14}/></button></div>)}</div>}
function fieldLabel(key){return ({legal_name:'Raison sociale',siren:'SIREN',siret:'SIRET',legal_form:'Forme juridique',naf_code:'Code NAF',naf_label:'Libellé NAF',city:'Ville',postal_code:'Code postal',head_office:'Adresse du siège',creation_date:'Date de création'})[key]||key}
