/** Calculs commerciaux arrondis au centime à chaque ligne. */
export function calculateCommercialTotals(lines = []) {
  const rows = lines.map(line => {
    const quantity = Number(line.quantity);
    const unit = Number(line.unit_price_ht);
    const discount = Number(line.discount_rate || 0);
    const vatRate = Number(line.vat_rate || 0);
    if (![quantity, unit, discount, vatRate].every(Number.isFinite) || quantity <= 0 || discount < 0 || discount > 100 || vatRate < 0) {
      throw new Error('Une ligne contient une quantité, un prix, une remise ou une TVA invalide.');
    }
    const gross = Math.round(quantity * unit * 100);
    const hasSourceTotals = line.source_totals && Number.isFinite(Number(line.source_totals.ht));
    const htCents = hasSourceTotals ? Math.round(Number(line.source_totals.ht) * 100) : Math.round(gross * (1 - discount / 100));
    const vatCents = hasSourceTotals && Number.isFinite(Number(line.source_totals.vat))
      ? Math.round(Number(line.source_totals.vat) * 100)
      : Math.round(htCents * vatRate / 100);
    const ttcCents = hasSourceTotals && Number.isFinite(Number(line.source_totals.ttc))
      ? Math.round(Number(line.source_totals.ttc) * 100)
      : htCents + vatCents;
    return { ...line, total_ht: htCents / 100, vat_amount: vatCents / 100, total_ttc: ttcCents / 100 };
  });
  const sum = key => Math.round(rows.reduce((acc, line) => acc + Math.round(line[key] * 100), 0));
  const ht = sum('total_ht'), vat = sum('vat_amount');
  return { lines: rows, ht: ht / 100, vat: vat / 100, ttc: (ht + vat) / 100 };
}
