# Novacab Process 0.6.290 — Sécurisation du libellé d’activité APE

- Le code NAF / APE reste enregistré séparément du libellé d’activité.
- Lorsqu’un libellé officiel est fourni par la source publique, il alimente la proposition « Activité principale ».
- Si seul le code est disponible, la fiche affiche « Libellé à vérifier » au lieu d’inventer une activité.
- La mention provisoire « Libellé à vérifier » ne valide pas artificiellement la complétude du dossier.
- Les saisies manuelles existantes restent prioritaires ; toute différence avec la source est présentée comme un conflit à confirmer explicitement.
- Le pourcentage de complétude reste calculé depuis l’état courant de la fiche et est actualisé après enregistrement / rafraîchissement.
- Aucune migration Supabase n’est requise.
