/** Règles partagées de facturation client. Les taux sont exprimés en pourcentage. */
export const VAT_BILLING_RATES = [0, 5.5, 10, 20];

export function resolveVatBillingRate(input = {}) {
  const explicit = input.vatBillingRate ?? input.vat_billing_rate ?? input.tauxTvaFacture;
  if (explicit !== '' && explicit !== null && explicit !== undefined) {
    const rate = Number(explicit);
    if (Number.isFinite(rate) && rate >= 0 && rate <= 100) return rate / 100;
  }
  // Compatibilité des dossiers historiques uniquement : les nouveaux dossiers
  // enregistrent explicitement le taux de TVA facturé.
  const legacyRegime = String(input.vatRegime ?? input.vat_regime ?? '').toLowerCase();
  return legacyRegime.includes('franchise') || legacyRegime.includes('non soumis') || legacyRegime.includes('non applicable') ? 0 : 0.2;
}

export function buildBillingSuspensionUpdate(currentData = {}, next = {}, actorId = '', now = new Date().toISOString()) {
  const wasSuspended = currentData.billingSuspended === true;
  const willBeSuspended = next.billingSuspended === true;
  const history = Array.isArray(currentData.billingSuspensionHistory) ? [...currentData.billingSuspensionHistory] : [];
  let startAt = currentData.billingSuspendedAt || null;
  let resumedAt = currentData.billingResumedAt || null;
  let suspendedBy = currentData.billingSuspendedBy || null;

  if (!wasSuspended && willBeSuspended) {
    startAt = now;
    resumedAt = null;
    suspendedBy = actorId || null;
    history.push({
      event: 'suspension', at: now, actorId: actorId || null,
      reason: String(next.billingSuspensionReason || '').trim() || null,
      expectedResumeDate: next.billingSuspensionExpectedResumeDate || null,
    });
  } else if (wasSuspended && !willBeSuspended) {
    resumedAt = now;
    history.push({
      event: 'reprise', at: now, actorId: actorId || null,
      reason: String(next.billingResumeReason || '').trim() || null,
      suspensionStartedAt: startAt,
      expectedResumeDate: currentData.billingSuspensionExpectedResumeDate || null,
    });
    startAt = null;
    suspendedBy = null;
  } else if (wasSuspended && willBeSuspended && (
    String(currentData.billingSuspensionReason || '') !== String(next.billingSuspensionReason || '') ||
    String(currentData.billingSuspensionExpectedResumeDate || '') !== String(next.billingSuspensionExpectedResumeDate || '')
  )) {
    history.push({
      event: 'mise_a_jour', at: now, actorId: actorId || null,
      reason: String(next.billingSuspensionReason || '').trim() || null,
      expectedResumeDate: next.billingSuspensionExpectedResumeDate || null,
    });
  }

  return {
    billingSuspended: willBeSuspended,
    billingSuspensionReason: willBeSuspended ? String(next.billingSuspensionReason || '').trim() : '',
    billingSuspendedAt: willBeSuspended ? startAt : null,
    billingSuspendedBy: willBeSuspended ? suspendedBy : null,
    billingSuspensionExpectedResumeDate: willBeSuspended ? (next.billingSuspensionExpectedResumeDate || null) : null,
    billingResumedAt: willBeSuspended ? null : resumedAt,
    billingResumeReason: willBeSuspended ? '' : (wasSuspended ? String(next.billingResumeReason || '').trim() : String(currentData.billingResumeReason || '')),
    billingSuspensionHistory: history,
  };
}
