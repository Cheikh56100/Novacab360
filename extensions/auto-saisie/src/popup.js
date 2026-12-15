import { resolveActiveDossier, normalizeText, isSupportedAnalysisPage } from './analyzer.js';
import { buildBankFlows } from './flow-engine.js';
import { analyzeFlow } from './decision-engine.js';
import { createClientProfile, validateClientProfileForDossier } from './profile-engine.js';

const $ = (id) => document.getElementById(id);
let lastReport = null;
let currentDossierKey = '';
let clientProfile = createClientProfile({});
let pilotDossier = '';
let lastDiagnostic = null;
const pilotInput = $('pilot-dossier');

async function ensureReader(tabId) {
  try { await chrome.tabs.sendMessage(tabId, { type: 'NOVACAB_READ_VISIBLE_PAGE' }); }
  catch { await chrome.scripting.executeScript({ target: { tabId }, files: ['src/content-reader.js'] }); }
}
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
async function loadClientProfile(dossier) {
  const stored = await chrome.storage.local.get('accountingProfiles');
  const all = stored.accountingProfiles || {};
  clientProfile = createClientProfile(all[normalizeText(dossier)] || { clientId: normalizeText(dossier), clientName: dossier });
  currentDossierKey = normalizeText(dossier);
}
function renderResults() {
  const flows = buildBankFlows(lastReport?.entries || []);
  const analyses = flows.map(flow => ({ flow, result: analyzeFlow(flow, clientProfile) }));
  $('entry-count').textContent = String(flows.length);
  $('suspense-count').textContent = String(analyses.filter(({ flow }) => flow.counterparty?.account?.startsWith('471')).length);
  $('cheque-count').textContent = String(analyses.filter(({ result }) => ['cheque_or_remittance', 'cash_deposit'].includes(result.operationType)).length);
  $('suggestion-count').textContent = String(analyses.filter(({ result }) => result.status === 'proposal').length);
  $('queue').replaceChildren();
  if (!flows.length) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = 'Aucune ligne de tableau reconnue. Ouvre « Intégration bancaire en attente » ou la saisie d’écriture, puis relance l’analyse.';
    $('queue').append(empty); return;
  }
  for (const { flow, result } of analyses) {
    const card = document.createElement('article');
    card.className = 'entry-card';
    const statusClass = result.status === 'proposal' ? 'suggested' : result.status === 'blocked' || result.status === 'needs_human_review' ? 'warning' : 'neutral';
    const lineSummary = flow.lines.map(line => `${line.account || '—'} ${line.debit || '0'} / ${line.credit || '0'} · ${line.label || 'Sans libellé'}`).join(' | ');
    const evidence = [result.evidence?.references?.join(', '), result.evidence?.interbankCodes?.join(', '), result.evidence?.attachments?.map(x => x.name || x.fileName).join(', ')].filter(Boolean).join(' · ');
    const alerts = [...(flow.alerts || []), ...(result.alerts || [])];
    card.innerHTML = `<div class="entry-top"><span class="status ${statusClass}">${escapeHtml(result.status === 'proposal' ? 'Proposition à valider' : result.status === 'blocked' ? 'Bloqué' : 'Revue humaine')}</span><span class="entry-date">${escapeHtml(flow.lines[0]?.date || 'Date —')} · ${escapeHtml(flow.flowId)}</span></div><strong class="entry-label">${escapeHtml(flow.bankLabel || flow.lines[0]?.label || 'Flux sans libellé')}</strong><div class="entry-meta">${escapeHtml(lineSummary)}</div><p class="reason"><b>${escapeHtml(result.operationType)}</b> · fournisseur candidat ${escapeHtml(result.supplierCandidate || 'non identifié')} · compte actuel ${escapeHtml(result.currentAccount || '—')} · proposé ${escapeHtml(result.proposedAccount || 'aucun')} · confiance ${Math.round(result.confidence * 100)} % (${escapeHtml(result.confidenceLabel)})</p><p class="reason">${escapeHtml(result.explanation)}</p><p class="reason">Preuves : ${escapeHtml(evidence || 'aucune référence ou pièce reconnue')}</p><p class="reason">Action humaine : ${escapeHtml(result.actionRequired)}</p>${alerts.length ? `<p class="reason"><b>Alertes :</b> ${escapeHtml(alerts.join(' · '))}</p>` : ''}`;
    $('queue').append(card);
  }
}

