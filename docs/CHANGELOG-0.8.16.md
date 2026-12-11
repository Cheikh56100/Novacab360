# NOVACAB 360 — Version 0.8.16

## Suivi Avis — exploitation et alertes

- Interface raccordée à la persistance Supabase existante via la RPC d'import idempotente.
- Ouverture d'une fiche dossier avec le détail des avis fiscaux, créances, AMR et actions à suivre.
- Filtres combinables : recherche, année fiscale, CFE / taxe foncière, impayés, urgences et dossiers non rapprochés.
- Alerte temps réel lors de l'arrivée d'un nouvel import par un autre utilisateur du même portefeuille.
- Seule la table de métadonnées `novacab_tax_notice_imports` est publiée dans `supabase_realtime`. Les avis détaillés ne sont pas publiés.
- Les politiques RLS et les droits SQL de la migration de persistance sont conservés : lecture authenticated sous RLS, écriture exclusivement par RPC, aucun droit anon.

## Migration distante

Migration appliquée : `novacab_suivi_avis_realtime_metadata`.
Vérification distante : `novacab_tax_notice_imports` présent dans `supabase_realtime`; `novacab_tax_notice_records` absent de cette publication; RLS activée sur les deux tables; RPC exécutable par `authenticated` uniquement.

## Tests

- CORE : 74 réussis, 0 échec.
- Process : 772 réussis, 0 échec, 1 ignoré.
- Compta : 320 réussis, 0 échec.
- Total : 1 166 réussis, 0 échec, 1 ignoré.
- Vérification syntaxique JSX ciblée : réussie.
- Build Vite non exécuté : les dépendances applicatives ne sont pas installées dans cet environnement.
- Recette interactive avec plusieurs comptes réels de profils différents : reste à faire ; les policies RLS et les privilèges ont été vérifiés directement dans Supabase.
