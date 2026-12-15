import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowLeft, Building2, CheckCircle2, FolderOpen, Plus, RefreshCw, Save, Search, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import * as api from './clientCreationApi';
import { calculateInitialClientBudget } from './clientBudgetCalculations';
import * as engagementApi from '../engagement/engagementApi';
import EngagementLettersPanel from '../engagement/EngagementLettersPanel';
import { countByState } from '../engagement/engagementLetters';
import { DEFAULT_SETTINGS } from '../approvalSettings';
import './client-creation.css';

const LEGAL_FORMS = ['EI', 'EURL', 'SARL', 'SAS', 'SASU', 'SCI', 'SCM', 'SELARL', 'SNC', 'Association'];
const TAX_REGIMES = ['IS — Impôt sur les sociétés', 'IR — Impôt sur le revenu'];
const TAX_IMPOSITIONS = ['À renseigner', 'Réel simplifié — IS', 'Réel normal — IS'];
const TAX_CATEGORIES = ['Auto-détection', 'BIC — bénéfices industriels et commerciaux', 'BNC — bénéfices non commerciaux', 'BA — bénéfices agricoles', 'EI — entreprise individuelle', 'IS — société à l’IS'];
const sectorFromNaf = (code, official = '') => {
  const sections = {A:'Agriculture, sylviculture et pêche',B:'Industries extractives',C:'Industrie manufacturière',D:'Énergie',E:'Eau, assainissement et déchets',F:'Construction',G:'Commerce et réparation automobile',H:'Transports et entreposage',I:'Hébergement et restauration',J:'Information et communication',K:'Activités financières et d’assurance',L:'Activités immobilières',M:'Activités spécialisées, scientifiques et techniques',N:'Services administratifs et de soutien',O:'Administration publique',P:'Enseignement',Q:'Santé humaine et action sociale',R:'Arts, spectacles et activités récréatives',S:'Autres activités de services',T:'Activités des ménages',U:'Activités extra-territoriales'};
  const label = String(official || '').trim();
  if (label.length > 2) return label;
  return sections[label.toUpperCase()] || sections[String(code || '').trim().charAt(0).toUpperCase()] || '';
};

const VAT_REGIMES = ['Franchise en base', 'Réel simplifié', 'Réel mensuel', 'Réel trimestriel', 'Non applicable'];
const OPENING_LABEL = { not_requested: 'Ouverture non demandée', pending: 'Ouverture à valider', rejected: 'Ouverture refusée', created: 'Dossier créé' };
const OPENING_TONE = { not_requested: '', pending: 'amber', rejected: 'red', created: 'green' };
const initial = {
  tradeName: '', nafCode: '', workforceBand: '', administrativeStatus: '', addressExtra: '', country: 'France', payrollCount: '', payrollUnitPrice: '', payrollHt: '', accountingHt: '', bilanHt: '', agHt: '', bilanAgMonthlyHt: '', totalAccountingMonthlyHt: '', totalPayrollAccountingMonthlyHt: '', annualPayrollHt: '', annualAccountingHt: '', annualPayrollAccountingHt: '', annualAccountingTtc: '', annualPayrollAccountingTtc: '', leaders: '',
  name: '', contact: '', email: '', phone: '', address: '', postalCode: '', city: '', siren: '', siret: '', activity: '', legalForm: '', capital: '', sector: '', taxRegime: '', taxImposition: 'À renseigner', taxCategory: 'Auto-détection', vatRegime: '',
  companyCreationDate: '', firstFiscalYearEnd: '', firstFiscalYearType: 'court_31_12', software: 'MYUNISOFT',
  teamAssignment: { expertId: '', chefMissionId: '', collaborateurId: '', collaborateurAssistantId: '' },
  openingStatus: 'not_requested', convertedClientId: null, openingNote: '', notes: '',
};
const TEAM_FIELDS = [
  ['expertId', 'Expert', 'expert'], ['chefMissionId', 'Chef de mission', 'chef_mission'],
  ['collaborateurId', 'Collaborateur comptable', 'collaborateur'], ['collaborateurAssistantId', 'Collaborateur assistant', 'collaborateur_assistant'],
];

function lettersSummary(letters) {
  if (!letters?.length) return 'Aucune lettre suivie';
  const c = countByState(letters);
  return `${c.complete}/${letters.length} lettre(s) complète(s)`;
}

