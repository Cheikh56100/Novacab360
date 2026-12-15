/** Calculs monétaires communs aux budgets Novacab. Le taux est exprimé en pourcentage. */
export const roundMoney = value => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
export function normalizeVatRate(value, fallback = 20) {
  if (value === null || value === undefined || value === '') return fallback;
  const rate = Number(value);
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) throw new RangeError('Le taux de TVA doit être compris entre 0 et 100 %.');
  return rate;
}
export function htToTtc(ht, rate = 20) { return roundMoney(Number(ht || 0) * (1 + normalizeVatRate(rate) / 100)); }
export function ttcToHt(ttc, rate = 20) { return roundMoney(Number(ttc || 0) / (1 + normalizeVatRate(rate) / 100)); }
export function payrollMonthlyHt(count, unitPriceHt) {
  if (count === null || count === undefined || count === '' || unitPriceHt === null || unitPriceHt === undefined || unitPriceHt === '') return null;
  const n = Number(count), p = Number(unitPriceHt);
  if (!Number.isFinite(n) || !Number.isFinite(p) || n < 0 || p < 0) throw new RangeError('Le nombre de bulletins et le prix unitaire doivent être positifs.');
  return roundMoney(n * p);
}
