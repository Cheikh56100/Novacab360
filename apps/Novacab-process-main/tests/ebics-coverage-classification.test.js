import test from 'node:test';
import assert from 'node:assert/strict';
import {getNovacabEbicsStatus,isNovacabEbicsActive,getActiveNovacabEbicsBanks} from '../src/procedures/ebicsCoverage.js';

const client = (status, banks) => ({administration:{tools:{ebics:status,ebicsBanks:banks}}});

test('EBICS Novacab : En cours et Installé sont actifs même sans banque',()=>{
  for (const status of ['en_cours','installe']) {
    const dossier=client(status,[]);
    assert.equal(getNovacabEbicsStatus(dossier),status);
    assert.equal(isNovacabEbicsActive(dossier),true);
    assert.deepEqual(getActiveNovacabEbicsBanks(dossier),[]);
  }
});

test('EBICS Novacab : À installer et Supprimé ne sont pas des statuts actifs',()=>{
  assert.equal(isNovacabEbicsActive(client('a_installer',[])),false);
  assert.equal(isNovacabEbicsActive(client('supprime',[])),false);
  assert.equal(isNovacabEbicsActive({}),false);
});

test('EBICS Novacab : les banques supprimées ou inactives ne sont pas comptées',()=>{
  const dossier=client('installe',[{banque:'A',lifecycle:'active'},{banque:'B',lifecycle:'supprimee'},{banque:'C',active:false},{banque:' '}]);
  assert.deepEqual(getActiveNovacabEbicsBanks(dossier).map(x=>x.banque),['A']);
});
