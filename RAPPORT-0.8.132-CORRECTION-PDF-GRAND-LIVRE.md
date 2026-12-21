# NOVACAB Facturation 0.8.132 — Correction des exports PDF et grand livre

## Corrections
- Remplacement de l'export PDF groupé simplifié par un rendu A4 structuré reprenant les données réelles de chaque facture : identité émetteur enregistrée sur le document, logo, destinataire et adresse, référence, dates, lignes, quantités, prix, TVA, totaux, conditions, mentions légales et pied de page.
- Calculs d'export des lignes tolèrent les totaux source conservés par les imports historiques.
- Ajout d'un véritable état Grand livre client imprimable/téléchargeable en PDF, avec période, mouvements débit/crédit, solde progressif et totaux.
- Le PDF groupé ouvre la boîte de dialogue d'impression du navigateur : choisir « Enregistrer au format PDF ».

## Vérifications
- `npm run test:facturation` : 39 tests réussis, 0 échec.
- Archive ZIP contrôlée.
- Build Vite non exécuté : `node_modules`/Vite absents de l'environnement.
- Aucune migration Supabase nécessaire.
