import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const bridge = readFileSync(new URL('../src/novacabBridge.js', import.meta.url), 'utf8');
const mapping = readFileSync(new URL('../../../packages/clients/src/novacabClientMapping.js', import.meta.url), 'utf8');

test('Process récupère le lien SharePoint canonique dans relationship du profil partagé', () => {
  assert.match(bridge, /from\('pilotage_client_profiles'\)/);
  assert.match(bridge, /select\('client_id,relationship,legal,activity,leaders,contacts'\)/);
  assert.match(bridge, /relationship\.sharepoint_url\|\|clients\[index\]\.sharepointUrl/);
});

test('Le mapping client expose le lien SharePoint hérité pour la liste et la fiche client', () => {
  assert.match(mapping, /normalized\.sharepointUrl = String\(sharepointUrl\)\.trim\(\)/);
});
