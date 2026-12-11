# Évolution 0.6.95 — Fiche client, AGE / AGO et départ collaborateur

## Fiche client
- Ajout d'un export Excel `.xlsx` avec identité visuelle, titres de sections, cellules différenciées, largeurs adaptées et volets figés.
- Refonte du Word : page d'ouverture, titres de sections colorés, tableaux à deux colonnes, typographie harmonisée et pied de document.
- Refonte du PDF : bandeaux de section, alternance des lignes, hiérarchie visuelle et pagination.
- Les 9 rubriques et les informations de connaissance client existantes sont conservées.

## AGE / AGO
- Tous les dossiers sont repliés à l'ouverture de l'écran.
- Le bandeau de chaque dossier reste cliquable pour déployer/replier individuellement le détail.
- Les indicateurs et filtres globaux restent accessibles.

## Départ collaborateur
- Nouvel espace réservé aux profils de gestion habilités.
- Sélection d'un collaborateur actif et chargement automatique des éléments qui lui sont attribués dans l'inventaire.
- Contrôle individuel du statut, de la date et de l'état au retour, avec observations.
- Les changements sont historisés dans le journal d'inventaire.
- La validation finale est bloquée si un élément reste « À restituer » ou « À vérifier ».
- Un élément déclaré manquant doit comporter une explication ; un élément restitué doit comporter une date et un état de retour.
- Le dossier de départ peut être enregistré en préparation avant sa clôture.
- Si aucun équipement n’est inventorié, le responsable doit le confirmer explicitement.
- Une validation côté base de données empêche également toute clôture incomplète et rend un départ clôturé non modifiable.
- La validation archive un instantané de l'inventaire et la décision du responsable sans supprimer l'historique des remises.

## Activation
Appliquer après la migration de la version 0.6.94 :
`supabase/migrations/20261118_pilotage_collaborator_inventory_departures.sql`

Puis déployer la version 0.6.95.
