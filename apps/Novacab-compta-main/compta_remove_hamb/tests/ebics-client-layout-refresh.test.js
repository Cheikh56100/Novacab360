import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const page = readFileSync(new URL('../src/clients/ClientProfilePage.jsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/clients/client-profile.css', import.meta.url), 'utf8');
const adminCss = readFileSync(new URL('../src/administration/administration.css', import.meta.url), 'utf8');
test('la fiche client dispose d’un onglet EBICS autonome', () => {
  assert.match(page, /\['ebics','Banques & EBICS',Landmark\]/);
  assert.match(page, /tab==='ebics'/);
  assert.doesNotMatch(page.slice(page.indexOf("{tab==='company'"), page.indexOf("{tab==='ebics'")), /Banques & procédures EBICS/);
});
test('les banques EBICS sont lues et sauvegardées dans le référentiel client partagé', () => {
  assert.match(page, /administration\?\.tools\?\.ebicsBanks/);
  assert.match(page, /ebicsBanks\s*\}/);
  assert.match(page, /ebicsBanks/);
});
test('le lien SharePoint est présenté dans une carte dédiée, hors du bandeau identité', () => {
  assert.match(page, /sharepoint-access-card/);
  assert.doesNotMatch(page.slice(page.indexOf('client-hero'), page.indexOf('client-completeness')), /Ouvrir le dossier SharePoint/);
  assert.match(css, /sharepoint-access-card/);
});
test('la gestion EBICS dispose d’un habillage responsive amélioré', () => {
  assert.match(css, /ebics-client-workspace/);
  assert.match(adminCss, /EBICS management — improved workspace framing/);
});
