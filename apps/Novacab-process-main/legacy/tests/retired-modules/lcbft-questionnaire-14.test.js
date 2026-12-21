import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { normalizeTemplateQuestion } from '../src/lcbft/questionnaireLogic.js';

const migration = fs.readFileSync(new URL('../supabase/migrations/20261205_pilotage_lcbft_questionnaire_14_questions.sql', import.meta.url), 'utf8');

test('la migration introduit les questions q07 à q14 et conserve les anciennes versions', () => {
  for (let i = 7; i <= 14; i++) assert.match(migration, new RegExp(`\\"id\\":\\"q${String(i).padStart(2, '0')}\\"`));
  assert.match(migration, /version, title, questions, change_note/);
  assert.match(migration, /Ajout des questions standard LCB-FT q07 à q14/);
  assert.match(migration, /create or replace function public\.lcbft_ensure_template/);
});

test('les métadonnées des huit nouvelles questions sont correctement classées dans le client', () => {
  const expected = {
    q07: ['structure', 'risk_factor'],
    q08: ['beneficial_owner', 'vigilance_control'],
    q09: ['beneficial_owner', 'vigilance_control'],
    q10: ['beneficial_owner', 'risk_factor'],
    q11: ['directors', 'risk_factor'],
    q12: ['operations', 'vigilance_control'],
    q13: ['operations', 'risk_factor'],
    q14: ['operations', 'risk_factor'],
  };
  for (const [id, [category, questionType]] of Object.entries(expected)) {
    const q = normalizeTemplateQuestion({ id, label: `Question de contrôle ${id}` });
    assert.equal(q.category, category);
    assert.equal(q.questionType, questionType);
  }
});

test('la migration conserve rubrique et nature de question dans le JSON SQL', () => {
  assert.match(migration, /'category', v_category, 'question_type', v_type/);
  assert.match(migration, /beneficial_owner/);
  assert.match(migration, /vigilance_control/);
});
