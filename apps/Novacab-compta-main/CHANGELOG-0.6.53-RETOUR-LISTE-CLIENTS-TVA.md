# Novacab Compta 0.6.53 — rétablissement de la liste des dossiers TVA

## Analyse
La grille supprimait explicitement tous les dossiers dont le régime TVA n'était pas reconnu par `normalizeVatRegime`, au moyen d'un `.filter()` limité à CA3, CA12 et Franchise. Lorsque la valeur enregistrée était absente, stockée sous une variante historique ou que le profil partagé n'avait pas été chargé, le dossier disparaissait entièrement de la grille. C'est pourquoi le tableau affichait zéro dossier malgré des dossiers clients présents.

## Correction
- Suppression du filtrage qui excluait les dossiers actifs sans régime reconnu.
- Tous les dossiers actifs accessibles sont désormais affichés dans la grille TVA.
- Les douze colonnes mensuelles restent présentes pour chaque dossier.
- Pour un dossier sans régime reconnu ou non soumis à TVA, les cellules mensuelles affichent un tiret : aucune déclaration n'est inventée.
- Le régime peut être renseigné directement dans la colonne Régime.
- Ajout d'un filtre « Régime à renseigner ».
- Le jour d'exigibilité reste vide tant que le régime n'est pas configuré.
- Chargement complémentaire systématique des profils partagés manquants, même si une première requête a retourné seulement une partie des profils.

## Vérifications
- 164 tests automatisés réussis.
- Archive ZIP vérifiée.
- Compilation Vite complète non exécutée dans cet environnement.
- Aucune migration SQL nécessaire.
