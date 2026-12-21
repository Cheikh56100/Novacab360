# NOVACAB Process — Modèle de facture de référence

## Objet
Refonte de l'aperçu et de l'impression des factures à partir des deux modèles PDF transmis. Le devis conserve sa présentation antérieure.

## Modifications
- Nouvelle composition A4 : identité de l'émetteur, destinataire, date, numéro de pièce et code client.
- Tableau de prestations avec désignation, période, quantité, prix unitaire HT, total HT et TVA.
- Ajout dans l'éditeur de facture des champs rubrique/famille et période facturée par ligne.
- Récapitulatif TVA par taux, bloc de règlement et synthèse Total HT / TVA / TTC / Net à payer.
- Bloc informations client, mentions légales et pied de page avec les informations de l'entreprise.
- Utilisation des variables du système visuel partagé NOVACAB Compta ; aucune couleur CSS en dur ajoutée.
- Enrichissement de l'instantané client avec les coordonnées disponibles, sans modification de schéma Supabase.

## Compatibilité et limites
- Les champs de coordonnées sont lus à partir des propriétés client disponibles ; les valeurs absentes restent vides ou affichent un tiret.
- Le mode de règlement est renseigné dans le champ existant « Conditions de règlement » ; aucun nouveau champ ni migration de base n'a été ajouté.
- Le rendu A4 doit encore être vérifié dans le navigateur cible et sur une impression PDF réelle.

## Vérifications
- Analyse syntaxique JSX : 0 diagnostic.
- Tests automatisés : 773 tests, 772 réussis, 0 échec, 1 ignoré.
- Compilation Vite : non exécutée, dépendances du projet non installées dans l'environnement de travail.
