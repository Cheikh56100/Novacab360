import test from 'node:test'; import assert from 'node:assert/strict';
const digits=v=>String(v??'').replace(/\D/g,'');
function resolve(siren,siret){const a=digits(siren),b=digits(siret);return a.length===9?a:(b.length===14?b:'');}
test('accepte un SIREN de neuf chiffres sans perdre les zéros initiaux',()=>assert.equal(resolve('012345678',''),'012345678'));
test('accepte un SIRET de quatorze chiffres',()=>assert.equal(resolve('','01234567890123'),'01234567890123'));
test('nettoie les séparateurs avant validation',()=>assert.equal(resolve('012 345 678',''),'012345678'));
test('refuse les longueurs incomplètes',()=>assert.equal(resolve('12345678',''),''));
