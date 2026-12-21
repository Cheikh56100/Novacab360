export function buildMonthlyBilanPlanningStats(rows, year) {
  return Array.from({ length: 12 }, (_, index) => {
    const month = String(index + 1).padStart(2, '0');
    const key = `${year}-${month}`;
    const cohort = rows.filter(row => row.planned?.startsWith(key));
    const completed = cohort.filter(row => row.done).length;
    const actual = rows.filter(row => row.actual?.startsWith(key)).length;
    return {
      month: index + 1,
      label: new Date(2000, index, 1).toLocaleDateString('fr-FR', { month: 'short' }).replace('.', ''),
      planned: cohort.length,
      completed,
      actual,
      rate: cohort.length ? Math.round((completed / cohort.length) * 100) : 0,
    };
  });
}

export function filterBilanPlanningRowsByMonth(rows, year, month = 'all') {
  const yearPrefix = `${year}-`;
  if (month === 'all') return rows.filter(row => !row.planned || row.planned.startsWith(yearPrefix));
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;
  return rows.filter(row => row.planned?.startsWith(monthPrefix));
}
