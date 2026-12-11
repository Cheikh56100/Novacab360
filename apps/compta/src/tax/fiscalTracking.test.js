import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateInstallment, defaultFiscalYear, getFiscalModuleState, readFiscalTracking, updateFiscalModuleState } from './fiscalTracking.js';

test('IS default is inferred from the client tax regime and keeps four installments', () => {
  const client = { raw_data: { taxRegime: 'IS — Impôt sur les sociétés' } };
  const state = getFiscalModuleState(client, 'IS', 2026);
  assert.equal(state.applicable, true);
  assert.equal(state.installments.length, 4);
  assert.equal(state.year, 2026);
});

test('IR is limited to dossiers marked as income-tax regime by default', () => {
  const client = { raw_data: { taxRegime: 'IR — Impôt sur le revenu' } };
  assert.equal(getFiscalModuleState(client, 'IR', 2026).applicable, true);
  assert.equal(getFiscalModuleState({ raw_data: { taxRegime: 'IS' } }, 'IR', 2026).applicable, false);
});

test('fiscal updates preserve other modules and other years', () => {
  const original = { IS: { applicable: true, years: { '2025': { annualAmount: '9000' } } }, IR: { applicable: false, years: {} } };
  const next = updateFiscalModuleState(original, 'IS', 2026, { annualAmount: '12000' }, true);
  assert.equal(next.IS.years['2025'].annualAmount, '9000');
  assert.equal(next.IS.years['2026'].annualAmount, '12000');
  assert.equal(next.IR.applicable, false);
});

test('readFiscalTracking accepts canonical client data and shared profile fallback', () => {
  assert.equal(readFiscalTracking({ raw_data: { fiscaliteSuivi: { CFE: { applicable: true } } } }).CFE.applicable, true);
  assert.equal(readFiscalTracking({ fiscal_tracking: { CVAE: { applicable: true } } }).CVAE.applicable, true);
});

test('installment calculator rounds to cents and handles invalid values', () => {
  assert.equal(calculateInstallment('12500', 4), '3125.00');
  assert.equal(calculateInstallment('1000', 2), '500.00');
  assert.equal(calculateInstallment('', 4), '');
});

test('CFE is enabled by default for active business dossiers and CVAE requires a known threshold', () => {
  assert.equal(defaultFiscalYear('CFE', 2026).year, 2026);
  assert.equal(getFiscalModuleState({ raw_data: { caAnnuelHT: '600000' } }, 'CVAE', 2026).applicable, true);
  assert.equal(getFiscalModuleState({ raw_data: { caAnnuelHT: '90000' } }, 'CVAE', 2026).applicable, false);
});
