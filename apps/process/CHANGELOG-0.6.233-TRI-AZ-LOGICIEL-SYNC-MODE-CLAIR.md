# Novacab Process 0.6.233

- Standardise le tri alphabétique A→Z des listes de clients, avec comparaison française insensible à la casse et tri naturel.
- Ajoute le logiciel comptable au référentiel chargé depuis `clients.data.logiciel` et l'affiche dans le répertoire Clients Novacab.
- Ajoute la recherche par logiciel comptable et la mise à jour en temps réel des modifications provenant de Novacab Compta.
- Après modification du logiciel dans la fiche client Process, recharge le référentiel partagé pour actualiser immédiatement la liste.
- Maintient le mode clair unique et retire la feuille de styles sombre devenue inutile.
- Aucun changement de schéma ou de données Supabase.
- Vérification : 562 tests réussis, 0 échec, 1 test ignoré.
