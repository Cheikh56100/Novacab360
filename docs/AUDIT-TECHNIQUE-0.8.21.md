# Audit technique NOVACAB 360 — version 0.8.21

Date : 11 décembre 2026. Audit du code livré, sans écriture sur Supabase.

## 1. État de la comparaison Process / Compta

`npm run audit:shared` recense 875 fichiers Process, 582 fichiers Compta, 165 chemins communs, 108 identiques et 57 divergents.

La comparaison par empreinte identifie des différences, pas automatiquement des défauts. Les écarts de packaging, tests, shell, styles, menus et fonctions propres à chaque espace sont conservés. Les écarts métiers doivent être évalués au regard du périmètre produit avant mutualisation.

## 2. Corrections métier confirmées

- AGE / AGO : moteur partagé dans `@novacab/annual-filings` depuis la 0.8.19, pour éviter une différence entre date locale et date UTC.
- EBICS Compta : le chargement exige un portefeuille et filtre explicitement `portefeuille_id` depuis la 0.8.20.
- Dates métier : la 0.8.21 remplace les extractions directes du jour UTC par `toLocalDateOnly()` dans les champs et calculs de dates métier concernés des deux applications. Sont notamment couverts les profils clients, fins de mission, lettres de mission, fiscalité, social, transitions, procédures, bilans, révision, budgets et problématiques. Les horodatages techniques demeurent en UTC.

## 3. Différences fonctionnelles à conserver ou arbitrer

- Import Infogreffe : parcours d'import et de rapprochement exposé dans Process ; Compta consomme les règles et données AGE/AGO partagées sans recevoir automatiquement l'interface d'import.
- Prospects : Process expose `billing_mode` dans le parcours de création ; Compta conserve volontairement son contrat historique sans exposer ce champ.
- EBICS : Process expose le suivi nominatif des signatures de mandat et ses indicateurs ; Compta conserve actuellement une vue EBICS plus synthétique. Décider si cette capacité doit être commune avant toute copie du parcours d'édition et des RPC d'événements.
- Finance : Process passe par le dépôt partagé de facturation ; Compta conserve une lecture explicitement filtrée par portefeuille. Vérifier l'équivalence des champs et règles de visibilité avant refactorisation.
- Les différences de shell, styles, exports et navigation ne sont pas des candidats à la fusion automatique.

## 4. Sécurité et Supabase

Aucune requête DDL/DML, modification de policy, de fonction, d'index ou de donnée n'a été exécutée dans cette version. Les alertes Supabase de la revue précédente restent ouvertes et nécessitent une analyse dédiée, notamment les policies permissives qui se recouvrent, les optimisations RLS et les index de clés étrangères. Ne pas appliquer de révocation massive sur les fonctions `SECURITY DEFINER`.

## 5. Tests et limites

- Core : 82 réussis.
- Process : 772 réussis, 1 ignoré.
- Compta : 324 réussis.
- Total : 1 178 réussis, 1 ignoré, 0 échec.
- Les builds Vite 0.8.21 ne sont pas certifiés dans l'environnement de travail, où les dépendances de build ne sont pas installées. Les builds Windows restent à effectuer.
- La recette navigateur multi-profils et les tests fonctionnels sur données réelles restent à réaliser.
