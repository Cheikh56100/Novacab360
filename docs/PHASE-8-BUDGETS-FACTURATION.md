# NOVACAB 360 — Facturation annuelle et synchronisation initiale des budgets

## Règle fonctionnelle

- **Mensuel** : les totaux mensuels sont calculés et affichés ; les montants annuels restent conservés.
- **Annuel** : les deux totaux mensuels (`total_monthly_ht` et `total_accounting_monthly_ht`) ne sont pas renseignés/affichés ; les totaux annuels HT et TTC restent calculés et visibles.
- **À confirmer** : aucun total mensuel n'est présumé. Le mode doit être choisi avant d'enregistrer un budget dans Novacab Compta.
- Les prix unitaires et composantes de prestations restent disponibles pour le calcul annuel. Bilan et AG/AGO restent indépendants dans le modèle versionné.

## Correction du parcours d'ouverture Process

- Ajout de `ldm_prospects.billing_mode`, limité à `Mensuel` ou `Annuel` (NULL reste possible tant que le mode n'est pas renseigné).
- Le formulaire d'ouverture demande le mode si des montants de prestations sont saisis.
- `pilotage_sync_initial_client_budget(uuid)` reprend le mode saisi au prospect ; il ne force plus `Mensuel`.
- Le calcul annuel conserve les règles existantes : paie = nombre mensuel de bulletins × prix unitaire × 12 ; comptabilité mensuelle × 12 ; bilan et AG annuels séparés ; TVA selon le taux de facturation saisi.
- Les budgets déjà présents ne sont pas recréés ni recalculés automatiquement par la RPC (conflit existant traité sans écrasement).

Migration source : `apps/process/supabase/migrations/20261210_novacab360_initial_budget_billing_mode.sql`.
Migration exécutée sur le projet Supabase lié sous le nom `novacab360_initial_budget_billing_mode_20261210`.

## Correction des données déjà enregistrées

- 78 budgets `Annuel` : aucun des deux totaux mensuels n'est désormais renseigné.
- 194 budgets `Mensuel` : les totaux mensuels restent disponibles lorsqu'ils sont renseignés.
- 4 budgets dont le mode était inconnu, absent ou non standard sont normalisés en `À confirmer` ; leurs totaux mensuels sont vides.
- Les montants annuels HT/TTC et les composantes tarifaires n'ont pas été recalculés ni écrasés par cette correction. Un budget annuel historique sans montant annuel reste à compléter.

## Interfaces corrigées

- Process et Compta : le helper de présentation n'expose les totaux mensuels que si le mode est explicitement `Mensuel`.
- Les exports Excel/PDF n'incluent pas les montants mensuels des budgets annuels ou à confirmer dans les colonnes de totalisation.
- Le cockpit financier Process calcule le budget mensuel uniquement à partir des dossiers facturés mensuellement ; il n'utilise plus `budget annuel / 12` pour tous les dossiers.
- La saisie budgétaire Compta ne présume plus le mode mensuel lorsqu'il est inconnu ; le choix du mode est obligatoire avant enregistrement.

## Vérifications

- Test SQL transactionnel de la RPC sur scénarios Mensuel et Annuel : calcul annuel identique, totaux mensuels présents uniquement pour Mensuel. Les enregistrements temporaires du test ont été supprimés.
- Process : 758 tests réussis, 0 échec, 1 test ignoré.
- Compta : 319 tests réussis, 0 échec.
- CORE : 21 tests réussis, 0 échec.
- Tests ciblés budget et ouverture : 17/17 Process ; 11/11 Compta.
- Les builds Vite complets n'ont pas été exécutés : les dépendances npm ne sont pas installées dans cet environnement.

## Nettoyage Storage des suppressions quatre yeux

Le code source actuel contient déjà le raccordement UI : après la suppression SQL, l'interface tente la suppression Storage directe ; en cas d'échec, elle enregistre les chemins dans la file et invoque `client-storage-cleanup`. La fonction est active en version 1 avec vérification JWT activée. Si cette reprise échoue également, les éléments restent dans la file de service ; aucun ordonnanceur de nouvelle tentative périodique n'est configuré dans cette livraison.


## Modèle versionné des prestations — vérification complémentaire 0.8.11

Le modèle versionné repose sur cinq prestations distinctes : comptabilité, BOX, paie, bilan et AG/AGO. La paie est calculée selon le nombre mensuel de bulletins multiplié par le prix unitaire HT. Bilan et AG/AGO restent des lignes autonomes, sans ventilation inventée du champ historique agrégé.

Pour les indicateurs historiques, le sous-total « Total comptabilité avec AGO inclus » comprend comptabilité + BOX + bilan + AG/AGO ; le détail conserve les quatre lignes distinctes. Le total mensuel des prestations inclut en plus la paie. Cette présentation n'est calculée/affichée que pour un mode de facturation explicitement Mensuel.

Les montants des prestations versionnées sont calculés côté serveur sur l'exercice civil, au prorata du nombre réel de jours d'activité (année bissextile comprise). Les versions antérieures et les événements de modification restent conservés. Une prestation ne peut être modifiée ou désactivée sans date d'effet.
