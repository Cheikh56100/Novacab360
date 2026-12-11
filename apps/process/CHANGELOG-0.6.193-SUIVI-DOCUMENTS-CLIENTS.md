# Novacab Process 0.6.193 — Suivi documents clients

## Évolutions
- Renommage de la passerelle en **Suivi documents clients** dans le menu, le fil d'Ariane et la fiche client.
- Refonte visuelle de l'écran : hiérarchie plus claire, espace client mieux structuré, recherche et liste plus lisibles, cartes et contrôles modernisés.
- Extractions cabinet, chef de mission, collaborateur et client présentées sous forme de matrice : clients en lignes, éléments de contrôle en colonnes.
- PDF paysage A3 avec code couleur : vert = Conforme, gris = Non applicable, orange = En cours, rouge = À compléter.
- Excel avec onglet de synthèse et matrice client, filtres et couleurs automatiques sur les cellules de statut.
- Les dossiers des extractions sont triés par chef de mission puis par client.

## Données et migration
- Aucune nouvelle table ni modification de schéma : la migration 0.6.192 reste compatible et doit être conservée telle quelle.
- Aucune double validation CDM n'est ajoutée ; l'auteur et la date de chaque mise à jour restent tracés.

## Vérifications
- 467 tests réussis, 1 test ignoré, 0 échec (`node --test`).
- Contrôle syntaxique TypeScript/JSX effectué sur les fichiers modifiés.
- Compilation Vite non vérifiée : l'installation des dépendances a expiré dans l'environnement de préparation.
