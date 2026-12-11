import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('Process conserve le logo officiel, la signature et le libellé Administration piloté par le mode',()=>{const s=read('../src/main.jsx');for(const x of ['${import.meta.env.BASE_URL}novacab-mark.png','TOUT VOTRE CABINET. UN SEUL PILOTE. ⭐','className="product-label"','Administration &amp; Direction','Mes demandes','<Building2','<ClipboardList'])assert.ok(s.includes(x),x);assert.match(s,/className="product-label">\{dossierMode===['"]direction['"]\?/)});
test('Process propose connexion, inscription sur demande et mot de passe oublié',()=>{const s=read('../src/main.jsx');for(const x of ['requestSignup','requestPasswordReset',"access_status:'pending'",'Mot de passe oublié','Inscription'])assert.ok(s.includes(x),x)});
test('le centre de notifications reste interne et offre compteur, lecture et accès à l’action',()=>{const s=read('../../../packages/notifications/src/NotificationsPopover.jsx');for(const x of ['notification-count','markAllRead','read_at','onOpenAction','postgres_changes'])assert.ok(s.includes(x),x)});
