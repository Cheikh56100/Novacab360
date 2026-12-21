# Rapport de vérification — 0.8.123

## Corrections
Comparaison avec les captures de facture réelle et NOVACAB :
- L'ancien import conservait le code d'activité (`ABO1`, `ECBI`, `ECHM`) dans le texte de désignation et affichait une catégorie technique (`ABO · 2026/12 · 1. LDM`).
- Désormais le code est retiré du texte visible, la famille métier est affichée (`Expertise comptable`, `Abonnements & Services`) et le titre de famille n'est répété qu'une fois par groupe.
- Les lignes sont réordonnées selon les familles visibles sur le modèle fourni.
- Le taux calculé de 19,99 % dû à l'arrondi du montant de TVA est affiché 20,00 % ; les totaux d'origine importés restent inchangés.

## Nettoyage temporaire
Le bouton ne supprime que les factures du portefeuille courant qui portent `source_system = myunisoft_excel` et dont le client snapshot est DAVIDSEN. La suppression exige la saisie de `DAVIDSEN`. Il ne touche pas aux factures saisies manuellement ni aux factures MyUnisoft d'autres clients. Aucun nettoyage n'est exécuté automatiquement.

## Tests
- 25 tests Node : réussis.
- Transpilation JSX de BillingPage.jsx et MyUnisoftExcelImportPanel.jsx : réussie.
- Build Vite non exécuté dans cet environnement.
- Aucune migration Supabase nécessaire.
