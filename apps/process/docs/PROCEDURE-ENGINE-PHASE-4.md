# Moteur de procédures — Phase 4 : collaboration et preuves

## Fonctionnalités livrées

- Affectation d'une procédure à un collaborateur actif du portefeuille.
- Affectation indépendante de chaque étape.
- Annuaire exposé par une fonction SQL dédiée qui ne retourne que les collaborateurs actifs du portefeuille de l'utilisateur connecté. La table `team` reste en lecture seule et n'est pas modifiée.
- Commentaires horodatés et attribués à leur auteur ; ils sont conservés comme historique.
- Pièces justificatives privées : PDF, images, documents Word/Excel et texte, 15 Mo maximum.
- Téléchargement via URL signée de courte durée ; aucun bucket public.
- Historique chronologique des créations, changements de statut, affectations, commentaires et ajouts de pièces.
- RLS sur les nouvelles tables et les objets du stockage, en cohérence avec le portefeuille de la procédure.

## Migration

Après sauvegarde et vérification du journal de migrations, appliquer uniquement si elle n'est pas déjà présente :

`20261213_pilotage_procedure_collaboration.sql`

Cette migration ajoute deux tables, une fonction RPC à portée limitée et un bucket privé. Elle ne modifie ni `clients`, ni `team`, ni `portefeuilles` et ne supprime aucune donnée.

## Vérifications à effectuer après migration

1. Connecter un collaborateur et vérifier que l'annuaire ne présente que les membres actifs de son portefeuille.
2. Affecter une procédure puis une étape à un autre collaborateur du même portefeuille.
3. Vérifier qu'un collaborateur d'un autre portefeuille ne peut ni lire la procédure ni ses commentaires/fichiers.
4. Ajouter un commentaire et vérifier sa présence dans la chronologie.
5. Ajouter un PDF ou une image de moins de 15 Mo, puis ouvrir son URL signée.
6. Vérifier qu'un utilisateur non connecté ne peut pas lire le bucket privé.

## Limites / sécurité

- Les pièces jointes sont limitées à 15 Mo et à une liste de types MIME autorisés par le bucket.
- Les commentaires sont append-only depuis l'interface (pas de modification/suppression).
- La suppression des métadonnées de pièce jointe est limitée à son déposant ; aucune action de suppression n'est exposée dans l'interface.
- Aucun test RLS en base réelle n'a été exécuté ici. Le déploiement Supabase reste à faire par le propriétaire du projet.
