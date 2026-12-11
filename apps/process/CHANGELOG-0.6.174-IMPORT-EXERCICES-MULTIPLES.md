# 0.6.174 — Import multi-exercices du suivi des dépôts de bilans

- Un même client peut être rapproché plusieurs fois dans un même classeur lorsque chaque ligne concerne une année d'exercice distincte.
- Les doublons portant sur le même client et la même année restent signalés.
- Ajout de la lecture du champ `Statut exercice` (`NON SORTI`, `À SORTIR`, `EN ATTENTE`, etc.) pour importer un exercice restant sans le confondre avec un bilan terminé.
- Les exercices déjà renseignés dans Novacab restent préservés : l'import ne remplace pas un statut connu.
