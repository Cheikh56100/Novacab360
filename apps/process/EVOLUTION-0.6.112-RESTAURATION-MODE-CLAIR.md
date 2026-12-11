# Correctif 0.6.112 — Restauration exacte du mode clair historique

## Objectif
Le mode clair doit retrouver exactement la feuille de styles d'origine de la version 0.6.103, avant les ajouts de l'identité Dark Premium. Le mode sombre reste disponible et conserve les améliorations 0.6.104 à 0.6.110.

## Mise en œuvre
- `src/styles.css` reprend à l'identique la feuille de styles de référence 0.6.103, avec uniquement le style neutre du sélecteur de thème ajouté.
- Les styles Dark Premium sont isolés dans `src/styles-dark.css`.
- `src/main.jsx` injecte cette feuille uniquement lorsque le mode sombre est sélectionné et la retire au retour en mode clair.
- Le mode clair reste le mode par défaut si aucune préférence n'est enregistrée.
- Le choix de thème reste mémorisé localement.
- Aucun changement métier ou Supabase.

## Référence
Archive de référence utilisée : `Novacab-Process-0.6.103-PLAN-ANNUEL-REVALORISATION.zip`.
