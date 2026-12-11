# Novacab Process 0.6.64 — ouverture interne et création native du dossier Novacab

## Nouveautés
- Le cycle commercial du prospect est désormais distinct de la décision interne d'ouverture.
- Ajout des données nécessaires à la création native d'un dossier Novacab : dates de création et de clôture du premier exercice, SIREN/SIRET, coordonnées, logiciel initial et affectations.
- Chargement sécurisé des collaborateurs actifs du portefeuille pour les affectations expert, chef de mission, collaborateur comptable et assistant.
- Demande d'ouverture par un membre actif, puis approbation par un rôle autorisé dans les réglages du portefeuille (`ldm_settings.approver_roles`).
- Contrôle à quatre yeux respecté selon `allow_self_approval`.
- Création de `public.clients` et liaison du prospect effectuées dans une seule fonction SQL transactionnelle.
- Protection contre les doubles créations par verrouillage du prospect, liaison `converted_client_id` et index unique sur `data.novacabProcessProspectId`.
- Les champs de décision et de conversion ne peuvent pas être modifiés directement par le navigateur.
- Actualisation du référentiel Novacab après création.
- Les dossiers déjà existants dans Novacab restent lus par le bridge et ne sont pas recréés.

## Règles métier
- La signature de la lettre de mission n'est pas requise pour créer le dossier.
- La validation LCB-FT n'est pas requise pour créer le dossier.
- Le statut commercial du prospect ne remplace pas la décision interne.
- Le nouveau dossier est créé actif dans son portefeuille, avec l'identifiant du prospect Process dans `data.novacabProcessProspectId`.
- Le directeur de mission n'est pas renseigné automatiquement dans cette première version ; les affectations opérationnelles sont expert, chef de mission, collaborateur et assistant.

## Migration Supabase
Fichier : `supabase/migrations/20261222_pilotage_client_opening.sql`.

À exécuter manuellement dans le SQL Editor du projet Supabase partagé. La migration ajoute des colonnes à `ldm_prospects`, ajuste ses politiques et privilèges, crée des fonctions RPC sécurisées et des index d'unicité. Elle ne met à jour ni ne supprime aucun dossier existant dans `public.clients`.

Ne pas utiliser la fonctionnalité d'ouverture avant application réussie de cette migration.

## Vérifications
- 247 tests automatisés réussis.
- Syntaxe JSX vérifiée sur `ProspectsPage.jsx`, `LettersPage.jsx` et `main.jsx`.
- Syntaxe JavaScript vérifiée sur `ldmApi.js`.
- Build Vite non exécuté : le binaire `vite` n'est pas installé dans l'environnement de vérification.
- La migration SQL n'a pas été exécutée sur la base réelle ; elle doit être appliquée et validée avant les tests fonctionnels.
