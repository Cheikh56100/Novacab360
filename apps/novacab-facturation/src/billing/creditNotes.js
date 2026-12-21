/**
 * Les exports MyUnisoft peuvent représenter les lignes d'un avoir en négatif.
 * Dans NOVACAB, le PDF d'avoir présente les montants en valeur positive avec
 * un libellé « Net à déduire ». Cette normalisation évite aussi les prix
 * unitaires négatifs dans l'éditeur de documents.
 */
export function normalizeCreditNoteLines(lines = []) {
  return (Array.isArray(lines) ? lines : []).map(line => {
    const sourceTotals = line?.source_totals;
    return {
      ...line,
      unit_price_ht: String(Math.abs(Number(line?.unit_price_ht || 0))),
      ...(sourceTotals ? {
        source_totals: {
          ht: Math.abs(Number(sourceTotals.ht || 0)),
          vat: Math.abs(Number(sourceTotals.vat || 0)),
          ttc: Math.abs(Number(sourceTotals.ttc || 0)),
        },
      } : {}),
    };
  });
}

export function creditNoteNumber(prefix, year, sequence) {
  return `${prefix || 'AV-'}${year}-${String(sequence).padStart(4, '0')}`;
}

export function invoiceOutstandingAfterCredits(invoice, creditNotes = []) {
  const appliedCredits = creditNotes
    .filter(note => String(note?.source_metadata?.source_invoice_id || '') === String(invoice?.id || ''))
    .reduce((sum, note) => sum + Math.abs(Number(note?.totals?.ttc || 0)), 0);
  return Math.max(0, Number(invoice?.totals?.ttc || 0) - Number(invoice?.paid_amount || 0) - appliedCredits);
}
