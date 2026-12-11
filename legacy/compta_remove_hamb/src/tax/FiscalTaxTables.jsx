import React, { useEffect, useMemo, useState } from 'react';
import { Check, CircleAlert, RefreshCw } from 'lucide-react';
import { calculateInstallment, defaultFiscalYear, getFiscalModuleState, readFiscalTracking } from './fiscalTracking';

const money = value => value === '' || value === null || value === undefined ? '—' : `${Number(value || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const activeClients = clients => (clients || []).filter(client => !client.isArchived).sort((a, b) => String(a.nom || '').localeCompare(String(b.nom || ''), 'fr'));
const compactDate = value => value ? new Date(`${value}T00:00:00`).toLocaleDateString('fr-FR') : '—';

function ClientCell({ client }) {
  return <div className="fiscal-client-cell"><strong>{client.nom}</strong><small>SIREN : {client.siren || client.raw_data?.siren || 'Non renseigné'}</small></div>;
}

function MoneyInput({ label, value, onChange, onBlur }) {
  return <label className="fiscal-inline-field"><span>{label}</span><input aria-label={label} type="number" min="0" step="0.01" value={value ?? ''} onChange={e => onChange(e.target.value)} onBlur={onBlur} placeholder="0,00"/></label>;
}
function DateInput({ label, value, onChange, onBlur }) {
  return <label className="fiscal-inline-field"><span>{label}</span><input aria-label={label} type="date" value={value || ''} onChange={e => onChange(e.target.value)} onBlur={onBlur}/></label>;
}
function CheckField({ label, checked, onChange }) {
  return <label className="fiscal-check"><input type="checkbox" checked={!!checked} onChange={e => onChange(e.target.checked)}/><span>{label}</span></label>;
}
function InstallmentCell({ label, value, onPatch, onCommit, disabled = false }) {
  const patch = changes => onPatch({ ...value, ...changes });
  const save = () => onCommit(value);
  return <div className={`fiscal-installment-cell ${disabled ? 'is-disabled' : ''}`}>
    <strong>{label}</strong>
    <input aria-label={`${label} montant`} type="number" min="0" step="0.01" value={value.amount ?? ''} disabled={disabled} placeholder="Montant" onChange={e => patch({ amount: e.target.value, amountManual: true })} onBlur={save}/>
    <div className="fiscal-check-pair">
      <CheckField label="Déclaré" checked={value.declared} onChange={checked => { const next = { ...value, declared: checked, declarationDate: checked ? (value.declarationDate || new Date().toISOString().slice(0, 10)) : '' }; onPatch(next); onCommit(next); }}/>
      <CheckField label="Payé" checked={value.paid} onChange={checked => { const next = { ...value, paid: checked, paymentDate: checked ? (value.paymentDate || new Date().toISOString().slice(0, 10)) : '' }; onPatch(next); onCommit(next); }}/>
    </div>
    {value.declared && <input aria-label={`${label} date de déclaration`} type="date" value={value.declarationDate || ''} onChange={e => patch({ declarationDate: e.target.value })} onBlur={save}/>}
    {value.paid && <input aria-label={`${label} date de paiement`} type="date" value={value.paymentDate || ''} onChange={e => patch({ paymentDate: e.target.value })} onBlur={save}/>}
  </div>;
}

export default function FiscalTaxTables({ module, clients, year, onSave, onNotice }) {
  const [drafts, setDrafts] = useState({});
  const [saving, setSaving] = useState({});
  const [error, setError] = useState('');
  const [showAll, setShowAll] = useState(module !== 'IR');
  useEffect(() => { setDrafts({}); setShowAll(module !== 'IR'); }, [module, year]);
  const draftKey = client => `${module}:${year}:${client.id}`;
  const rows = useMemo(() => activeClients(clients).map(client => ({ client, state: getFiscalModuleState(client, module, year) })), [clients, module, year]);
  const visible = rows.filter(row => showAll || row.state.applicable);
  const stateFor = client => drafts[draftKey(client)] || getFiscalModuleState(client, module, year);
  const patchLocal = (client, next) => setDrafts(current => ({ ...current, [draftKey(client)]: next }));
  const commit = async (client, next) => {
    const key = draftKey(client);
    setSaving(current => ({ ...current, [key]: true })); setError('');
    try {
      const latest = { ...next };
      const result = await onSave(client, module, year, latest, !!latest.applicable);
      patchLocal(client, latest);
      if (result?.notice) onNotice?.(result.notice);
    } catch (e) { setError(e.message || 'Enregistrement impossible.'); }
    finally { setSaving(current => ({ ...current, [key]: false })); }
  };
  const edit = (client, changes, saveNow = false) => {
    const next = { ...stateFor(client), ...changes };
    patchLocal(client, next);
    if (saveNow) commit(client, next);
  };
  const updateNested = (client, key, index, changes, saveNow = false) => {
    const current = stateFor(client);
    const items = [...(current[key] || [])];
    items[index] = { ...items[index], ...changes };
    edit(client, { [key]: items }, saveNow);
  };
  const toggleApplicable = (client, checked) => {
    const next = { ...stateFor(client), applicable: checked };
    patchLocal(client, next); commit(client, next);
  };

  const renderAmountPayment = (client, state, amountKey = 'amount') => <div className="fiscal-annual-cell">
    <MoneyInput label="Montant (€)" value={state[amountKey]} onChange={value => edit(client, { [amountKey]: value })} onBlur={() => commit(client, stateFor(client))}/>
    <CheckField label="Payé" checked={state.paid} onChange={checked => edit(client, { paid: checked, paymentDate: checked ? (state.paymentDate || new Date().toISOString().slice(0,10)) : '' }, true)}/>
    {state.paid && <DateInput label="Date paiement" value={state.paymentDate} onChange={value => edit(client, { paymentDate: value })} onBlur={() => commit(client, stateFor(client))}/>}
  </div>;

  const renderIS = (client, state) => {
    const baseAmount = Number(state.annualAmount || 0);
    const previousAmount = Number(getFiscalModuleState(client, 'IS', year - 1).annualAmount || 0);
    const referenceAmount = Number(state.referenceAmount || previousAmount || baseAmount);
    const installments = state.installments || defaultFiscalYear('IS', year, client).installments;
    const enable = state.installmentsEnabled === null || state.installmentsEnabled === undefined ? referenceAmount > 3000 : state.installmentsEnabled;
    const changeAnnual = value => {
      const reference = Number(state.referenceAmount || previousAmount || value);
      const updated = installments.map(item => item.amountManual ? item : { ...item, amount: calculateInstallment(reference, 4) });
      edit(client, { annualAmount: value, installments: updated, installmentsEnabled: state.installmentsEnabled == null ? reference > 3000 : state.installmentsEnabled });
    };
    const changeReference = value => {
      const updated = installments.map(item => item.amountManual ? item : { ...item, amount: calculateInstallment(value, 4) });
      edit(client, { referenceAmount: value, installments: updated, installmentsEnabled: state.installmentsEnabled == null ? Number(value) > 3000 : state.installmentsEnabled });
    };
    return <>
      <div className="fiscal-module-row fiscal-is-row">
        <div className="fiscal-client-col"><ClientCell client={client}/><CheckField label="Suivi IS actif" checked={state.applicable} onChange={checked => toggleApplicable(client, checked)}/></div>
        <div className="fiscal-annual-col"><MoneyInput label="IS de l'exercice (€)" value={state.annualAmount} onChange={changeAnnual} onBlur={() => commit(client, stateFor(client))}/><MoneyInput label="IS de référence N-1 (€)" value={state.referenceAmount || (previousAmount ? String(previousAmount) : '')} onChange={changeReference} onBlur={() => commit(client, stateFor(client))}/><CheckField label="Déclaré" checked={state.declared} onChange={checked => edit(client, { declared: checked, declarationDate: checked ? (state.declarationDate || new Date().toISOString().slice(0,10)) : '' }, true)}/>{state.declared&&<DateInput label="Date déclaration" value={state.declarationDate} onChange={value=>edit(client,{declarationDate:value})} onBlur={()=>commit(client,stateFor(client))}/>}<CheckField label="Payé" checked={state.paid} onChange={checked=>edit(client,{paid:checked,paymentDate:checked?(state.paymentDate||new Date().toISOString().slice(0,10)):''},true)}/>{state.paid&&<DateInput label="Date paiement" value={state.paymentDate} onChange={value=>edit(client,{paymentDate:value})} onBlur={()=>commit(client,stateFor(client))}/>}</div>
        <div className="fiscal-installment-toggle"><CheckField label="Acomptes activés" checked={enable} onChange={checked=>edit(client,{installmentsEnabled:checked},true)}/><small>Montants proposés : ¼ de l'IS de référence N-1, modifiables</small></div>
        {installments.map((item,index)=><div className="fiscal-installment-col" key={index}>{enable&&<InstallmentCell label={`A${index+1}`} value={item} onPatch={next=>updateNested(client,'installments',index,next)} onCommit={next=>{const arr=[...stateFor(client).installments];arr[index]=next;commit(client,{...stateFor(client),installments:arr});}}/>}</div>)}
      </div>
    </>;
  };

  const renderIR = (client, state) => <div className="fiscal-module-row fiscal-ir-row">
    <div className="fiscal-client-col"><ClientCell client={client}/><CheckField label="Soumis à l'IR" checked={state.applicable} onChange={checked=>toggleApplicable(client,checked)}/></div>
    <div>{renderAmountPayment(client,state,'amount')}</div>
    <div className="fiscal-dividends-cell"><CheckField label="Dividendes perçus" checked={state.dividendsTaken} onChange={checked=>edit(client,{dividendsTaken:checked,dividendsAmount:checked?state.dividendsAmount:''},true)}/>{state.dividendsTaken&&<MoneyInput label="Montant des dividendes (€)" value={state.dividendsAmount} onChange={value=>edit(client,{dividendsAmount:value})} onBlur={()=>commit(client,stateFor(client))}/>}</div>
    <div className="fiscal-declaration-mode"><label><span>Déclaration</span><select value={state.declarationStatus||'cabinet_to_declare'} onChange={e=>{const value=e.target.value;edit(client,{declarationStatus:value,declarationDate:value==='completed'?(state.declarationDate||new Date().toISOString().slice(0,10)):'',informedDate:value==='manager_informed'?(state.informedDate||new Date().toISOString().slice(0,10)):''},true);}}><option value="cabinet_to_declare">À déclarer par le cabinet</option><option value="manager_informed">Gérant informé</option><option value="completed">Déclaration effectuée</option></select></label>{state.declarationStatus==='manager_informed'&&<DateInput label="Date d'information" value={state.informedDate} onChange={value=>edit(client,{informedDate:value})} onBlur={()=>commit(client,stateFor(client))}/>}{state.declarationStatus==='completed'&&<DateInput label="Date déclaration" value={state.declarationDate} onChange={value=>edit(client,{declarationDate:value})} onBlur={()=>commit(client,stateFor(client))}/>}</div>
  </div>;

  const renderCFE = (client, state) => <div className="fiscal-module-row fiscal-cfe-row">
    <div className="fiscal-client-col"><ClientCell client={client}/><CheckField label="CFE applicable" checked={state.applicable} onChange={checked=>toggleApplicable(client,checked)}/></div>
    <div className="fiscal-monthly-cell"><CheckField label="Mensualisé" checked={state.monthly} onChange={checked=>edit(client,{monthly:checked},true)}/>{!state.monthly&&<button type="button" className="fiscal-text-action" onClick={()=>edit(client,{monthly:true},true)}>Activer la mensualisation</button>}</div>
    <div>{renderAmountPayment(client,state,'amount')}</div>
    <div className="fiscal-declaration-mode"><strong>Avis d'imposition</strong><CheckField label="Avis reçu" checked={state.avisReceived} onChange={checked=>edit(client,{avisReceived:checked,avisDate:checked?(state.avisDate||new Date().toISOString().slice(0,10)):''},true)}/>{state.avisReceived&&<DateInput label="Date de réception" value={state.avisDate} onChange={value=>edit(client,{avisDate:value})} onBlur={()=>commit(client,stateFor(client))}/>}</div>
    <div className="fiscal-june-cell"><CheckField label="Acompte de juin" checked={state.juneDepositEnabled} onChange={checked=>edit(client,{juneDepositEnabled:checked},true)}/>{state.juneDepositEnabled&&<InstallmentCell label="Juin" value={state.juneDeposit||{amount:'',declared:false,paid:false}} onPatch={next=>edit(client,{juneDeposit:next})} onCommit={next=>commit(client,{...stateFor(client),juneDeposit:next})}/>}</div>
  </div>;

  const renderCVAE = (client, state) => {
    const previousAmount = Number(getFiscalModuleState(client, 'CVAE', year - 1).amount || 0);
    const installmentsEnabled = state.installmentsEnabled === null || state.installmentsEnabled === undefined ? previousAmount > 1500 : state.installmentsEnabled;
    const installments = (state.installments || [emptyInstallment(), emptyInstallment()]).map(item => item.amountManual ? item : { ...item, amount: item.amount || calculateInstallment(previousAmount, 2) });
    const setInstallmentsEnabled = checked => {
      const nextInstallments = installments.map(item => item.amountManual ? item : { ...item, amount: calculateInstallment(previousAmount, 2) });
      edit(client, { installmentsEnabled: checked, installments: nextInstallments }, true);
    };
    return <div className="fiscal-module-row fiscal-cvae-row">
    <div className="fiscal-client-col"><ClientCell client={client}/><CheckField label="CVAE applicable" checked={state.applicable} onChange={checked=>toggleApplicable(client,checked)}/></div>
    <div className="fiscal-two-inputs"><MoneyInput label="CA HT (€)" value={state.turnover} onChange={value=>edit(client,{turnover:value, declaration1330Required:Number(value)>152500})} onBlur={()=>commit(client,stateFor(client))}/><MoneyInput label="Valeur ajoutée (€)" value={state.valueAdded} onChange={value=>edit(client,{valueAdded:value})} onBlur={()=>commit(client,stateFor(client))}/></div>
    <div><MoneyInput label="CVAE estimée (€)" value={state.amount} onChange={value=>edit(client,{amount:value})} onBlur={()=>commit(client,stateFor(client))}/><CheckField label="Acomptes activés" checked={installmentsEnabled} onChange={setInstallmentsEnabled}/><small className="fiscal-muted">Base N-1 : {money(previousAmount)}</small></div>
    <div className="fiscal-declaration-mode"><strong>Déclaration 1330</strong><CheckField label="Déclaration requise" checked={state.declaration1330Required} onChange={checked=>edit(client,{declaration1330Required:checked},true)}/><CheckField label="Déclarée" checked={state.declaration1330Status==='declared'} onChange={checked=>edit(client,{declaration1330Status:checked?'declared':'a_faire',declaration1330Date:checked?(state.declaration1330Date||new Date().toISOString().slice(0,10)):''},true)}/>{state.declaration1330Status==='declared'&&<DateInput label="Date déclaration" value={state.declaration1330Date} onChange={value=>edit(client,{declaration1330Date:value})} onBlur={()=>commit(client,stateFor(client))}/>}</div>
    {installments.map((item,index)=><div key={index}>{installmentsEnabled&&<InstallmentCell label={`Acompte ${index===0?'juin':'septembre'}`} value={item} onPatch={next=>updateNested(client,'installments',index,next)} onCommit={next=>{const arr=[...stateFor(client).installments];arr[index]=next;commit(client,{...stateFor(client),installments:arr});}}/>}</div>)}
    <div className="fiscal-declaration-mode"><strong>Liquidation 1329-DEF</strong><CheckField label="Déclarée" checked={state.liquidationDeclared} onChange={checked=>edit(client,{liquidationDeclared:checked,liquidationDate:checked?(state.liquidationDate||new Date().toISOString().slice(0,10)):''},true)}/>{state.liquidationDeclared&&<DateInput label="Date" value={state.liquidationDate} onChange={value=>edit(client,{liquidationDate:value})} onBlur={()=>commit(client,stateFor(client))}/>}</div>
    <div className="fiscal-balance-cell"><MoneyInput label="Solde à payer (€)" value={state.balance} onChange={value=>edit(client,{balance:value})} onBlur={()=>commit(client,stateFor(client))}/><CheckField label="Solde payé" checked={state.balancePaid} onChange={checked=>edit(client,{balancePaid:checked,balancePaymentDate:checked?(state.balancePaymentDate||new Date().toISOString().slice(0,10)):''},true)}/>{state.balancePaid&&<DateInput label="Date paiement" value={state.balancePaymentDate} onChange={value=>edit(client,{balancePaymentDate:value})} onBlur={()=>commit(client,stateFor(client))}/>}</div>
  </div>;
  };

  const moduleTitles = { IS: 'Impôt sur les sociétés', IR: 'Impôt sur le revenu', CFE: 'Cotisation foncière des entreprises', CVAE: 'Cotisation sur la valeur ajoutée des entreprises' };
  const columnHeads = { IS: ['Dossier','IS de l’exercice','Activation','Acompte 1','Acompte 2','Acompte 3','Acompte 4'], IR: ['Dossier','Montant et paiement','Dividendes','Déclaration'], CFE: ['Dossier','Mensualisation','Montant et paiement','Avis d’imposition','Acompte optionnel'], CVAE: ['Dossier','CA / valeur ajoutée','CVAE','Déclaration 1330','Acompte juin','Acompte septembre','Liquidation','Solde'] };
  return <section className="panel fiscal-table-panel">
    <div className="fiscal-table-heading"><div><span className="eyebrow">SUIVI FISCAL · {module}</span><h3>{moduleTitles[module]}</h3><p>Suivi par dossier et par exercice, avec modification directe dans le tableau.</p></div><div className="fiscal-table-summary"><strong>{visible.length}</strong><span>dossiers affichés</span></div></div>
    <div className="fiscal-table-toolbar"><label className="fiscal-show-all"><input type="checkbox" checked={showAll} onChange={e=>setShowAll(e.target.checked)}/><span>Afficher aussi les dossiers non concernés</span></label><span className="fiscal-save-hint"><Check size={13}/> Enregistrement dans la fiche client</span></div>
    {error&&<div className="inline-error"><CircleAlert size={14}/>{error}</div>}
    <div className={`fiscal-table-scroll fiscal-table-${module.toLowerCase()}`}>
      <div className={`fiscal-table-header fiscal-${module.toLowerCase()}-row`}>{columnHeads[module].map((head,index)=><strong key={`${head}-${index}`}>{head}</strong>)}</div>
      {visible.length===0?<div className="attention-empty">Aucun dossier concerné pour cet exercice. Activez le suivi depuis la fiche client ou affichez les dossiers non concernés.</div>:visible.map(({client})=>{
        const state=stateFor(client); const isSaving=!!saving[draftKey(client)];
        return <div className={`fiscal-record-shell ${!state.applicable?'not-applicable':''}`} key={client.id}>
          {module==='IS'&&renderIS(client,state)}
          {module==='IR'&&renderIR(client,state)}
          {module==='CFE'&&renderCFE(client,state)}
          {module==='CVAE'&&renderCVAE(client,state)}
          {isSaving&&<span className="fiscal-row-saving">Enregistrement…</span>}
        </div>;
      })}
    </div>
  </section>;
}
