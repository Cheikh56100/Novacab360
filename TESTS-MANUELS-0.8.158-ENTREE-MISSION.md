# Recette manuelle — NOVACAB Entrée en mission 0.8.158

Cette recette complète les tests automatisés. Elle nécessite une session NOVACAB authentifiée et un environnement de préproduction ou un prospect de test autorisé.

## Préparation technique

1. Depuis la racine du monorepo, exécuter `npm ci` avec un accès fonctionnel au registre npm.
2. Exécuter `npm run build:entree-mission`.
3. Déployer uniquement en préproduction, puis ouvrir `/entree-mission/` avec un compte collaborateur actif autorisé sur le logiciel.

## Parcours prospect

1. Créer un prospect de test et ouvrir son onglet LCB-FT.
2. Créer un dossier LCB-FT, ouvrir le parcours et enregistrer les informations de connaissance du prospect.
3. Ajouter un bénéficiaire effectif, vérifier les contrôles de saisie, puis enregistrer.
4. Renseigner une décision de vigilance avec motivation et justification pour chaque facteur sélectionné ; enregistrer et vérifier qu'une version apparaît dans l'historique.
5. Compléter puis valider le questionnaire LCB-FT. Ouvrir l'évaluation des risques, enregistrer une évaluation, puis vérifier qu'elle référence le questionnaire validé.
6. Créer, modifier et compléter une diligence. Tester un titre de moins de 3 caractères : l'interface doit bloquer l'enregistrement.
7. Créer et modifier un événement sensible. Tester une description de moins de 3 caractères : l'interface doit bloquer l'enregistrement.
8. Créer un instantané de connaissance et vérifier qu'une nouvelle version apparaît.

## Documents et confidentialité

1. Déposer un PDF de test de moins de 15 Mo. Vérifier le statut `uploaded`, puis ouvrir le document via son URL signée temporaire.
2. Vérifier qu'un collaborateur non habilité ne voit pas le suivi confidentiel et que l'appel direct à la RPC est refusé.
3. Avec un rôle `expert`, `associe`, `admin` ou `super_admin` actif, créer puis modifier une fiche de suivi confidentiel.

## Conversion

1. Convertir le prospect de test en dossier client par le workflow d'ouverture normal.
2. Vérifier que les enregistrements LCB-FT sont rattachés au dossier client (prospect_id nul, client_id renseigné) et restent consultables dans NOVACAB Process.
3. Vérifier que l'application Entrée en mission propose l'ouverture de NOVACAB Process pour le dossier LCB-FT converti, sans proposer d'écriture dans l'ancien espace prospect.

## Limites de validation à ce stade

- Les tests automatisés ne remplacent pas une recette avec une session utilisateur réelle.
- Aucun document réel n'a été téléversé dans Storage pendant cette vérification.
- Le build Vite n'a pas pu être exécuté : l'installation précédente a expiré et le mode npm hors ligne échoue car l'archive Vite n'est pas présente dans le cache local.
- Les avertissements Supabase préexistants (notamment protection contre les mots de passe compromis désactivée et fonctions `SECURITY DEFINER` exposées aux utilisateurs authentifiés) restent à traiter dans un chantier de sécurité global. Ils n'ont pas été modifiés ici, afin de ne pas révoquer en bloc des RPC métier utilisées par les applications.
