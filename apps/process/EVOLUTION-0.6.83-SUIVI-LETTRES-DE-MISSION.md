# Évolution 0.6.83 — Suivi des lettres de mission (fin des devis et lettres dans l'application)

## Objectif
Les devis et les lettres de mission sont établis dans le logiciel du cabinet. Novacab Process ne les rédige plus ni ne les chiffre : il permet de **créer le client** et de **suivre l'état de chaque lettre**.

## Ce qui change
- **Création de clients** (ex-« Prospects & offres ») : identification, préparation de l'ouverture du dossier Novacab, affectation de l'équipe, décision interne d'ouverture (inchangée : demande → validation → création, règle des quatre yeux). Retrait du questionnaire de découverte tarifaire, de la sélection des prestations, du calcul d'honoraires, du devis imprimable et du statut commercial « offre envoyée / acceptée / lettre signée ».
- **Lettres de mission** (passerelle métier) : vue d'ensemble du portefeuille, un dossier par ligne, une colonne par type de lettre (Comptabilité · Facturation électronique · Prestations exceptionnelles · Autres). Filtres : à envoyer, en attente du client, en attente de l'expert, complètes, sans lettre comptabilité. Clic sur une ligne pour modifier.
- **Suivi par lettre** : trois cases datées — *envoyée au client*, *signée par le client*, *signée par l'expert* — plus une note et un historique horodaté. Types : Comptabilité, Facturation électronique, Prestations exceptionnelles (plusieurs possibles, avec objet), Social / paie, Juridique, Autre.
- Le suivi est consultable et modifiable à trois endroits : à la création du client (avant l'ouverture du dossier), dans l'onglet **Lettres de mission** de la fiche client, et dans la vue d'ensemble. Quand le dossier Novacab est créé, les lettres suivies sur le prospect sont rattachées automatiquement au nouveau client.
- **Paramètres** : réduits aux règles de validation (rôles habilités, quatre yeux). Barème, modèles de lettres et identité visuelle sont retirés.

## Règles de cohérence
- Le client ne peut signer qu'une lettre envoyée : cocher « signée par le client » coche « envoyée » ; décocher « envoyée » annule la signature du client (contrainte également posée en base).
- La signature de l'expert est indépendante de l'envoi (l'expert signe souvent avant l'envoi).
- Une lettre n'existe dans le suivi que si on l'y ajoute : l'absence de lettre « Comptabilité » est signalée en rouge sur les clients.

## Migration à appliquer
`supabase/migrations/20261227_pilotage_engagement_letters_tracking.sql` (nouvelle table `pilotage_engagement_letters`, RLS par portefeuille, historique, rattachement prospect → client). **Aucune table existante n'est supprimée ni modifiée** : `missions`, `mission_pricing_lines`, `pricing_items`, `ldm_templates`, `ldm_prospects` (colonnes commerciales) et leurs données restent en base ; l'application ne les lit plus (sauf `ldm_prospects` pour les dossiers en préparation et `ldm_settings` pour les règles de validation).

## Code
- Supprimé : `src/ldm/` (lettres, barème, modèles, devis, Yousign côté interface). Les fonctions Edge `yousign-create` / `yousign-sync` ne sont plus appelées par l'interface.
- Ajouté : `src/engagement/` (logique, API, panneau, vue d'ensemble), `src/clients/ClientCreationPage.jsx`, `src/clients/clientCreationApi.js`, `src/approvalSettings.js`, `src/SettingsPage.jsx`.
- Le module Facturation (masqué) lit encore `ldm_prospects.quote_snapshot` : sans effet, les anciens devis restent lisibles.

## Vérifications
- Tests automatisés : 298 réussis (ajout de `tests/engagement-letters.test.js` ; retrait de `tests/ldm.test.js`, devenu sans objet).
- Build Vite : réussi.
- Migration SQL : syntaxe PostgreSQL validée par analyse ; **non rejouée sur une base Supabase** — à appliquer d'abord sur un environnement de test.
