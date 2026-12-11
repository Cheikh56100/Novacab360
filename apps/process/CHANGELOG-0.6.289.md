# Novacab Process 0.6.289 — Activité principale et complétude

- Normalisation des réponses de l’API publique Recherche d’entreprises pour distinguer le code APE du libellé d’activité.
- Lecture des libellés officiels présents dans les variantes de réponses (unité légale, siège, NAF rév.2 et NAF 2025).
- Le code APE seul n’est plus affiché comme description d’activité.
- La complétude de la fiche prend désormais en compte les principaux champs d’identification, fiscaux, d’exercice, d’activité, de classification et de relation client.
- Le pourcentage est recalculé immédiatement à chaque modification de l’état de la fiche, puis actualisé dans la liste après enregistrement.
- Aucune migration Supabase n’est nécessaire.
