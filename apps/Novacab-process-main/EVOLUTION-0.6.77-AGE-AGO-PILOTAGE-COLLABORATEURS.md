# Évolution 0.6.77 — Refonte AGE / AGO et pilotage par collaborateur

## Vue AGE / AGO
- Présentation de synthèse par exercice avec taux de réalisation, AGO réalisées, AGO à faire, retards, dépôts restant à finaliser et dossiers non concernés.
- Sélecteur d’année partagé entre les indicateurs et la liste des dossiers, avec un historique visuel comparatif par année.
- Liste des procédures sous forme de fiches repliables pour faciliter la lecture et réduire la hauteur de page.
- Conservation des étapes opérationnelles, dates, informations sur les capitaux propres et notes AGE.

## Pilotage administration
- Pour les profils disposant de l'accès global au portefeuille, tableau par collaborateur.
- Compteurs AGO réalisées, à faire, en retard et dépôts à finaliser.
- Affectation au collaborateur principal du dossier, avec chef de mission puis assistant et expert comme replis.
- Une AGO n'est comptée qu'une fois, afin d'éviter le double comptage d'un dossier affecté à plusieurs intervenants.
- Répartition fondée sur les données de dossiers accessibles et le RPC `pilotage_list_portfolio_collaborators_v2`, sans clé privilégiée.

## Règles de comptage
- Une AGO est considérée réalisée dès que son statut est `tenue`.
- Le dépôt au greffe est suivi séparément : une AGO tenue peut donc être réalisée alors que son dépôt reste à finaliser.
- Les SCI restent visibles comme « Non concernée » et ne sont pas incluses dans le dénominateur.

## Vérification
- Tests unitaires ajoutés pour le comptage et la répartition par collaborateur.
- Les tests ne remplacent pas un contrôle des données réelles et des droits RLS sur Supabase.
