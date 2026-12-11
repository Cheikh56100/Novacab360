# Novacab Process 0.6.171 — Cockpit indicateurs avancés

## Évolutions
- Ajout des filtres d’exercice, CDM, collaborateur et statut de dossier dans le cockpit des indicateurs.
- Rapprochement du budget annuel HT avec les factures émises HT et les règlements enregistrés TTC.
- Projection annuelle indicative à partir du rythme de facturation constaté.
- Comparaison N / N-1 lorsque les budgets de l’exercice précédent existent réellement dans la base.
- Identification des nouveaux budgets et des budgets absents par rapport à N-1.
- Concentration du portefeuille : Top 10 et nombre de dossiers représentant 80 % du budget.
- Charge par collaborateur : nombre de dossiers, budget moyen par dossier et médiane budgétaire.
- Alertes de qualité : budgets manquants, affectations manquantes, budgets anciens, incohérences HT/TTC et montants atypiques par rapport à la médiane.
- Conservation des données et workflows existants ; aucune migration Supabase n’est requise.

## Précisions de lecture
- Les factures brouillon et annulées sont exclues des montants facturés.
- Le montant encaissé reprend `paid_amount` des factures de l’exercice. La source existante ne fournit pas ici le détail daté de chaque paiement : ce montant ne doit donc pas être interprété comme un encaissement bancaire sur une période calendaire précise.
- La projection annuelle est une extrapolation linéaire du facturé depuis le début de l’exercice, pas une prévision contractuelle.
- La comparaison N/N-1 n’est affichée que si un historique de budget existe pour les dossiers du périmètre. Aucun historique n’est reconstitué artificiellement.
- La charge est exprimée en nombre de dossiers ; les heures réellement consommées ne sont pas disponibles dans les données utilisées.
- Les analyses par secteur, forme juridique et type de mission, ainsi que l’échéancier réel de facturation, restent à développer à partir de données structurées fiables.

## Vérifications
- Tests automatisés : 430 réussis, 1 ignoré, 0 échec.
- Vérification syntaxique JSX du composant modifié : réussie.
- Build Vite non exécuté : les dépendances n’ont pas pu être installées dans l’environnement de travail.
