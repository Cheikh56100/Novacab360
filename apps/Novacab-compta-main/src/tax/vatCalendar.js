export const VAT_MONTHS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
export const VAT_QUARTER_END_MONTHS = [2,5,8,11];

export function vatIsoDate(year, monthIndex, day) {
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const safeDay = Math.min(Math.max(1, Number(day) || 1), lastDay);
  return `${year}-${String(monthIndex+1).padStart(2,'0')}-${String(safeDay).padStart(2,'0')}`;
}

// L'exercice affiché correspond à la période de TVA, jamais à la date de dépôt.
export function vatDeclarationExercise(row) {
  const type = String(row?.type || '').toLowerCase();
  const periodLabel = String(row?.period_label || '').toLocaleLowerCase('fr');
  const periodYear = String(row?.date_debut || row?.date_fin || '').slice(0,4);
  const labelYear = periodLabel.match(/\b(19|20)\d{2}\b/)?.[0];
  let candidate = periodYear || labelYear;

  if (!candidate && row?.date_echeance) {
    const dueYear = Number(String(row.date_echeance).slice(0,4));
    const dueMonth = Number(String(row.date_echeance).slice(5,7));
    // CA12 est déposée en mai N+1 ; une CA3 de décembre est due en janvier N+1.
    candidate = String(type === 'ca12' || dueMonth === 1 ? dueYear - 1 : dueYear);
  }

  const year = Number(candidate);
  return Number.isInteger(year) && year >= 1900 && year <= 2200 ? year : null;
}

export function vatDeclarationMonth(row) {
  if (String(row?.type || '').toLowerCase() === 'ca12') return 4;
  const sourceDate = row?.date_debut || row?.date_fin;
  if (sourceDate) {
    const month = Number(String(sourceDate).slice(5,7));
    if (month >= 1 && month <= 12) return month - 1;
  }
  const label = String(row?.period_label || '').toLocaleLowerCase('fr');
  const byLabel = VAT_MONTHS.findIndex(month => label.includes(month.toLocaleLowerCase('fr')));
  if (byLabel >= 0) return byLabel;
  if (row?.date_echeance) {
    const dueMonth = Number(String(row.date_echeance).slice(5,7));
    if (dueMonth >= 1 && dueMonth <= 12) return (dueMonth + 10) % 12;
  }
  return -1;
}

// Les anciennes clés tvaMois["Janvier"] ne contiennent pas d'année :
// les réutiliser ferait apparaître le même statut sur toutes les années.
// Seules les formes explicitement indexées par année sont acceptées.
export function vatYearScopedLegacyStatus(tvaMois, year, monthName, monthIndex) {
  if (!tvaMois || typeof tvaMois !== 'object') return '';
  const yearKey = String(year);
  const yearBucket = tvaMois[yearKey] ?? tvaMois[year];
  if (yearBucket && typeof yearBucket === 'object') {
    return String(yearBucket[monthName] ?? yearBucket[monthIndex] ?? yearBucket[String(monthIndex)] ?? '').toUpperCase();
  }
  const monthBucket = tvaMois[monthName];
  if (monthBucket && typeof monthBucket === 'object') {
    return String(monthBucket[yearKey] ?? '').toUpperCase();
  }
  const compactKey = `${yearKey}-${String(monthIndex+1).padStart(2,'0')}`;
  return String(tvaMois[compactKey] ?? '').toUpperCase();
}

export function vatDueDate(client, regime, monthIndex, year) {
  const raw = client?.raw_data || client?.data || client || {};
  if (regime === 'CA12') return vatIsoDate(year + 1, 4, Number(raw.tvaExig) || 3);
  const dueMonth = monthIndex + 1;
  return vatIsoDate(year + Math.floor(dueMonth / 12), dueMonth % 12, Number(raw.tvaExig) || 20);
}

export function vatLocalDateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}

// Annuler une validation remet uniquement la déclaration concernée à l'état
// initial. La ligne est conservée afin que le journal d'audit garde la trace.
export function vatCancellationPatch(updatedAt) {
  return {
    workflow_status: null,
    workflow_commentaire: null,
    statut: 'a_preparer',
    date_transmission: null,
    updated_at: updatedAt,
  };
}
