# Novacab Process 0.6.225 — rôle Directeur de mission au niveau portefeuille

- Le rôle actif « Directeur de mission » donne accès à l'ensemble du portefeuille via les fonctions RLS existantes.
- Une ancienne valeur `directeurMission_id` / `directeurMission` sur une fiche client ne donne plus accès individuellement à ce dossier.
- Le contrôle des affectations, les indicateurs, les rapports et les exports ne considèrent plus le directeur de mission comme une affectation client ou comme un chef de mission de substitution.
- Les champs historiques sont conservés dans le mapping en lecture seule pour ne pas perdre les données sources ; ils ne sont plus utilisés pour les permissions ni pour les affectations opérationnelles.
- Migration additive : remplacement ciblé de `pilotage_can_access_client_data`, sans suppression de données ni de politiques RLS.
- Tests de régression ajoutés pour le refus d'accès individuel via l'ancien champ, et le maintien de l'accès complet via le rôle.
