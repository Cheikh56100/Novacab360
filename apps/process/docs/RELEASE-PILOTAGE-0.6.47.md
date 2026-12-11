# Novacab Process 0.6.47 — Phase 10

- Suivi EBICS multi-banques : une procédure distincte par banque et par client.
- Synthèse EBICS par client avec SIREN, nombre de banques actives, statut global et détail des banques.
- Cinq étapes indépendantes, responsable, pièces jointes, commentaires et historique réutilisant le moteur de procédures existant.
- Statut bancaire dédié et date d'activation modifiable par banque.
- Import initial contrôlé du tableau transmis, avec rapprochement SIREN et détection des doublons.
- Conservation de la banque supprimée de BOUCHERIE SERAS comme entrée inactive.
- Migration additive `20261216_pilotage_ebics_per_bank.sql` ; aucune table partagée Novacab n'est modifiée.

Validation locale : 207 tests réussis. Compilation Vite non vérifiée : dépendances non installées dans l'environnement de travail. Migration Supabase non exécutée.
