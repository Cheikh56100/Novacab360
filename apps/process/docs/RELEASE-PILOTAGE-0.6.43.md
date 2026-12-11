# Novacab Process — version 0.6.43

## Phase 5 : tableaux de bord et rapports de pilotage

- Ajout d'une rubrique **Tableau de pilotage** dans la navigation principale.
- Indicateurs : volume de procédures, dossiers actifs, retards, blocages, clôtures et avancement moyen.
- Indicateurs complémentaires : taux de clôture et délai moyen de clôture, calculé uniquement sur les procédures terminées avec dates disponibles.
- Filtres par période de création, statut, catégorie et collaborateur.
- Répartitions par statut, catégorie et responsable.
- Liste des dossiers nécessitant une attention (retards, blocages, priorités haute/urgente).
- Export CSV compatible Excel (UTF-8 avec BOM et séparateur point-virgule).
- Rapport imprimable depuis le navigateur, avec possibilité d'enregistrement PDF.

## Sécurité et périmètre

- Lecture via le client Supabase de l'application ; les politiques RLS existantes restent appliquées.
- Aucun accès service-role, aucune modification des tables partagées `clients`, `team` ou `portefeuilles`.
- Aucune migration SQL requise pour cette phase.
- Les chiffres portent uniquement sur les procédures visibles par la session connectée et le périmètre des filtres.

## Vérifications

- `node --test` : 192 tests réussis.
- Compilation Vite : non vérifiée, l'installation des dépendances (`npm ci`) a dépassé le délai disponible.
- Aucun test d'intégration sur une instance Supabase réelle n'a été exécuté.