async function initializePilotLock() {
  const stored = await chrome.storage.local.get('pilotDossier');
  pilotDossier = String(stored.pilotDossier || '').trim();
  pilotInput.value = pilotDossier;
  $('scan').disabled = !pilotDossier;
  $('pilot-status').textContent = pilotDossier ? `Dossier autorisé : ${pilotDossier}` : 'Aucun dossier pilote verrouillé : l’analyse est désactivée.';
}
$('save-pilot').addEventListener('click', async () => {
  const value = String(pilotInput.value || '').trim();
  if (value.length < 3) { $('pilot-status').textContent = 'Saisis le nom exact du dossier pilote.'; return; }
  pilotDossier = value;
  await chrome.storage.local.set({ pilotDossier });
  $('scan').disabled = false;
  $('pilot-status').textContent = `Dossier autorisé : ${pilotDossier}. Toute autre société sera bloquée.`;
  $('status').textContent = 'Verrouillage du dossier pilote enregistré localement.';
});
initializePilotLock();

$('scan').addEventListener('click', async () => {
  const button = $('scan'); button.disabled = true; $('status').textContent = 'Lecture des éléments visibles dans MyUnisoft…';
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !/^https:\/\/app\.myunisoft\.fr\//i.test(tab.url || '')) throw new Error('Ouvre MyUnisoft (app.myunisoft.fr) dans cet onglet.');
    await ensureReader(tab.id);
    const response = await chrome.tabs.sendMessage(tab.id, { type: 'NOVACAB_READ_VISIBLE_PAGE' });
    if (!response?.ok) throw new Error(response?.error || 'Lecture impossible.');
    lastReport = response.data;
    if (!isSupportedAnalysisPage(lastReport.pageType)) {
      lastReport = null;
      throw new Error('Analyse bloquée : seuls le portefeuille et la file de flux bancaires en attente sont pris en charge. Lettrage, autres flux, réponses, saisie et pages inconnues restent hors périmètre.');
    }
    if (lastReport.pageType === 'portfolio') lastReport.entries = [];
    const verdict = resolveActiveDossier(lastReport.dossierCandidates, pilotDossier);
    if (!verdict.ok) {
      lastDiagnostic = { pilotDossier, verdict, candidates: lastReport.dossierCandidates, url: lastReport.url, title: lastReport.title };
      lastReport = null;
      const seenNames = (lastDiagnostic.candidates || []).filter((c) => c.source !== 'title').map((c) => c.text).slice(0, 6).join(' | ') || 'aucun';
      const why = verdict.reason === 'ambiguous' ? 'Plusieurs onglets dossier sont ouverts et l’onglet actif n’a pas pu être identifié.' : 'Le nom du dossier pilote n’a pas été trouvé dans l’onglet actif.';
      throw new Error(`Dossier bloqué. ${why} Pilote autorisé : « ${pilotDossier || 'non défini'} ». Textes lus : ${seenNames}. Aucun traitement effectué. (Bouton « Copier le diagnostic » ci-dessous.)`);
    }
    lastDiagnostic = null; $('diag').hidden = true;
    lastReport.dossierName = verdict.name;
    await loadClientProfile(lastReport.dossierName || tab.title || 'DOSSIER');
    await chrome.storage.local.set({ lastObservation: { ...lastReport, entries: undefined } });
    $('results').hidden = false;
    $('page-type').textContent = lastReport.pageType === 'bank_pending' ? 'Flux bancaires en attente' : lastReport.pageType === 'new_entry' ? 'Saisie d’écriture' : lastReport.pageType === 'portfolio' ? 'Portefeuille' : 'Page non identifiée';
    $('dossier').textContent = lastReport.dossierName || tab.title || 'Dossier non identifié';
    if (lastReport.portfolio?.supported) {
      $('dossier-count').textContent = String(lastReport.portfolio.dossierCount);
      $('work-count').textContent = String(lastReport.portfolio.dossiersWithBankWork);
      $('pending-count').textContent = String(lastReport.portfolio.bankPendingTotal);
      $('portfolio').hidden = false;
      $('portfolio-list').textContent = lastReport.portfolio.dossiers.map((d) => `${d.name} — ${d.bankPending ?? '—'} en attente`).join('\n');
    } else $('portfolio').hidden = true;
    renderResults();
    if (!(lastReport.entries || []).length) { lastDiagnostic = { url: lastReport.url, pageType: lastReport.pageType, dossierName: lastReport.dossierName, readerInfo: lastReport.readerInfo }; $('diag').hidden = false; }
    $('status').textContent = `${lastReport.entries?.length || 0} ligne(s) lue(s), regroupées en ${buildBankFlows(lastReport.entries || []).length} flux. Les propositions reposent uniquement sur le profil comptable validé du dossier ; aucune règle n’est apprise dans cette interface.`;
  } catch (error) { $('status').textContent = error.message || String(error); $('diag').hidden = !lastDiagnostic; }
  finally { button.disabled = false; }
});
$('copy').addEventListener('click', async () => {
  if (!lastReport) return;
  const flows = buildBankFlows(lastReport.entries || []).map(flow => ({ ...flow, decision: analyzeFlow(flow, clientProfile) }));
  await navigator.clipboard.writeText(JSON.stringify({ ...lastReport, flows }, null, 2));
  $('status').textContent = 'Rapport d’analyse copié.';
});
$('clear-rules').addEventListener('click', async () => {
  if (!currentDossierKey || !confirm('Effacer le profil comptable local de ce dossier ?')) return;
  const stored = await chrome.storage.local.get('accountingProfiles');
  const all = stored.accountingProfiles || {};
  delete all[currentDossierKey];
  await chrome.storage.local.set({ accountingProfiles: all });
  clientProfile = createClientProfile({ clientId: currentDossierKey, clientName: lastReport?.dossierName || '' });
  renderResults(); $('status').textContent = 'Profil comptable local effacé.';
});
$('diag').addEventListener('click', async () => {
  if (!lastDiagnostic) return;
  await navigator.clipboard.writeText(JSON.stringify(lastDiagnostic, null, 2));
  $('status').textContent = 'Diagnostic copié : colle-le dans la conversation pour calibrer la détection.';
});


