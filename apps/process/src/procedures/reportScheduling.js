export const REPORT_FREQUENCIES = Object.freeze({ monthly: 'Mensuel', quarterly: 'Trimestriel', yearly: 'Annuel' });
const iso = date => date.toISOString().slice(0, 10);
export function nextReportDate(value, frequency) {
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) throw new Error('Date de référence invalide');
  if (frequency === 'monthly') date.setUTCMonth(date.getUTCMonth() + 1, 1);
  else if (frequency === 'quarterly') {
    const nextQuarterMonth = Math.floor(date.getUTCMonth() / 3) * 3 + 3;
    date.setUTCMonth(nextQuarterMonth, 1);
  } else if (frequency === 'yearly') date.setUTCFullYear(date.getUTCFullYear() + 1, 0, 1);
  else throw new Error('Fréquence non prise en charge');
  return iso(date);
}
export function dueSchedules(schedules, today) {
  return (schedules || []).filter(item => item.is_active && item.next_run_date <= today);
}
export function reportPeriod(referenceDate, frequency) {
  const end = new Date(`${referenceDate}T00:00:00Z`);
  if (Number.isNaN(end.getTime())) throw new Error('Date de référence invalide');
  const start = new Date(end);
  if (frequency === 'monthly') start.setUTCMonth(start.getUTCMonth() - 1);
  else if (frequency === 'quarterly') start.setUTCMonth(start.getUTCMonth() - 3);
  else if (frequency === 'yearly') start.setUTCFullYear(start.getUTCFullYear() - 1);
  else throw new Error('Fréquence non prise en charge');
  start.setUTCDate(1);
  end.setUTCDate(0);
  return { from: iso(start), to: iso(end) };
}
