# Novacab Process 0.6.119 — Refonte du pilotage EBICS

- Les dossiers avec le motif `client_refusal` sont classés « Refus client » et exclus du reste à équiper ainsi que du dénominateur du taux d’équipement.
- Le taux d’équipement est calculé sur les dossiers hors refus client.
- « En cours » devient un sous-ensemble du « Reste à équiper » ; la synthèse CDM ne le comptabilise plus comme une colonne additive.
- Les procédures bancaires au statut `blocked` sont libellées « Rejet banque » ; elles restent dans le reste à équiper et disposent d’une section détaillée dédiée dans le PDF et d’un onglet Excel.
- Le rapport PDF EBICS sépare les dossiers en cours, ceux à lancer, les refus client, les dossiers équipés et le suivi des rejets bancaires.
- Ajout d’un classeur Excel cabinet complet avec six onglets : Synthèse, En cours, À équiper, Refus client, Équipés et Rejets bancaires.
- Aucun changement de schéma Supabase : la refonte réutilise les motifs et statuts existants.
