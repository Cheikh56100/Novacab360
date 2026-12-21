# NOVACAB 0.8.78 — Barre latérale compacte

## Périmètre
Refonte isolée de la navigation latérale sur le portail NOVACAB 360, NOVACAB Process, NOVACAB Compta et NOVACAB Temps.

## Comportement
- Rail compact d'icônes au repos sur ordinateur.
- Panneau de navigation complet au survol ou au focus clavier.
- Les libellés, regroupements et actions existants sont conservés.
- Les règles mobiles existantes sont conservées : tiroir sur Process/Compta et navigation mobile dédiée sur les autres espaces.
- Aucun changement de route, permission, requête Supabase, schéma ou donnée métier.

## Limites du lot
Suivi AGO, Suivi Avis et Facturation conservent leurs en-têtes/navigation actuels : ils ne disposent pas du même composant de barre latérale dans la version de référence. Leur harmonisation nécessite une conception spécifique qui ne doit pas créer de rubriques fictives.

## Validation
Builds et tests à exécuter avant toute proposition d'intégration. Cette archive reste distincte de la version principale 0.8.77.
