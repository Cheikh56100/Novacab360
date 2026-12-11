# Novacab Compta 0.6.59 — alignement du rôle Directeur de mission

- Le rôle actif « Directeur de mission » conserve l'accès à l'ensemble du portefeuille.
- Une ancienne affectation individuelle `directeurMission_id` / `directeurMission` ne donne plus accès à un dossier à un autre profil.
- La répartition des dossiers, la fiche client et les exports n'utilisent plus le champ historique directeur comme affectation du client ou comme chef de mission de substitution.
- Les colonnes historiques restent lues pour compatibilité de données, mais ne pilotent plus les permissions ou les affectations opérationnelles.
- Tests de régression ajoutés sur le filtrage d'accès et la répartition.
