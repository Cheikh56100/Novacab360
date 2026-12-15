# Novacab Compta 0.6.38 — Suivi fiscal unifié

## Périmètre

- TVA conservée avec son workflow annuel par mois.
- Suppression de l'interface « Échéances & déclarations », « Travaux par dossier » et « Nouvelle obligation » de l'espace TVA & Fiscalité.
- Ajout de quatre espaces de suivi en tableau : IS, IR, CFE et CVAE.
- Toutes les grilles affichent le nom du client et son SIREN, sans le nom du collaborateur sous le client.

## IS

- Montant annuel, déclaration et date, paiement et date.
- Montant de référence N-1 pour proposer les quatre acomptes.
- Proposition automatique d'un quart de la base de référence, montants modifiables individuellement.
- Activation/désactivation des acomptes par dossier.

## IR

- Dossiers suivis selon leur applicabilité IR.
- Montant, paiement et date.
- Dividendes perçus et montant.
- Trois états de déclaration : à déclarer par le cabinet, gérant informé, déclaration effectuée, avec date associée.

## CFE

- Mensualisation activable/désactivable.
- Montant, réception de l'avis et date, paiement et date.
- Acompte de juin optionnel, avec montant, déclaration et paiement.

## CVAE

- Chiffre d'affaires HT, valeur ajoutée, montant estimé.
- Déclaration 1330 et état de liquidation 1329-DEF.
- Deux acomptes, proposés à partir de la CVAE de référence N-1 et modifiables.
- Solde et paiement.

## Synchronisation fiche client

Les données de suivi sont conservées dans `clients.data.fiscaliteSuivi` et répliquées dans `pilotage_client_profiles.legal.fiscal_tracking`. La fiche client expose un onglet Fiscalité permettant de consulter et modifier les mêmes informations. Les paramètres fiscaux (régime, imposition, catégorie, TVA et régime du bilan) sont synchronisés entre les deux représentations.

Aucune migration SQL n'est requise : les données utilisent les colonnes JSONB `clients.data` et `pilotage_client_profiles.legal` déjà existantes.

## Présentation

- Grille TVA compacte : les douze mois sont visibles sans défilement horizontal sur écran de bureau ; les paramètres du dossier sont intégrés à la première colonne.
- Affichage adaptatif des mois en grille sur les écrans plus étroits.
- Tableaux IS, IR, CFE et CVAE adaptés à la largeur disponible.

## Vérifications

- 142 tests automatisés réussis.
- Vérification syntaxique JSX/JavaScript : aucune erreur.
- Le build Vite complet n'a pas pu être lancé, les dépendances npm n'étant pas présentes dans l'environnement et le cache hors ligne étant incomplet.
