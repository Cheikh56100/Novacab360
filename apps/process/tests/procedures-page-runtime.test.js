import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../src/procedures/ProceduresPage.jsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../src/procedures/procedures.css',import.meta.url),'utf8');

test('la page Procédures clients importe les icônes réellement utilisées',()=>{
  const imports=source.match(/import\s*\{([^}]+)\}\s*from\s*'lucide-react'/);
  assert.ok(imports,'import lucide-react présent');
  const names=new Set(imports[1].split(',').map(x=>x.trim()).filter(Boolean));
  for(const name of ['ClipboardList','CalendarDays','FileText','X','History']) assert.ok(names.has(name),`${name} doit être importée`);
  assert.doesNotMatch(source,/\bDatabase\b/,'la référence Database non définie ne doit plus être utilisée');
});

test('import EBICS : une prévisualisation explicite précède toute insertion',()=>{
  assert.match(source,/function prepareInitialEbicsPreview/);
  assert.match(source,/Aperçu du tableau EBICS/);
  assert.match(source,/Confirmer l’import/);
  assert.match(source,/alreadyExists/);
  assert.match(source,/SIREN introuvable/);
  assert.doesNotMatch(source,/window\.confirm\(preview\)/);
});

test('nettoyage EBICS : la suppression est limitée à la reprise initiale identifiée',()=>{
  assert.match(source,/pilotage_delete_initial_ebics_import/);
  assert.doesNotMatch(source,/Supprimer l’import initial/);
  const migration=readFileSync(new URL('../supabase/migrations/20261217_pilotage_ebics_import_cleanup.sql',import.meta.url),'utf8');
  assert.match(migration,/event_type = 'imported'/);
  assert.match(migration,/tableau_ebics_2026-11-12/);
  assert.match(migration,/p\.category = 'ebics'/);
  assert.match(migration,/auth\.uid\(\)/);
});

test('date d’activation et synthèse EBICS disposent de styles imprimables',()=>{
  assert.match(source,/proc-ebics-date-field/);
  assert.match(source,/Exporter le PDF/);
  assert.match(css,/print-ebics-summary/);
  assert.match(css,/proc-ebics-date-input/);
});
