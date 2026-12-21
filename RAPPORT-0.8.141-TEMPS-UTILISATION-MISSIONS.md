# NOVACAB 360 0.8.141 — Temps productif et suivi par mission

## Évolutions
- Le calcul de rentabilité conserve désormais les temps client et les temps internes issus des semaines personnellement validées.
- Ajout des indicateurs de temps total validé, temps client facturable, temps interne et taux d'utilisation (temps facturable / temps total validé).
- Ventilation des temps internes par catégorie : administration, réunion, formation, prospection, organisation, communication, développement et autre.
- Ajout d'une lecture du temps validé par mission, avec séparation facturable / non facturable et visibilité des saisies sans mission précise.
- Les activités internes restent exclues du calcul de marge client.
- Aucun budget d'heures par mission n'a été inventé : le modèle de données actuellement présent dans le dépôt ne fournit pas de champ de budget horaire exploitable. Ce sujet nécessite une définition métier et une migration dédiée.

## Vérifications
- `npm run test:process` : 780 réussis, 0 échec, 1 ignoré.
- Tests ciblés adaptateur et calculs de temps : 5 réussis.
- Transpilation JSX du panneau de rentabilité : réussie.
- Build Vite complet non exécuté dans cet environnement.
- Aucune migration Supabase ajoutée dans cette version.
