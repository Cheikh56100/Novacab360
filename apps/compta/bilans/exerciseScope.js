/** Périmètre d'un dossier pour un exercice selon sa date de sortie Novacab. */
export function getDossierExitYear(clientOrRow) {
  const raw = clientOrRow?.dateSortie || clientOrRow?.date_sortie || clientOrRow?.client_exit_date || '';
  const value = String(raw).trim();
  if (!value) return null;
  const french = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (french) { const [, day, month, year] = french; const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))); return date.getUTCFullYear() === Number(year) && date.getUTCMonth() === Number(month) - 1 && date.getUTCDate() === Number(day) ? Number(year) : null; }
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const [, year, month, day] = match;
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    if (date.getUTCFullYear() === Number(year) && date.getUTCMonth() === Number(month) - 1 && date.getUTCDate() === Number(day)) return Number(year);
    return null;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.getFullYear();
}

/** Un dossier sorti au cours de N reste suivi jusqu'à N-1 inclus. */
export function isDossierInExerciseScope(clientOrRow, exerciseYear) {
  const exitYear = getDossierExitYear(clientOrRow);
  return exitYear == null || Number(exerciseYear) < exitYear;
}

export function isExitedWithoutDate(clientOrRow) {
  const status = String(clientOrRow?.statutDossier || clientOrRow?.client_status || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const exited = ['inactif', 'inactive', 'transfert', 'transfere', 'transferee', 'archive', 'archivee', 'archived', 'sorti', 'sortie'].includes(status);
  return exited && getDossierExitYear(clientOrRow) == null;
}
