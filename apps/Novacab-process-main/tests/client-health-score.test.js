import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateClientHealthScore } from '../src/clients/clientHealthScore.js';

test('la note globale combine les critères renseignés sans pénaliser les champs vides', () => {
  const score = calculateClientHealthScore({ director:{involvement:'tres_implique'}, financial:{fees_payment:'a_jour'} });
  assert.equal(score.score, 5);
  assert.equal(score.completion, 14);
  assert.equal(score.appraisal, 'Évaluation provisoire');
});

test('les situations non concernées ne sont pas notées comme des impayés', () => {
  const score = calculateClientHealthScore({ compliance:{urssaf_payment:'non_concerne',vat_payment:'non_concerne',payroll_payment:'non_concerne'} });
  assert.equal(score.score, null);
  assert.equal(score.completion, 7);
});

test('l’appréciation du CDM pèse 15 % et les critères factuels 85 %', () => {
  const score = calculateClientHealthScore({ director:{involvement:'tres_implique'}, cdm:{score:'1'} });
  assert.equal(score.score, 5*0.85 + 1*0.15);
  assert.equal(score.completion, 20);
});

test('une situation dégradée et suffisamment documentée est classée à risque élevé', () => {
  const score = calculateClientHealthScore({
    director:{involvement:'peu_implique',reactivity:'tres_lente',commitment:'non_respecte',organization:'desorganisee',relationship:'difficile'},
    organization:{admin_support:'aucune',autonomy:'dependante'},
    accounting:{transmission:'tres_tardive',completeness:'souvent_incomplete',response:'tres_lente'},
    financial:{fees_payment:'impayes',health:'critique'},
    compliance:{urssaf_payment:'impayes',retraite_payment:'impayes',mutuelle_payment:'impayes',other_social_payment:'impayes',vat_payment:'impayes',is_payment:'impayes',cfe_payment:'impayes',other_tax_payment:'impayes',declarations:'non_declare',payroll_payment:'impayes'},
    cdm:{score:'1'}
  });
  assert.ok(score.score < 1);
  assert.equal(score.completion, 100);
  assert.equal(score.appraisal, 'Risque élevé');
});
