import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const main=fs.readFileSync(new URL('../src/main.jsx',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../../../packages/ui/src/novacab-app/base.css',import.meta.url),'utf8');
test('Compta reprend les cartes de l’espace collaborateur Process pour les huit rubriques',()=>{for(const s of ['profile','security','preferences','notifications','appearance','sessions','help','about'])assert.ok(main.includes(`section==='${s}'`));assert.ok(main.includes('profile-section-card'));assert.ok(css.includes('.profile-settings-identity'));assert.ok(css.includes('.profile-section-card .ldm-fields'));});
test('Le menu collaborateur conserve les huit entrées dans la barre supérieure',()=>{for(const s of ['Mon profil','Sécurité','Préférences','Notifications','Apparence','Sessions actives','Aide & support','À propos'])assert.ok(main.includes(s));});
