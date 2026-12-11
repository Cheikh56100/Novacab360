// Reprise initiale du tableau EBICS transmis par le cabinet le 12/11/2026.
// Les dates d'activation sont volontairement nulles : elles ne figuraient pas dans le tableau.
export const INITIAL_EBICS_BANKS = [
  ['AC INVEST','925320210','Shine','validée'],
  ['AE BAT','931778112','Credit agricole','validée'],['AE BAT','931778112','Qonto','validée'],
  ['AMS PLOMBERIE','917541906','Banque populaire','validée'],
  ['ATELIER GOURMAND','845319680','LCL','validée'],
  ['ATI INVEST','927855247','Shine','validée'],
  ['BACKSTAGE BEAUTY GROUP','853273522','LCL','validée'],
  ['BANGLA.COM','804359362','BRED','validée'],
  ['BELARBI ABDELKAOUI','431443852','LCL','validée'],
  ['BHUVI BEAUTE','851770354','BRED','validée'],
  ['BOUCHERIE SERAS','930591714','CIC','validée'],['BOUCHERIE SERAS','930591714','Banque ?','supprimée'],
  ['CHARLOTTE FRANCISCO','819855727','Banque populaire','validée'],
  ['CHATSN TRANSPORT','789814399','SOCIETE GENERALE','validée'],
  ['DAKAROIS KITCHEN','981110026','LCL','validée'],
  ['DAVIDSEN','849091400','SOCIETE GENERALE','validée'],
  ['DIAMOND SUSHI','890451271','LCL','validée'],
  ['ECO NOISY TRANSPORT','850096587','QONTO','validée'],
  ['ERATOMBE','849495742','QONTO','validée'],
  ['EVE SECURITY','504487216','LCL','validée'],
  ['FAIM DE SEMAINE','898044110','CIC','validée'],
  ['GTM','933355679','QONTO','validée'],
  ['I PRO BATIMENT','931787204','CREDIT MUTUEL','validée'],
  ['KAILEY RENOVATION','842455537','SOCIETE GENERALE','validée'],
  ['KD','884824566','CREDIT AGRICOLE','validée'],['KD','884824566','QONTO','validée'],
  ['LE CENTRE MEDICAL DE VERDUN','897427761','LCL','validée'],
  ['LE PETIT MARCHE','837752062','CIC','validée'],
  ['LEMNISCATE SOFTWARE','830376653','LCL','validée'],
  ['MED FOOD','951966795','CREDIT MUTUEL','validée'],
  ['MFC DISTRIBUTION','989941216','qonto','validée'],
  ['MIX TRAVAUX IDF','840772172','QONTO','validée'],['MIX TRAVAUX IDF','840772172','CIC','validée'],
  ['NETEN','511556193','SOCIETE GENERAL','validée'],['NETEN','511556193',"CAISSE D'EPARGNE",'validée'],
  ['NEW STAR HOLDING INTERNATIONAL','907566871','CREDIT AGRICOLE','validée'],
  ['NICK SERVICES','512395823','LCL','validée'],
  ['NIRALI','819586017','LCL','validée'],
  ['PARIS CASH AND CARRY','803981943','SOCIETE GENERALE','validée'],
  ['PERI ALIMENTATION','797918489','CIC','validée'],
  ['POWERFIT','830830170','CIC','validée'],
  ['SAINT AMBROISE SAS','920863982','CIC','validée'],
  ['SAISANTHU SOCIETE DE NETTOYAGE','940616766','QONTO','validée'],
  ['SCI KAMY TEAM','883778268',"CAISSE D'epargne",'validée'],
  ['SHAH JALAL 76','920826591','CREDIT MUTUEL','validée'],
  ['SHIV-SAI','534331368','SOCIETE GENERALE','validée'],
  ['SPEKCOM','788795631','SOCIETE GENERALE','validée'],
  ['STARTED FROM THE BOTTOM FACILITY SERVICES','832559884','BANQUE POPULAIRE','validée'],
  ['SUSHI KID','793336025',"CAISE D'EPARGNE",'validée'],
  ['SYSTEME AUTOMATIQUE ET SECURITE','838588929','CREDIT AGRICOLE','validée'],
  ['TIROUCHE Sofiane','812371276','LCL','validée'],
  ['WANDEE','833083546','BANQUE POPULAIRE','validée'],
  ['ZIANIDES','844162396',"CAISSE D'EPARGNE",'validée'],
].map(([client_name,siren,bank_name,bank_status])=>({client_name,siren,bank_name,bank_status,active:bank_status!=='supprimée'}));

export const EBICS_STEPS = [
  {title:'Récupérer le RIB auprès du client',description:'Obtenir le relevé d’identité bancaire nécessaire à la préparation du dossier EBICS.'},
  {title:'Préparer le mandat EBICS',description:'Préparer le mandat à partir des informations bancaires et du dossier client.'},
  {title:'Obtenir la signature du client et de l’expert-comptable',description:'Faire signer le mandat par les deux parties.'},
  {title:'Envoyer le mandat signé à la banque',description:'Transmettre le mandat signé à la banque et conserver la preuve d’envoi.'},
  {title:'Confirmer l’activation de l’EBICS',description:'Suivre le retour de la banque et confirmer la mise en service.'},
];

export function normalizeSiren(value){return String(value||'').replace(/\D/g,'');}
export function matchInitialEbicsClients(clients){
  const bySiren=new Map((clients||[]).filter(c=>normalizeSiren(c.siren)).map(c=>[normalizeSiren(c.siren),c]));
  return INITIAL_EBICS_BANKS.map(bank=>({...bank,client:bySiren.get(normalizeSiren(bank.siren))||null}));
}
