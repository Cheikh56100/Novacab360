# Novacab Process 0.6.124 — synthèse des lettres de mission par chef de mission

## Évolution
- Ajout dans Administration > Lettres de mission d'une synthèse consolidée par cheffe / chef de mission.
- Agrégation de toutes les lettres suivies rattachées aux clients du portefeuille, tous types confondus.
- Répartition visuelle empilée par état : à envoyer, attente client + expert, attente client, attente expert et complète.
- Tableau détaillé avec volumes par état et taux de lettres complètes.
- Les responsables sont déterminés à partir du rattachement chef de mission existant sur la fiche client ; les lettres sans responsable sont classées « Non attribué ».
- Aucun changement de schéma Supabase : la synthèse est calculée à partir des données déjà présentes.

## Vérifications
- Tests automatisés : 390 réussis, 1 ignoré, 0 échec.
- Compilation Vite non exécutée : les dépendances du projet ne sont pas installées dans l'environnement de préparation.
