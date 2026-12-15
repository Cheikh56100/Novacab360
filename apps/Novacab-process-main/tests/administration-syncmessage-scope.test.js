import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/administration/AdministrationHubPage.jsx', import.meta.url), 'utf8');

test('le message de synchronisation est défini au niveau de la page et non dans les cadres enfants', () => {
  const ebicsFrame = source.slice(source.indexOf('function EbicsFrame'), source.indexOf('/* ------------------------------------------------------------------ page */'));
  const childFrames = source.slice(0, source.indexOf('/* ------------------------------------------------------------------ page */'));
  assert.doesNotMatch(ebicsFrame, /syncMessage/);
  assert.doesNotMatch(childFrames, /syncMessage/);
  assert.match(source.slice(source.indexOf('export default function AdministrationHubPage')), /const \[loading, setLoading\].*syncMessage/);
});
