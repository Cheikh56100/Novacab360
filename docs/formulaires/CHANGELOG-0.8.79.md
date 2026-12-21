# NOVACAB 0.8.79 — Harmonisation des formulaires

## Modifications
- Ajout de `packages/ui/src/novacab-form-system.css`, couche commune et additive.
- Chargement du socle par NOVACAB Process, Compta, portail 360, Temps, Suivi Avis, Suivi AGO et Facturation.
- Uniformisation des hauteurs, bordures, libellés, focus clavier, états désactivés et espaces des contrôles existants identifiés.
- Ajout d'utilitaires réutilisables pour les nouveaux formulaires : sections, grille responsive, aides, erreurs et actions.
- Passage automatique à une colonne sur les petits écrans.

## Préservation
Aucune logique métier, route, permission, requête Supabase, validation JavaScript ou schéma de données n'a été modifié. Les styles restent dépendants des variables de marque déjà présentes dans chaque application.

## Limites
- OFX Bridge est livré uniquement sous forme de bundle compilé dans cette archive ; son formulaire n'a pas été modifié.
- Cette première intégration est une harmonisation CSS additive. Les restructurations de formulaires métier longs (étapes, regroupements et réordonnancement de champs) seront traitées formulaire par formulaire après tests visuels et fonctionnels.