export default function ClientCreationPage({ userId, member, onRefreshWorkspace, onOpenClient, onOpenPermanentDocs }) {
  const [rows, setRows] = useState([]);
  const [lettersByProspect, setLettersByProspect] = useState({});
  const [form, setForm] = useState(null);
  const [current, setCurrent] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [teamOptions, setTeamOptions] = useState([]);
  const [teamLoading, setTeamLoading] = useState(false);
  const [openingNote, setOpeningNote] = useState('');
  const [portfolios, setPortfolios] = useState([]);
  const [selectedPortfolio, setSelectedPortfolio] = useState('');
  const [deletingId, setDeletingId] = useState(null);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [registryLoading, setRegistryLoading] = useState(false);
  const [registryNotice, setRegistryNotice] = useState('');

  const load = async () => {
    try { setRows(await api.listProspects()); setError(''); } catch (e) { setError(e.message || 'Chargement impossible.'); }
    try {
      const all = await engagementApi.listAll();
      const grouped = {};
      all.forEach(l => { if (l.prospectId) (grouped[l.prospectId] ||= []).push(l); });
      setLettersByProspect(grouped);
    } catch { /* table de suivi absente : le résumé reste vide */ }
  };
  useEffect(() => {
    load();
    api.loadApprovalSettings().then(setSettings).catch(() => {});
    if (member?.role === 'super_admin') api.listOpeningPortfolios().then(setPortfolios).catch(e => setError(e.message || 'Chargement des portefeuilles impossible.'));
  }, []); // eslint-disable-line

  const patch = (k, v) => setForm(f => {
    if (k === 'taxCategory' && String(v).startsWith('BNC')) return { ...f, taxCategory: v, firstFiscalYearType: 'court_31_12', firstFiscalYearEnd: f.companyCreationDate ? `${f.companyCreationDate.slice(0,4)}-12-31` : f.firstFiscalYearEnd };
    if (k === 'taxRegime' && String(v).startsWith('IS')) return { ...f, taxRegime: v, taxCategory: 'IS — société à l’IS' };
    const next = { ...f, [k]: v };
    if (['payrollCount', 'payrollUnitPrice', 'accountingHt', 'bilanHt', 'agHt', 'vatRegime'].includes(k)) {
      const computed = calculateInitialClientBudget(next);
      Object.assign(next, { payrollHt: computed.payrollHt, bilanAgMonthlyHt: computed.bilanAgMonthlyHt, totalAccountingMonthlyHt: computed.totalAccountingMonthlyHt, totalPayrollAccountingMonthlyHt: computed.totalPayrollAccountingMonthlyHt, annualPayrollHt: computed.annualPayrollHt, annualAccountingHt: computed.annualAccountingHt, annualPayrollAccountingHt: computed.annualPayrollAccountingHt, annualAccountingTtc: computed.annualAccountingTtc, annualPayrollAccountingTtc: computed.annualPayrollAccountingTtc });
    }
    return next;
  });
  const patchAssignment = (k, v) => setForm(f => ({ ...f, teamAssignment: { ...(f.teamAssignment || {}), [k]: v } }));
  const enrichCompany = async () => {
    const identifier = String(form?.siren || form?.siret || '').replace(/\s/g, '');
    if (!/^\d{9}(\d{5})?$/.test(identifier)) { setError('Saisissez un SIREN (9 chiffres) ou un SIRET (14 chiffres).'); return; }
    setRegistryLoading(true); setRegistryNotice(''); setError('');
    try {
      const response = await fetch(`https://recherche-entreprises.api.gouv.fr/search?q=${encodeURIComponent(identifier)}&per_page=10`);
      if (!response.ok) throw new Error(`Le service public de recherche est indisponible (${response.status}).`);
      const json = await response.json();
      const result = (json.results || []).find(x => x.siren === identifier.slice(0, 9) || x.siege?.siret === identifier) || json.results?.[0];
      if (!result) throw new Error('Aucune entreprise trouvée pour cet identifiant.');
      const h = result.siege || {};
      const rawLegalForm = result.libelle_nature_juridique || result.nature_juridique_libelle || result.forme_juridique_libelle || result.forme_juridique || '';
      const legalText = String(rawLegalForm).toLowerCase();
      const legalForm = /association/.test(legalText) ? 'Association' : /société civile immobilière|\bsci\b/.test(legalText) ? 'SCI' : /société civile de moyens|\bscm\b/.test(legalText) ? 'SCM' : /selarl/.test(legalText) ? 'SELARL' : /sasu/.test(legalText) ? 'SASU' : /société par actions simplifiée|\bsas\b/.test(legalText) ? 'SAS' : /eurl/.test(legalText) ? 'EURL' : /sarl|responsabilité limitée/.test(legalText) ? 'SARL' : /société en nom collectif|\bsnc\b/.test(legalText) ? 'SNC' : /entrepreneur individuel|\bei\b/.test(legalText) ? 'EI' : rawLegalForm;
      const leaders = (result.dirigeants || []).map(d => [d.prenoms, d.nom || d.denomination, d.qualite].filter(Boolean).join(' — ')).join('\n');
      const nafCode = result.activite_principale || h.activite_principale || '';
      const detectedCategory = String(form.taxRegime || '').startsWith('IS') ? 'IS — société à l’IS' : (/^(01|02|03)/.test(nafCode) ? 'BA — bénéfices agricoles' : (/^(69|70|71|72|73|74|75|85|86|87|88)/.test(nafCode) ? 'BNC — bénéfices non commerciaux' : (String(legalForm).toUpperCase()==='EI' ? 'EI — entreprise individuelle' : 'Auto-détection')));
      const taxCategory = form.taxCategory && form.taxCategory !== 'Auto-détection' ? form.taxCategory : detectedCategory;
      const created = result.date_creation || form.companyCreationDate || '';
      const longSuggested = Boolean(created) && Number(created.slice(5,7)) >= 7 && !taxCategory.startsWith('BNC');
      setForm(f => ({ ...f, name: result.nom_complet || result.nom_raison_sociale || f.name, siren: result.siren || f.siren, siret: h.siret || (identifier.length === 14 ? identifier : f.siret), address: [h.numero_voie, h.type_voie, h.libelle_voie, h.complement_adresse].filter(Boolean).join(' '), postalCode: h.code_postal || '', city: h.libelle_commune || '', activity: result.libelle_activite_principale || result.activite_principale || '', nafCode: result.activite_principale || h.activite_principale || '', workforceBand: result.tranche_effectif_salarie || '', administrativeStatus: result.etat_administratif || h.etat_administratif || '', tradeName: result.nom_commercial || '', addressExtra: h.complement_adresse || '', country: 'France', legalForm: legalForm || f.legalForm, capital: result.capital_social || f.capital, taxRegime: f.taxRegime || '', taxImposition: f.taxImposition || 'À renseigner', taxCategory, sector: sectorFromNaf(nafCode, result.libelle_section_activite_principale || result.section_activite_principale) || f.sector, companyCreationDate: created, firstFiscalYearType: longSuggested ? 'long_personnalise' : 'court_31_12', firstFiscalYearEnd: created ? `${Number(created.slice(0,4)) + (longSuggested ? 1 : 0)}-12-31` : f.firstFiscalYearEnd, leaders: leaders || f.leaders }));
      setRegistryNotice(`Informations récupérées depuis l’API officielle Recherche d’entreprises. ${result.dirigeants?.length || 0} dirigeant(s) détecté(s). Vérifiez les données avant l’enregistrement.`);
    } catch (e) { setError(e.message || 'Recherche d’entreprise impossible.'); }
    finally { setRegistryLoading(false); }
  };
  const loadTeam = async prospectId => {
    if (!prospectId) return;
    setTeamLoading(true);
    try { setTeamOptions(await api.listOpeningTeam(prospectId)); }
    catch (e) { setTeamOptions([]); setError(e.message || 'Chargement des affectations impossible.'); }
    finally { setTeamLoading(false); }
  };
  const edit = r => {
    setCurrent(r?.id || null); setTeamOptions([]); setOpeningNote(r?.openingNote || '');
    setSelectedPortfolio(r?.portefeuilleId || member?.portefeuilleId || '');
    const nextForm = r ? { ...initial, ...r, teamAssignment: { ...initial.teamAssignment, ...(r.teamAssignment || {}) } } : { ...initial };
    const computed = calculateInitialClientBudget(nextForm);
    Object.assign(nextForm, { payrollHt: computed.payrollHt, bilanAgMonthlyHt: computed.bilanAgMonthlyHt, totalAccountingMonthlyHt: computed.totalAccountingMonthlyHt, totalPayrollAccountingMonthlyHt: computed.totalPayrollAccountingMonthlyHt, annualPayrollHt: computed.annualPayrollHt, annualAccountingHt: computed.annualAccountingHt, annualPayrollAccountingHt: computed.annualPayrollAccountingHt, annualAccountingTtc: computed.annualAccountingTtc, annualPayrollAccountingTtc: computed.annualPayrollAccountingTtc });
    setForm(nextForm);
    setError('');
    if (r?.id) loadTeam(r.id);
  };
  const persist = async () => {
    if (!form?.name.trim()) throw new Error('La dénomination du client est obligatoire.');
    if (member?.role === 'super_admin' && !selectedPortfolio) throw new Error('Sélectionnez le portefeuille de destination.');
    const id = await api.saveProspect({ id: current, data: form, userId, portefeuilleId: selectedPortfolio || undefined });
    setCurrent(id);
    return id;
  };
  const save = async () => {
    setBusy(true); setError('');
    try { const id = await persist(); await load(); if (!teamOptions.length) await loadTeam(id); }
    catch (e) { setError(e.message || 'Enregistrement impossible.'); }
    finally { setBusy(false); }
  };
  const requestOpening = async () => {
    setBusy(true); setError('');
    try {
      if (!form.companyCreationDate || !form.firstFiscalYearEnd) throw new Error('Renseignez la date de création de la société et la clôture du premier exercice.');
      if (!form.teamAssignment?.collaborateurId) throw new Error('Affectez un collaborateur comptable avant de demander l’ouverture.');
      const id = await persist();
      await api.requestClientOpening(id, openingNote);
      setForm(f => ({ ...f, openingStatus: 'pending', openingNote }));
      await load();
    } catch (e) { setError(e.message || 'Demande d’ouverture impossible.'); }
    finally { setBusy(false); }
  };
  const approveOpening = async () => {
    setBusy(true); setError('');
    try {
      const id = await persist();
      const result = await api.createClientFromProspect(id);
      setForm(f => ({ ...f, openingStatus: 'created', convertedClientId: result.client_id }));
      await load(); await onRefreshWorkspace?.();
    } catch (e) { setError(e.message || 'Création du dossier Novacab impossible.'); }
    finally { setBusy(false); }
  };
  const rejectOpening = async () => {
    setBusy(true); setError('');
    try { await api.rejectClientOpening(current, openingNote); setForm(f => ({ ...f, openingStatus: 'rejected', openingNote })); await load(); }
    catch (e) { setError(e.message || 'Refus de l’ouverture impossible.'); }
    finally { setBusy(false); }
  };
  const deleteProspect = async r => {
    if (!r?.id || r.convertedClientId || r.openingStatus === 'pending' || deletingId) return;
    if (!window.confirm(`Supprimer définitivement « ${r.name} » (dossier non encore créé) et le suivi de ses lettres ? Cette action est irréversible.`)) return;
    setDeletingId(r.id); setError('');
    try { await api.deleteProspect(r.id); await load(); }
    catch (e) { setError(e.message || 'Suppression impossible.'); }
    finally { setDeletingId(null); }
  };

  const memberRoles = [member?.role, ...(member?.roles || [])].filter(Boolean);
  const canApprove = memberRoles.some(role => (settings?.approverRoles || DEFAULT_SETTINGS.approverRoles).includes(role));
  const pendingApprovals = canApprove ? rows.filter(r => r.openingStatus === 'pending') : [];
  const filtered = useMemo(() => rows.filter(r => `${r.name} ${r.contact || ''}`.toLowerCase().includes(search.toLowerCase())), [rows, search]);
  const field = (label, key, type = 'text') => <label className="ldm-f"><span>{label}</span><input className="form-input" type={type} value={form[key] || ''} onChange={e => patch(key, e.target.value)} /></label>;
  const select = (label, key, opts) => <label className="ldm-f"><span>{label}</span><select className="form-input" value={form[key] || ''} onChange={e => patch(key, e.target.value)}><option value="">— À renseigner —</option>{opts.map(x => <option key={x}>{x}</option>)}</select></label>;

  if (form) {
    const locked = form.openingStatus === 'created';
    return <div className="ldm-editor">
      <div className="page-heading"><div><div className="eyebrow">OUVERTURE DE DOSSIER</div><h1>{current ? 'Modifier le client' : 'Nouveau client'}</h1>
        <p>Identification, préparation de l’ouverture du dossier Novacab et suivi des lettres de mission.</p></div>
        <button className="secondary-button" onClick={() => { setForm(null); setCurrent(null); load(); }}><ArrowLeft size={15} /> Retour à la liste</button></div>
      {error && <div className="bridge-error"><AlertCircle size={16} />{error}</div>}
      <div className="cc-grid">
        <section className="panel ldm-card"><h3>1 · Identification du client</h3>
          <div className="ldm-fields">
            
            <label className="ldm-f"><span>SIREN</span><input className="form-input" inputMode="numeric" maxLength={9} value={form.siren || ''} onChange={e => patch('siren', e.target.value.replace(/\D/g, '').slice(0,9))} /></label>
            <label className="ldm-f"><span>SIRET</span><input className="form-input" inputMode="numeric" maxLength={14} value={form.siret || ''} onChange={e => patch('siret', e.target.value.replace(/\D/g, '').slice(0,14))} /></label>
            <div className="ldm-f wide cc-registry-action">
              <div className="cc-registry-copy"><strong>Recherche automatique de l’entreprise</strong><small>Renseignez un SIREN ou un SIRET pour récupérer les informations officielles.</small></div>
              <button type="button" className="cc-registry-button" onClick={enrichCompany} disabled={registryLoading || locked}><Search size={16}/>{registryLoading ? 'Recherche en cours…' : 'Rechercher l’entreprise'}</button>
              <small className="cc-registry-footnote">Source : API officielle Recherche d’entreprises · Les informations récupérées restent modifiables.</small>
            </div>
            {registryNotice && <div className="ldm-notice ok wide"><CheckCircle2 size={15}/><span>{registryNotice}</span></div>}
            {field('Dénomination / entreprise', 'name')}{field('Contact / représentant', 'contact')}{field('Adresse e-mail', 'email', 'email')}{field('Téléphone', 'phone')}
            {field('Adresse du siège', 'address')}{field('Complément d’adresse', 'addressExtra')}{field('Code postal', 'postalCode')}{field('Ville', 'city')}{field('Pays', 'country')}{field('Nom commercial', 'tradeName')}{field('Activité', 'activity')}{field('Code NAF / APE', 'nafCode')}{field('Secteur d’activité', 'sector')}{field('Capital social (€)', 'capital')}{select('Régime fiscal', 'taxRegime', TAX_REGIMES)}{select('Régime d’imposition', 'taxImposition', TAX_IMPOSITIONS)}{select('Catégorie fiscale', 'taxCategory', TAX_CATEGORIES)}{field('Tranche d’effectif', 'workforceBand')}{field('Statut administratif', 'administrativeStatus')}
            {select('Forme juridique', 'legalForm', LEGAL_FORMS)}{select('Régime de TVA', 'vatRegime', VAT_REGIMES)}
            <label className="ldm-f wide"><span>Dirigeants détectés (à vérifier / compléter)</span><textarea className="form-input" rows="3" value={form.leaders || ''} onChange={e => patch('leaders', e.target.value)} placeholder="Nom, prénom et fonction des dirigeants" /></label>
          </div>
          {member?.role === 'super_admin' && <label className="ldm-f wide"><span>Portefeuille de destination *</span>
            <select className="form-input" value={selectedPortfolio} onChange={e => setSelectedPortfolio(e.target.value)}><option value="">— Sélectionner un portefeuille —</option>{portfolios.map(p => <option key={p.id} value={p.id}>{p.nom}</option>)}</select></label>}
          <label className="ldm-f wide"><span>Notes internes</span><textarea className="form-input" rows="2" value={form.notes || ''} onChange={e => patch('notes', e.target.value)} /></label>
          <div className="ldm-actions"><button className="primary-button" disabled={busy || locked} onClick={save}><Save size={14} /> Enregistrer</button></div>
        </section>

        <section className="panel ldm-card cc-budget-card"><h3>2 · Budget du client</h3>
          <p className="muted small">Saisissez uniquement les cinq éléments de base. Les montants mensuels, annuels et TTC sont calculés automatiquement.</p>
          <div className="ldm-fields">
            {[["NB PAIE", "payrollCount"], ["P.U PAIE HT", "payrollUnitPrice"], ["COMPTA HT / MOIS", "accountingHt"], ["BILAN HT / AN", "bilanHt"], ["AG HT / AN", "agHt"]].map(([label,key]) => <label className="ldm-f" key={key}><span>{label}</span><input className="form-input" type="number" min="0" step="0.01" value={form[key] ?? ''} onChange={e => patch(key,e.target.value)} /></label>)}
          </div>
          <div className="cc-budget-calculated"><h4>Récapitulatif calculé automatiquement</h4><div className="ldm-fields">
            {[['PAIE HT / MOIS','payrollHt'],['BILAN + AG HT / AN','bilanAgAnnualHt'],['BILAN + AG HT / MOIS','bilanAgMonthlyHt'],['TOTAL COMPTA HT / MOIS','totalAccountingMonthlyHt'],['TOTAL PAIE + COMPTA HT / MOIS','totalPayrollAccountingMonthlyHt'],['PAIE HT / AN','annualPayrollHt'],['COMPTA HT / AN','annualAccountingHt'],['TOTAL HT / AN','annualPayrollAccountingHt'],['TOTAL TTC / AN','annualPayrollAccountingTtc']].map(([label,key]) => <label className="ldm-f" key={key}><span>{label}</span><input className="form-input" type="number" value={key === 'bilanAgAnnualHt' ? ((Number(form.bilanHt)||0)+(Number(form.agHt)||0)).toFixed(2) : (form[key] ?? '')} readOnly /></label>)}
          </div><small className="muted">Le bilan et l’AG sont saisis en annuel puis mensualisés automatiquement. TVA : 20 % par défaut, 0 % en franchise en base ou non applicable.</small></div>
        </section>

        <section className="panel ldm-card"><h3>3 · Préparation de l’ouverture du dossier Novacab</h3>
          <p className="muted small">Ces informations servent à créer le dossier natif dans Novacab après décision interne. La lettre de mission signée et la validation LCB-FT ne sont pas des prérequis.</p>
          <div className="ldm-fields">
            <label className="ldm-f"><span>Date de création de la société</span><input className="form-input" type="date" value={form.companyCreationDate || ''} onChange={e => { const v = e.target.value; setForm(f => ({ ...f, companyCreationDate: v, firstFiscalYearEnd: v ? `${Number(v.slice(0, 4)) + (Number(v.slice(5, 7)) >= 7 && f.taxCategory !== 'BNC — bénéfices non commerciaux' ? 1 : 0)}-12-31` : f.firstFiscalYearEnd, firstFiscalYearType: v && Number(v.slice(5, 7)) >= 7 && f.taxCategory !== 'BNC — bénéfices non commerciaux' ? 'long_personnalise' : 'court_31_12' })); }} /></label>
            <label className="ldm-f"><span>Premier exercice comptable</span><select className="form-input" value={form.firstFiscalYearType || 'court_31_12'} onChange={e => { const v = e.target.value; setForm(f => ({ ...f, firstFiscalYearType: v, firstFiscalYearEnd: f.companyCreationDate ? `${Number(f.companyCreationDate.slice(0, 4)) + (v === 'long_personnalise' ? 1 : 0)}-12-31` : f.firstFiscalYearEnd })); }}><option value="court_31_12">Jusqu’au 31/12 de l’année de création</option><option value="long_personnalise" disabled={String(form.taxCategory||'').startsWith('BNC')}>Exercice long — clôture personnalisée</option></select></label>
            <label className="ldm-f"><span>Clôture du premier exercice</span><input className="form-input" type="date" min={form.companyCreationDate || undefined} disabled={form.firstFiscalYearType === 'court_31_12'} value={form.firstFiscalYearEnd || ''} onChange={e => patch('firstFiscalYearEnd', e.target.value)} /></label>
            <div className="ldm-f wide"><small className="muted small">Suggestion indicative : une création à partir de juillet propose un premier exercice long jusqu’au 31/12 de l’année suivante. La durée maximale du premier exercice est de 24 mois ; confirmez la date de clôture avec les statuts. Pour les BNC, la clôture est au 31/12.</small></div>
            <label className="ldm-f"><span>Logiciel comptable initial</span><input className="form-input" value={form.software || 'MYUNISOFT'} onChange={e => patch('software', e.target.value)} /></label>
          </div>
          <div className="ldm-fields" style={{ marginTop: 12 }}>
            {TEAM_FIELDS.map(([key, label, role]) => {
              const options = teamOptions.filter(t => t.role === role || (t.roles || []).includes(role));
              return <label className="ldm-f" key={key}><span>{label}{key === 'collaborateurId' ? ' *' : ''}</span>
                <select className="form-input" disabled={!current || teamLoading || locked} value={form.teamAssignment?.[key] || ''} onChange={e => patchAssignment(key, e.target.value)}>
                  <option value="">{!current ? 'Enregistrez d’abord le client' : '— Non affecté —'}</option>{options.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>;
            })}
          </div>
          {teamLoading && <p className="muted small"><RefreshCw size={13} className="spin" /> Chargement des collaborateurs du portefeuille…</p>}
        </section>

        <section className="panel ldm-card"><h3>4 · Lettres de mission</h3>
          <EngagementLettersPanel ownerKind="prospect" ownerId={current} portefeuilleId={selectedPortfolio || form.portefeuilleId || member?.portefeuilleId || ''} userId={userId} onChange={next => setLettersByProspect(m => ({ ...m, [current]: next }))} />
        </section>

        {current && <section className="panel ldm-card"><h3><ShieldCheck size={17} /> 5 · Décision interne d’ouverture</h3>
          {locked ? <div className="ldm-notice ok"><CheckCircle2 size={16} /><span>Dossier créé dans Novacab. Identifiant : <strong>{form.convertedClientId}</strong>
            <span className="small" style={{ display: 'block' }}>Le dossier est créé et lié à ce client. Il ne sera pas recréé lors des prochaines tentatives. Le suivi des lettres est désormais rattaché à la fiche client.</span>
            {onOpenClient && <button type="button" className="secondary-button" style={{ marginTop: 8 }} onClick={() => onOpenClient(form.convertedClientId)}><Building2 size={14} /> Ouvrir la fiche client</button>}{onOpenPermanentDocs && <button type="button" className="secondary-button" style={{ marginTop: 8, marginLeft: 8 }} onClick={() => onOpenPermanentDocs(form.convertedClientId)}><FolderOpen size={14} /> Compléter le dossier permanent</button>}</span></div> : <>
            <div className="ldm-notice"><Building2 size={16} /><span>La création est autorisée après décision interne. Aucune signature de lettre de mission ni validation LCB-FT n’est exigée à cette étape.</span></div>
            <p className="muted small">État : <strong>{({ not_requested: 'Aucune demande', pending: 'En attente de décision', rejected: 'Ouverture refusée' })[form.openingStatus] || 'Aucune demande'}</strong></p>
            {form.openingStatus === 'pending' ? <>
              <p className="muted small">La demande a été transmise. Une personne habilitée doit prendre une décision pour créer le dossier Novacab.</p>
              {canApprove && <><label className="ldm-f wide"><span>Commentaire de décision (obligatoire en cas de refus)</span><textarea className="form-input" rows="2" value={openingNote} onChange={e => setOpeningNote(e.target.value)} placeholder="Motif ou commentaire" /></label>
                <div className="ldm-actions"><button className="primary-button" disabled={busy} onClick={approveOpening}><ShieldCheck size={15} /> Approuver et créer le dossier Novacab</button>
                  <button className="secondary-button" disabled={busy || openingNote.trim().length < 5} onClick={rejectOpening}>Refuser l’ouverture</button></div></>}
            </> : <>
              <label className="ldm-f wide"><span>Note pour la décision interne (facultatif)</span><textarea className="form-input" rows="2" value={openingNote} onChange={e => setOpeningNote(e.target.value)} placeholder="Contexte ou commentaire à l’attention du valideur" /></label>
              <div className="ldm-actions"><button className="primary-button" disabled={busy} onClick={requestOpening}><ShieldCheck size={15} /> Demander l’ouverture du dossier</button></div>
            </>}
          </>}
        </section>}
      </div>
    </div>;
  }

  const stats = [['Clients en préparation', rows.filter(r => r.openingStatus !== 'created').length], ['Ouvertures à valider', rows.filter(r => r.openingStatus === 'pending').length], ['Dossiers créés', rows.filter(r => r.openingStatus === 'created').length], ['Ouvertures refusées', rows.filter(r => r.openingStatus === 'rejected').length]];
  return <div className="cc-page-shell">
    <div className="page-heading"><div><div className="eyebrow">OUVERTURE DE DOSSIER</div><h1>Création de clients</h1>
      <p>Créez un client, préparez l’ouverture de son dossier Novacab et suivez l’état de ses lettres de mission. Devis et lettres sont établis dans le logiciel du cabinet.</p></div>
      <button className="primary-button" onClick={() => edit()}><Plus size={15} /> Nouveau client</button></div>
    {error && <div className="bridge-error"><AlertCircle size={16} />{error}</div>}
    <div className="ldm-stats-grid">{stats.map(([l, n]) => <div className="panel ldm-card" key={l}><span className="muted small">{l}</span><strong className="ldm-stat-number">{n}</strong></div>)}</div>
    {canApprove && <section className="panel ldm-list ldm-approval-queue"><div className="panel-heading"><div><h3>Demandes d’ouverture à valider</h3><p>Décisions internes en attente — indépendantes de la signature de la lettre de mission et de la validation LCB-FT.</p></div><span className="ldm-chip blue">{pendingApprovals.length} en attente</span></div>
      {pendingApprovals.length ? pendingApprovals.map(r => <button className="ldm-row cc-row" key={`approval-${r.id}`} onClick={() => edit(r)}><span className="ldm-client"><strong>{r.name}</strong><small>{r.activity || r.legalForm || '—'}</small></span><span>{r.contact || r.email || '—'}</span><span><span className="ldm-chip amber">À valider</span></span><span className="muted">{lettersSummary(lettersByProspect[r.id])}</span><span className="muted">Examiner le dossier</span></button>)
        : <div className="empty-state"><CheckCircle2 size={22} /><strong>Aucune demande en attente</strong><span>Les demandes d’ouverture soumises apparaîtront ici.</span></div>}</section>}
    <section className="panel ldm-list cc-client-list"><div className="cc-list-toolbar">
      <div className="cc-list-heading"><strong>Clients en préparation</strong><span>{filtered.length} résultat{filtered.length > 1 ? 's' : ''} sur {rows.length}</span></div>
      <div className="cc-list-search"><Search size={17}/><input aria-label="Rechercher un client" placeholder="Nom, contact ou adresse e-mail…" value={search} onChange={e => setSearch(e.target.value)} />
        {search && <button type="button" className="cc-clear-search" onClick={() => setSearch('')} aria-label="Effacer la recherche" title="Effacer la recherche">×</button>}
      </div>
    </div>
      {filtered.length === 0 ? <div className="empty-state"><UserPlus size={25} /><strong>Aucun client en préparation</strong><span>Créez un client pour préparer l’ouverture de son dossier.</span></div> : <>
        <div className="ldm-row cc-row ldm-head"><span>Client</span><span>Contact</span><span>Ouverture du dossier</span><span>Lettres de mission</span><span>Dernière mise à jour</span></div>
        {filtered.map(r => <div className="ldm-row cc-row ldm-prospect-row" key={r.id} role="button" tabIndex={0} onClick={() => edit(r)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); edit(r); } }}>
          <span className="ldm-client"><strong>{r.name}</strong><small>{r.activity || r.legalForm || '—'}</small></span>
          <span>{r.contact || r.email || '—'}</span>
          <span><span className={`ldm-chip ${OPENING_TONE[r.openingStatus] || ''}`}>{OPENING_LABEL[r.openingStatus] || OPENING_LABEL.not_requested}</span></span>
          <span className="muted">{lettersSummary(lettersByProspect[r.id])}</span>
          <span className="muted prospect-row-actions"><span>{new Date(r.updatedAt).toLocaleDateString('fr-FR')}</span>
            <button type="button" className="prospect-delete-button" title={r.convertedClientId ? 'Suppression impossible : dossier Novacab créé' : r.openingStatus === 'pending' ? 'Suppression impossible : demande en attente' : 'Supprimer ce client en préparation'}
              disabled={!!r.convertedClientId || r.openingStatus === 'pending' || deletingId === r.id} onClick={e => { e.stopPropagation(); deleteProspect(r); }}><Trash2 size={14} />{deletingId === r.id ? 'Suppression…' : 'Supprimer'}</button></span>
        </div>)}</>}</section>
  </div>;
}
