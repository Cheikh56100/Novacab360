import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const page=readFileSync(new URL('../src/SocialHubPage.jsx',import.meta.url),'utf8');
test('les dossiers hors périmètre sont présentés en tableau avec recherche, statut et activation individuelle',()=>{
 for(const token of ['sl-outside-table','sl-outside-client','sl-outside-status','sl-outside-enable','outsideQuery','Rechercher un dossier ou un SIREN']) assert.ok(page.includes(token),token);
});
test('la vue hors périmètre permet la sélection multiple et la pagination',()=>{
 for(const token of ['selectedOutside','activateSelected','sl-bulk-activate','outsidePageSize','sl-pagination']) assert.ok(page.includes(token),token);
});