$('copy-keyboard-inspection').addEventListener('click', async () => {
  try {
    const stored = await chrome.storage.local.get('lastFormInspection');
    if (!stored.lastFormInspection) { $('status').textContent = 'Aucune inspection clavier trouvée. Dans MyUnisoft, utilise Alt + Maj + I lorsque la liste des comptes est ouverte.'; return; }
    await navigator.clipboard.writeText(JSON.stringify(stored.lastFormInspection, null, 2));
    const data = stored.lastFormInspection;
    $('status').textContent = `Inspection clavier copiée : ${data.controls.length} champ(s), ${data.dialogCount} fenêtre(s).`;
  } catch (error) { $('status').textContent = error.message || String(error); }
});

$('profile-file').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    if (!currentDossierKey || !lastReport?.dossierName) throw new Error('Analyse d’abord le dossier actif pour verrouiller le profil sur son nom exact.');
    const raw = JSON.parse(await file.text());
    const checked = validateClientProfileForDossier(raw, lastReport.dossierName);
    if (!checked.ok) throw new Error(checked.errors.join(' '));
    const stored = await chrome.storage.local.get('accountingProfiles');
    const profiles = stored.accountingProfiles || {};
    profiles[currentDossierKey] = raw;
    await chrome.storage.local.set({ accountingProfiles: profiles });
    clientProfile = checked.profile;
    renderResults();
    $('status').textContent = `Profil comptable validé chargé localement pour ${lastReport.dossierName}. Les écritures restent à valider par un collaborateur.`;
  } catch (error) {
    $('status').textContent = `Profil non chargé : ${error.message || String(error)}`;
  } finally { event.target.value = ''; }
});

$('inspect-form').addEventListener('click', async () => {
  const button = $('inspect-form'); button.disabled = true;
  $('status').textContent = 'Inspection des champs visibles de MyUnisoft…';
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !/^https:\/\/app\.myunisoft\.fr\//i.test(tab.url || '')) throw new Error('Ouvre MyUnisoft dans cet onglet.');
    await ensureReader(tab.id);
    const response = await chrome.tabs.sendMessage(tab.id, { type: 'NOVACAB_INSPECT_ACCOUNT_FORM' });
    if (!response?.ok) throw new Error(response?.error || 'Inspection impossible.');
    const data = response.data;
    await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    $('status').textContent = `${data.controls.length} champ(s) visible(s), ${data.dialogCount} fenêtre(s). Diagnostic copié. Aucun champ modifié.`;
  } catch (error) { $('status').textContent = error.message || String(error); }
  finally { button.disabled = false; }
});
