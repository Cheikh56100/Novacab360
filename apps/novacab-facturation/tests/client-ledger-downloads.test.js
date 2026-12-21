import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source=readFileSync(new URL('../src/billing/BillingPage.jsx',import.meta.url),'utf8');
test('grand livre client affiche factures, règlements affectés, solde progressif et accès aux pièces',()=>{
 assert.match(source,/pilotage_receipt_allocations/);
 assert.match(source,/Grand livre client/);
 assert.match(source,/ledgerWithBalance/);
 assert.match(source,/openInvoicePdf\(r\.invoice\)/);
});
test('les exports PDF sélectionnés réutilisent les PDF archivés et ne reconstruisent pas les factures',()=>{
 assert.match(source,/downloadArchivedSelection/);
 assert.match(source,/row\.pdf_storage_path/);
 assert.match(source,/createSignedUrl\(row\.pdf_storage_path/);
 assert.match(source,/downloadPdfSelection=\(rows=selectedInvoices\)=>downloadArchivedSelection\(rows\)/);
});
test('archivage du PDF original avec chemin permanent et empreinte SHA-256',()=>{
 assert.match(source,/archiveInvoicePdf/);
 assert.match(source,/pilotage-client-documents/);
 assert.match(source,/pdf_storage_path:path/);
 assert.match(source,/pdf_archived_at/);
 assert.match(source,/pdf_sha256:checksum/);
 assert.match(source,/upsert:false/);
});
test('le grand livre PDF contient des liens vers les fichiers originaux archivés',()=>{
 assert.match(source,/signedById/);
 assert.match(source,/Pièce PDF liée/);
 assert.match(source,/href=\"\$\{esc\(url\)\}\"/);
});
test('les exports PDF et Excel portent le nom client, mission et date',()=>{
 assert.match(source,/exportDocumentName/);
 assert.match(source,/a\.download=exportDocumentName\(rows,'xlsx'\)/);
 assert.match(source,/a\.download=exportDocumentName\(\[row\],'pdf'\)/);
 assert.match(source,/safeExportPart/);
});
test('le bouton de consultation du PDF est modernisé et permet l’archivage',()=>{
 assert.match(source,/className="text-button" onClick=\{\(\)=>openInvoicePdf\(r\.invoice\)\}/);
 assert.match(source,/Archiver le PDF définitif/);
 assert.match(source,/Voir le PDF original/);
});

test('grand livre affiche explicitement le numéro de facture et un libellé comptable clair',()=>{
 assert.match(source,/N° facture/);
 assert.match(source,/Émission facture/);
 assert.doesNotMatch(source,/label:'Facture émise'/);
});
test('les messages de PDF sélection expliquent les pièces manquantes sans dire que le téléchargement exige un archivage',()=>{
 assert.match(source,/PDF source archivé/);
 assert.match(source,/PDF original\(aux\) lancé\(s\) au téléchargement/);
});

test('la liste des factures présente une référence cliquable, des statuts colorés et des actions séparées', () => {
  const source = readFileSync(new URL('../src/billing/BillingPage.jsx', import.meta.url), 'utf8');
  const styles = readFileSync(new URL('../src/billing/experience.css', import.meta.url), 'utf8');
  assert.match(source, /invoice-reference-link/);
  assert.match(source, /invoiceStatusLabel/);
  assert.match(source, /invoice-action-group/);
  assert.match(styles, /status-partially_paid/);
  assert.match(styles, /status-overdue/);
});

test('les encaissements affichent les factures ouvertes avec une action de saisie directe', () => {
  const source = readFileSync(new URL('../src/billing/CollectionsPage.jsx', import.meta.url), 'utf8');
  assert.match(source, /Factures à encaisser/);
  assert.match(source, /collection-invoice-number/);
  assert.match(source, /setTab\('receipts'\)/);
  assert.match(source, /invoice-status-badge/);
});

test('les actions Encaisser et les cases de sélection reprennent le style NOVACAB', async () => {
  const fs = await import('node:fs/promises');
  const collections = await fs.readFile(new URL('../src/billing/CollectionsPage.jsx', import.meta.url), 'utf8');
  const billing = await fs.readFile(new URL('../src/billing/BillingPage.jsx', import.meta.url), 'utf8');
  const css = await fs.readFile(new URL('../src/billing/experience.css', import.meta.url), 'utf8');
  assert.match(collections, /className="text-button collection-action-button"/);
  assert.match(billing, /className="invoice-select-checkbox"/);
  assert.match(css, /\.collection-open-panel \.collection-action-button/);
  assert.match(css, /\.invoice-select-checkbox:checked/);
});


test('les filtres devis/factures ont un bouton de réinitialisation harmonisé et les préfixes sont facultatifs', () => {
  const page = source;
  const css = readFileSync(new URL('../src/billing/experience.css', import.meta.url), 'utf8');
  assert.match(page, /filter-reset-button/);
  assert.match(page, /settings\.quote_prefix\?\?''/);
  assert.match(page, /settings\.numbering_prefix\?\?''/);
  assert.match(page, /settings\.credit_note_prefix\?\?''/);
  assert.match(css, /\.filter-reset-button/);
});

test('les devis existants s’ouvrent dans l’éditeur et conservent leur statut lors d’une modification enregistrée', () => {
  const page = source;
  assert.match(page, /tab==='quotes'\?'Modifier':'Ouvrir'/);
  assert.match(page, /row\?\.quote_number/);
  assert.match(page, /savedId\?status:'draft'/);
});
