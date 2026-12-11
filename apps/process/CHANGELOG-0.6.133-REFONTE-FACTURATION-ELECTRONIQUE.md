# Novacab Process 0.6.133 — Refonte Facturation électronique

- Le cadre « Facturation électronique » porte désormais ce titre seul, sans préfixe « Lettres de mission ».
- Le suivi FE est indépendant de l’envoi et de la signature de la lettre de mission. Un dossier dont le diagnostic, le choix de PA et l’inscription annuaire sont réalisés est comptabilisé comme pris en compte même sans lettre.
- Le choix de plateforme effectué par le client est immédiatement compté dans « Plateforme choisie » et clairement signalé dans la liste.
- Les filtres, la synthèse par CDM et les rapports FE portent sur l’avancement du dispositif, pas sur le statut de la lettre.
- Les indicateurs FE sont simplifiés autour du diagnostic, du logiciel, de la PA, du choix client, de l’inscription annuaire et de l’OPCO.
- Les PDF n’affichent plus le nom de l’utilisateur connecté : mention fixe « Édition Novacab Process ».
- Les en-têtes PDF disposent d’un bandeau bleu-vert contrasté et les indicateurs d’une présentation harmonisée.
- Aucun changement de schéma Supabase requis.

Tests : 402 réussis, 0 échec, 1 ignoré. Compilation Vite non vérifiée : dépendances npm indisponibles dans l’environnement.
