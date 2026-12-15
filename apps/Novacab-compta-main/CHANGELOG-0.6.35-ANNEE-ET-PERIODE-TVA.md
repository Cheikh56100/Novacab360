# Novacab Compta 0.6.35 — Rattachement annuel des mois de TVA

## Correction
- Chaque déclaration CA3 est rattachée à l'année de sa période déclarée, et non à l'année de sa date d'exigibilité ou de son dépôt.
- Une déclaration de décembre N exigible en janvier N+1 reste affichée en décembre N.
- Une déclaration de janvier N exigible en février N reste affichée en janvier N.
- Une CA12 déposée en mai N+1 reste rattachée à l'exercice N et apparaît dans la colonne de mai de cet exercice.
- Les anciens statuts `tvaMois` non indexés par année ne sont plus recopiés sur tous les exercices. Seuls les statuts explicitement indexés par année peuvent être repris.
- Les en-têtes des mois affichent désormais l'année sélectionnée.

## Vérifications
- 5 tests ciblés sur le rattachement exercice/mois et les statuts historiques.
- 129 tests automatisés réussis.
- Le build Vite n'a pas pu être exécuté dans cet environnement car la commande `vite` n'est pas installée dans les dépendances locales.

Aucune migration SQL n'est nécessaire : cette correction concerne le classement et l'affichage des déclarations existantes dans la grille.
