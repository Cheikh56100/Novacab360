import React,{useState} from 'react';
import {ArrowUpRight} from 'lucide-react';
import MissionsPage from './MissionsPage';
import {PageHeading} from './missionsShared';
import './social-legal-hubs.css';
const raw=c=>c.raw_data&&typeof c.raw_data==='object'?c.raw_data:{};
export default function LegalHubPage({clients=[],teamMembers=[],member,session,processWorkspace,onSaveClientDataPatch,onOpenClient}){
 const [tab,setTab]=useState('overview');
 const requestCount=clients.reduce((n,c)=>n+(Array.isArray(raw(c).legalRequests)?raw(c).legalRequests.length:0),0);
 return <><PageHeading eyebrow="PILOTAGE JURIDIQUE" title="Juridique" description="Suivez les demandes juridiques et formalités de vos clients."/><div className="sl-tabs">{[['overview','Vue d’ensemble'],['requests','Demandes juridiques']].map(([id,label])=><button key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}>{label}</button>)}</div>
 {tab==='overview'&&<><div className="sl-stats"><article><strong>{clients.length}</strong><span>Dossiers clients accessibles</span></article><article><strong>{requestCount}</strong><span>Demandes juridiques enregistrées</span></article><article><strong>Formalités</strong><span>Demandes juridiques suivies dans Compta</span></article></div><section className="panel sl-panel"><h3>Suivi des demandes juridiques</h3><p className="sl-help">Toutes les demandes, créations et formalités de la vie de l’entreprise sont centralisées dans un seul espace. Les données historiques déjà enregistrées restent conservées dans les dossiers clients.</p><button className="primary-button" onClick={()=>setTab('requests')}>Ouvrir les demandes juridiques <ArrowUpRight size={15}/></button></section></>}
 {tab==='requests'&&<MissionsPage espace="juridique" clients={clients} teamMembers={teamMembers} member={member} session={session} onOpenClient={onOpenClient}/>}
 </>;
}
