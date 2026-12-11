// Suivi Avis : pas de vérification de version à distance (le fork se met à jour à la main, depuis le dossier de l'extension).
// Interface conservée (ACUP.check) pour le volet latéral ; elle ne fait aucun appel réseau.
'use strict';
const ACUP = (() => {
  const cmp = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; };
  async function check() { return { available: false, current: chrome.runtime.getManifest().version, boutique: null }; }
  return { check, cmp, enBoutique: () => false, boutiqueDe: () => null };
})();
if (typeof self !== 'undefined') self.ACUP = ACUP;
