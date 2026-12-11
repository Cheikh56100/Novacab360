import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const main=fs.readFileSync(new URL('../src/main.jsx',import.meta.url),'utf8');
test('Le menu latéral Process affiche le cabinet et le libellé suit le mode',()=>{assert.ok(main.includes("workspace?.member?.cabinetNom || 'Mon cabinet'"));assert.match(main,/<small>\{dossierMode===['"]direction['"]\?['"]Administration & Direction['"]:['"]Mes demandes['"]\}<\/small>/);assert.ok(!main.includes("workspace?.member?.nom || 'Espace de travail'"));});
test('Le bouton Paramètres en bas du menu latéral est supprimé',()=>{assert.ok(!main.includes('sidebar-bottom'));assert.ok(!main.includes('<span>Paramètres</span>'));});
