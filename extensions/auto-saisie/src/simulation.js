import { buildBankFlows } from './flow-engine.js';
import { analyzeFlow } from './decision-engine.js';
import { demoProfile, fixtures } from '../tests/fixtures/accounting-flows.js';

const select = document.getElementById('fixture-select');
const result = document.getElementById('result');
const labels = {
  supplier: 'Achat fournisseur', bank_fee: 'Frais bancaires', social: 'Prélèvement social', tax: 'Impôt / TVA',
  transfer: 'Virement fournisseur', cheque: 'Chèque', check_remittance: 'Remise de chèques', cash_deposit: 'Versement espèces',
  unknown: 'Opération inconnue', human_comment_contradiction: 'Commentaire contradictoire'
};

for (const fixture of fixtures) {
  const option = document.createElement('option');
  option.value = fixture.id;
  option.textContent = labels[fixture.id] || fixture.id;
  select.append(option);
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function render() {
  const fixture = fixtures.find(item => item.id === select.value) || fixtures[0];
  const { lines, ...context } = fixture;
  const flow = { ...buildBankFlows(lines)[0], ...context };
  const decision = analyzeFlow(flow, demoProfile);
  const bankLabel = flow.bankLine?.label || flow.bankLabel || '';
  const amount = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format((flow.debitCents || 0) / 100);
  result.innerHTML = `
    <div class="grid">
      <section class="panel">
        <div class="heading"><h2>Flux bancaire</h2><span class="badge ${escapeHtml(flow.status)}">${escapeHtml(flow.status === 'ready_for_analysis' ? 'Paire contrôlée' : 'Bloqué par contrôle')}</span></div>
        <div class="field"><span>Identité composite</span><strong>${escapeHtml(flow.flowId)} · ${escapeHtml(flow.identityConfidence)}</strong></div>
        <div class="field"><span>Libellé bancaire</span><strong>${escapeHtml(bankLabel)}</strong></div>
        <div class="field"><span>Montant</span><strong>${escapeHtml(amount)}</strong></div>
        <div class="field"><span>Équilibre</span><strong>${escapeHtml((flow.debitCents / 100).toFixed(2))} € débit / ${escapeHtml((flow.creditCents / 100).toFixed(2))} € crédit</strong></div>
        <div class="field"><span>Commentaire d’import</span><strong>${escapeHtml(flow.importComment || 'Aucun détecté')}</strong></div>
        <div class="field"><span>Commentaire humain</span><strong>${escapeHtml(flow.humanComment || 'Aucun détecté')}</strong></div>
        <div class="field"><span>Références</span><strong>${escapeHtml(flow.metadata.references.join(' · ') || 'Aucune détectée')}</strong></div>
        <div class="field"><span>Codes interbancaires</span><strong>${escapeHtml(flow.metadata.interbankCodes.join(' · ') || 'Aucun détecté')}</strong></div>
        <div class="field"><span>Pièces</span><strong>${escapeHtml(flow.metadata.attachments.map(x => x.name || x.fileName || 'Pièce jointe').join(' · ') || 'Aucune pièce détectée')}</strong></div>
      </section>
      <section class="panel decision">
        <div class="heading"><h2>Décision du moteur</h2><span class="badge ${escapeHtml(decision.status)}">${escapeHtml(decision.status)}</span></div>
        <div class="field"><span>Nature identifiée</span><strong>${escapeHtml(decision.operationType)}</strong></div>
        <div class="field"><span>Fournisseur candidat</span><strong>${escapeHtml(decision.supplierCandidate || 'Non identifié')}</strong></div>
        <div class="field"><span>Compte actuel</span><strong>${escapeHtml(decision.currentAccount || '—')}</strong></div>
        <div class="field"><span>Compte proposé</span><strong>${escapeHtml(decision.proposedAccount || 'Aucune proposition')}</strong></div>
        <div class="field"><span>Confiance</span><strong>${escapeHtml(decision.confidenceLabel)} · ${Math.round(decision.confidence * 100)} %</strong></div>
        <div class="field"><span>Justification</span><strong>${escapeHtml(decision.explanation)}</strong></div>
        <div class="field"><span>Action humaine attendue</span><strong>${escapeHtml(decision.actionRequired)}</strong></div>
        <div class="field"><span>Alertes</span><strong class="alerts">${escapeHtml([...flow.alerts, ...decision.alerts].join(' · ') || 'Aucune')}</strong></div>
      </section>
    </div>
    <section class="panel"><h2>Lignes associées (${flow.lines.length})</h2>
      <table class="lines"><thead><tr><th>Date</th><th>Journal / pièce</th><th>Compte</th><th>Libellé</th><th>Débit</th><th>Crédit</th></tr></thead>
      <tbody>${flow.lines.map(line => `<tr><td>${escapeHtml(line.date)}</td><td>${escapeHtml(`${line.journal || ''} / ${line.piece || ''}`)}</td><td>${escapeHtml(line.account)}</td><td>${escapeHtml(line.label)}</td><td>${escapeHtml(line.debit || '—')}</td><td>${escapeHtml(line.credit || '—')}</td></tr>`).join('')}</tbody></table>
    </section>
    <section class="panel"><h2>Trace explicative</h2><pre class="evidence">${escapeHtml(JSON.stringify({ operation: decision.operationType, rule: decision.rule || null, evidence: decision.evidence, alerts: [...flow.alerts, ...decision.alerts] }, null, 2))}</pre>
      <p class="disclaimer">Simulation déterministe sur données fictives. « Proposition » signifie une suggestion à contrôler ; le moteur n’applique jamais de compte et ne valide jamais une écriture.</p>
    </section>`;
}

select.addEventListener('change', render);
render();
