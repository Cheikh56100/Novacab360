/** Format a Date as YYYY-MM-DD using its local calendar date (not UTC). */
export function toLocalDateOnly(date = new Date()) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) throw new TypeError('Une date valide est requise.');
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Parse a date-only value at local noon to avoid timezone day shifts. */
export function parseLocalDateOnly(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (!match) return null;
  const [, year, month, day] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day), 12);
  return toLocalDateOnly(date) === value ? date : null;
}

/** Compare ISO calendar dates without timezone conversion. */
export function isDateOnlyBefore(value, reference = toLocalDateOnly()) {
  const date = String(value || '').slice(0, 10);
  if (!parseLocalDateOnly(date) || !parseLocalDateOnly(reference)) return false;
  return date < reference;
}
