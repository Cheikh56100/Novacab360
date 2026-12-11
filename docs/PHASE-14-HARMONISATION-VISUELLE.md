# NOVACAB 360 — Phase 14 : harmonisation visuelle Process / Compta

**Version : 0.8.25**

## Objectif

Faire de l'identité visuelle de NOVACAB Process la référence commune des écrans Process et Compta, sans fusionner leurs interfaces métier.

## Réalisation

- Création de `packages/ui/src/novacab-visual-system.css` comme socle visuel partagé.
- Conservation de la palette Process : bleu ardoise `#242b43` / `#3e4b74`, fond `#f6f7f9`, surfaces blanches, DM Sans et Manrope.
- Ajout de tokens pour les couleurs, surfaces, bordures, rayons et ombres.
- Harmonisation non structurelle des surfaces, actions principales, champs, états de focus, onglets et tableaux.
- Import du socle commun en dernier dans les points d'entrée Process et Compta.
- Conservation des feuilles de style et des composants spécifiques à chaque application ; aucune logique métier, permission, route ou donnée n'est modifiée.
- Ajout de deux tests ciblés vérifiant la palette et le chargement du socle dans les deux applications.

## Validation

- Tests CORE : 82 réussis.
- Tests Process : 772 réussis, 1 ignoré volontairement.
- Tests Compta : 324 réussis.
- Tests Portail : 5 réussis.
- Tests UI : 2 réussis.
- Total : 1 185 réussis, 1 ignoré, 0 échec.

Les tests Node ont été exécutés. Les builds Vite Process et Compta n'ont pas été exécutés dans cet environnement car les dépendances Vite ne sont pas installées. Une validation visuelle dans le navigateur reste nécessaire sur la préproduction.

## Suite recommandée

Procéder par familles d'écrans : navigation et en-têtes, tableaux/répertoires, formulaires et fiches détaillées, tableaux de bord, fenêtres et notifications. Chaque famille doit faire l'objet d'une vérification visuelle et fonctionnelle avant généralisation.
