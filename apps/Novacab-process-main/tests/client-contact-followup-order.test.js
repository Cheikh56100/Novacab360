import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const page=fs.readFileSync(new URL('../src/clients/ClientProfilePage.jsx',import.meta.url),'utf8');
test('la situation globale et la fiabilité sont affichées en premier dans Contacts & suivi',()=>{const start=page.indexOf("{tab==='followup'&&<>");const health=page.indexOf('Situation globale et fiabilité du client',start);const contacts=page.indexOf('Contacts de l’entreprise',start);const relationship=page.indexOf('Suivi de la relation client',start);assert.ok(start>=0&&health>start&&contacts>health&&relationship>contacts);});
