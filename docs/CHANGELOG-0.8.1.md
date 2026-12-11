# NOVACAB 360 — Version 0.8.1

## Facturation et budgets
- Mode Mensuel / Annuel explicitement collecté lors de la préparation du prospect Process.
- Synchronisation initiale du budget : les montants annuels HT/TTC sont conservés ; les deux totaux mensuels ne sont alimentés que pour une facturation explicitement mensuelle.
- Mode absent ou non reconnu traité comme `À confirmer`, sans mensualité présumée.
- Règle harmonisée dans Process, Compta, le cockpit financier et les exports.
- Budgets historiques : les totaux mensuels des dossiers non mensuels ont été vidés ; les montants annuels et composantes n'ont pas été modifiés.

## Sécurité / suppression
- Le flux UI de nettoyage Storage après suppression quatre yeux a été confirmé : suppression directe, mise en file en cas d'échec, puis appel de l'Edge Function. La file reste nécessaire si la reprise échoue ; pas de retry périodique configuré.

## Validation
- Process : 758/758 tests non ignorés réussis (1 ignoré).
- Compta : 319/319 tests réussis.
- CORE : 21/21 tests réussis.
- Build Vite non exécuté, dépendances npm absentes de l'environnement.
