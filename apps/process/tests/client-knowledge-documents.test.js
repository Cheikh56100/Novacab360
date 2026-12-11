import test from 'node:test';
import assert from 'node:assert/strict';
import { makeClientDocx, makeClientPdf, CLIENT_KNOWLEDGE_SECTIONS } from '../src/clients/clientKnowledgeDocuments.js';

test('la fiche client reprend les neuf rubriques du modèle AXE-EXPERTS',()=>{
  assert.equal(CLIENT_KNOWLEDGE_SECTIONS.length,9);
  assert.match(CLIENT_KNOWLEDGE_SECTIONS[0][1],/Identification/);
  assert.match(CLIENT_KNOWLEDGE_SECTIONS[8][1],/Conclusion/);
});

test('les exports Word et PDF sont produits dans leurs formats déclarés',async()=>{
  const client={nom:'BANGLA.COM',siren:'123456789'};
  const docx=makeClientDocx(client,{});
  const pdf=makeClientPdf(client,{});
  assert.equal(docx.type,'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  assert.equal(pdf.type,'application/pdf');
  const zip=new Uint8Array(await docx.arrayBuffer());
  assert.deepEqual([...zip.slice(0,4)],[0x50,0x4b,0x03,0x04]);
  assert.match(await pdf.text(),/^%PDF-1\.4/);
});
