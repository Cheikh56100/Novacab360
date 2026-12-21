export const DAILY_TARGET_MINUTES = 7 * 60;
export const WEEKLY_TARGET_MINUTES = 35 * 60;
export const ABSENCE_TYPES = [
  { value:'conges_payes', label:'Congés payés' },
  { value:'rtt', label:'RTT' },
  { value:'maladie', label:'Maladie' },
  { value:'absence_exceptionnelle', label:'Absence exceptionnelle' },
  { value:'jour_ferie', label:'Jour férié' },
  { value:'recuperation', label:'Récupération' },
  { value:'autre', label:'Autre absence' },
];
export function mondayOf(dateLike) {
  const d = new Date(`${dateLike}T12:00:00`);
  const day = (d.getDay()+6)%7;
  d.setDate(d.getDate()-day);
  return toISODate(d);
}
export function toISODate(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
export function addDays(iso,days) {
  const d=new Date(`${iso}T12:00:00`); d.setDate(d.getDate()+days); return toISODate(d);
}
export function weekDates(weekStart) { return Array.from({length:7},(_,i)=>addDays(weekStart,i)); }
export function minutesFromEntries(entries,date) {
  return entries.filter(x=>x.entry_date===date).reduce((sum,x)=>sum+Number(x.duration_minutes||0),0);
}
export function absenceMinutes(absences,date) {
  return Math.min(DAILY_TARGET_MINUTES,absences.filter(x=>x.absence_date===date).reduce((sum,x)=>sum+Number(x.duration_minutes||0),0));
}
export function evaluateWeek(weekStart,entries,absences) {
  const days=weekDates(weekStart).map((date,index)=>{
    const absence=index<5?absenceMinutes(absences,date):0;
    const expected=index<5?Math.max(0,DAILY_TARGET_MINUTES-absence):0;
    const worked=minutesFromEntries(entries,date);
    return {date,worked,absence,expected,remaining:Math.max(0,expected-worked),complete:worked>=expected,weekend:index>=5};
  });
  const expected=days.reduce((s,d)=>s+d.expected,0);
  const worked=days.reduce((s,d)=>s+d.worked,0);
  const remaining=Math.max(0,expected-worked);
  return {days,expected,worked,remaining,complete:remaining===0,aboveTarget:Math.max(0,worked-expected),weeklyBase:WEEKLY_TARGET_MINUTES};
}
export function formatMinutes(value) {
  const minutes=Math.max(0,Math.round(Number(value)||0));
  return `${Math.floor(minutes/60)} h ${String(minutes%60).padStart(2,'0')}`;
}
export function validateEntryDraft(draft) {
  const duration=Number(draft.duration_minutes);
  if(!draft.entry_date) throw new Error('Choisissez une date.');
  if(!Number.isInteger(duration)||duration<1||duration>1440) throw new Error('La durée doit être comprise entre 1 minute et 24 heures.');
  if(!String(draft.description||'').trim()) throw new Error('Ajoutez un libellé à cette activité.');
  if(draft.activity_scope==='internal'){
    if(!['administration','reunion','formation','prospection','organisation','communication','developpement','autre'].includes(draft.internal_category)) throw new Error('Choisissez une catégorie interne.');
    return {...draft,client_id:null,mission_task_id:null,is_billable:false,duration_minutes:duration,description:String(draft.description).trim()};
  }
  if(draft.activity_scope==='client'&&!draft.client_id) throw new Error('Sélectionnez un client NOVACAB.');
  return {...draft,duration_minutes:duration,description:String(draft.description).trim()};
}
export function validateAbsenceDraft(draft) {
  const duration=Number(draft.duration_minutes);
  if(!draft.absence_date) throw new Error('Choisissez une date.');
  if(!ABSENCE_TYPES.some(x=>x.value===draft.absence_type)) throw new Error('Choisissez un type d’absence.');
  if(!Number.isInteger(duration)||duration<1||duration>DAILY_TARGET_MINUTES) throw new Error('La durée d’absence doit être comprise entre 1 minute et 7 heures.');
  return {...draft,duration_minutes:duration};
}
