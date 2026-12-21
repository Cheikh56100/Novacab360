const amount = value => Number.isFinite(Number(value)) ? Number(value) : 0;

export function summarizeValidatedTime(entries = [], validations = [], year) {
  const valid = entries.filter(row => row.status === 'validated' && String(row.work_date || '').slice(0,4) === String(year));
  const client = valid.filter(row => row.activity_scope === 'client');
  const internal = valid.filter(row => row.activity_scope === 'internal');
  const total = valid.reduce((sum,row)=>sum+amount(row.duration_minutes),0);
  const billable = client.filter(row=>row.billable).reduce((sum,row)=>sum+amount(row.duration_minutes),0);
  const nonBillableClient = client.filter(row=>!row.billable).reduce((sum,row)=>sum+amount(row.duration_minutes),0);
  const internalMinutes = internal.reduce((sum,row)=>sum+amount(row.duration_minutes),0);
  const expected = validations.filter(row=>String(row.week_start||'').slice(0,4)===String(year))
    .reduce((sum,row)=>sum+amount(row.expected_minutes),0);
  const categories = new Map();
  internal.forEach(row=>categories.set(row.internal_category || 'autre',(categories.get(row.internal_category || 'autre')||0)+amount(row.duration_minutes)));
  return {
    totalMinutes:total, billableMinutes:billable, nonBillableClientMinutes:nonBillableClient,
    internalMinutes, expectedMinutes:expected,
    utilizationRate:total>0?billable/total:null,
    internalByCategory:[...categories].map(([category,minutes])=>({category,minutes})).sort((a,b)=>b.minutes-a.minutes),
    validatedWeeks:validations.filter(row=>String(row.week_start||'').slice(0,4)===String(year)).length,
  };
}

export function groupValidatedTimeByMission(entries = []) {
  const groups = new Map();
  entries.filter(row=>row.status==='validated'&&row.activity_scope==='client').forEach(row=>{
    const key=row.mission_task_id?String(row.mission_task_id):`unassigned:${row.client_id}`;
    if(!groups.has(key))groups.set(key,{key,clientId:row.client_id,missionTaskId:row.mission_task_id||null,missionName:row.mission_label||'Mission non précisée',minutes:0,billableMinutes:0,nonBillableMinutes:0});
    const group=groups.get(key);group.minutes+=amount(row.duration_minutes);
    if(row.billable)group.billableMinutes+=amount(row.duration_minutes);else group.nonBillableMinutes+=amount(row.duration_minutes);
  });
  return [...groups.values()].sort((a,b)=>b.minutes-a.minutes);
}


export function getTimeBudgetStatus(budgetMinutes, consumedMinutes, thresholdPercent = 80) {
  const budget = amount(budgetMinutes);
  const consumed = amount(consumedMinutes);
  if (budget <= 0) return { percent: null, remainingMinutes: null, status: 'missing', label: 'Budget non défini' };
  const percent = consumed / budget * 100;
  if (percent >= 100) return { percent, remainingMinutes: budget - consumed, status: 'warning', label: 'Dépassement' };
  if (percent >= amount(thresholdPercent)) return { percent, remainingMinutes: budget - consumed, status: 'warning', label: `Seuil ${amount(thresholdPercent)} % atteint` };
  return { percent, remainingMinutes: budget - consumed, status: 'good', label: 'Dans le budget' };
}
