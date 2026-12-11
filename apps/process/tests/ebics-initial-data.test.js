import test from 'node:test';
import assert from 'node:assert/strict';
import {INITIAL_EBICS_BANKS,EBICS_STEPS,matchInitialEbicsClients,normalizeSiren} from '../src/procedures/ebicsInitialData.js';

test('reprise EBICS : chaque ligne du tableau est une banque indépendante',()=>{
  assert.equal(INITIAL_EBICS_BANKS.length,53);
  assert.equal(INITIAL_EBICS_BANKS.filter(x=>x.active).length,52);
  assert.equal(INITIAL_EBICS_BANKS.filter(x=>!x.active).length,1);
  assert.equal(INITIAL_EBICS_BANKS.filter(x=>x.client_name==='AE BAT').length,2);
  assert.equal(INITIAL_EBICS_BANKS.filter(x=>x.client_name==='KD').length,2);
  assert.equal(INITIAL_EBICS_BANKS.filter(x=>x.client_name==='MIX TRAVAUX IDF').length,2);
  assert.equal(INITIAL_EBICS_BANKS.filter(x=>x.client_name==='NETEN').length,2);
});

test('chaque banque reçoit les cinq étapes EBICS indépendantes',()=>{
  assert.equal(EBICS_STEPS.length,5);
  assert.match(EBICS_STEPS[0].title,/RIB/i);
  assert.match(EBICS_STEPS[4].title,/activation/i);
});

test('correspondance des clients par SIREN et conservation des banques non appariées',()=>{
  const rows=matchInitialEbicsClients([{id:'client-1',nom:'AE BAT',siren:'931 778 112'}]);
  assert.equal(normalizeSiren('931 778 112'),'931778112');
  assert.equal(rows.filter(x=>x.client).length,2);
  assert.equal(rows.filter(x=>!x.client).length,51);
});
