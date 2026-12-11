import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, reportAnswerStats, reportLabel, reportDate } from '../src/lcbft/expertReport.js';

test('escapeHtml protège les contenus injectés dans le document exporté', () => {
  assert.equal(escapeHtml(`<script a="b">'&</script>`), '&lt;script a=&quot;b&quot;&gt;&#39;&amp;&lt;/script&gt;');
});

test('les libellés de statut sont lisibles et les valeurs inconnues sont conservées', () => {
  assert.equal(reportLabel('pending_validation'), 'En attente de validation');
  assert.equal(reportLabel('custom-state'), 'custom-state');
  assert.equal(reportLabel(null), 'Non renseigné');
});

test('les statistiques de réponses distinguent Oui, Non, N/A et réponses absentes', () => {
  const result = reportAnswerStats({ questions: [{id:'a'},{id:'b'},{id:'c'},{id:'d'}], customQuestions: [], answers: {a:{answer:'yes'},b:{answer:'no'},c:{answer:'na'},d:{answer:null}} });
  assert.deepEqual(result, { total:4, yes:1, no:1, na:1, unanswered:1 });
});

test('la date absente est explicitement signalée', () => {
  assert.equal(reportDate(null), 'Non renseignée');
});
