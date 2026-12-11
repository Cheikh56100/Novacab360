# Novacab Process 0.6.198 — Dossier permanent, EBICS et intégrations

- À la conversion d'un prospect en nouveau dossier, ouverture directe de la checklist documentaire du dossier permanent uniquement.
- La checklist permanente reprend les pièces déjà gérées : Kbis, statuts, CNI dirigeants, CNI associés, notes d'entrée, acceptation de mission, lettre de mission à jour et fiche client.
- Regroupement de l'inventaire des équipements et des départs collaborateurs sous « Gestion des collaborateurs », avec deux onglets.
- Renommage de « Reprises de dossiers & fin de mission » en « Cycle de vie des dossiers ».
- Refonte visuelle de l'écran EBICS et de son espace de gestion des banques.
- Création de l'espace « Connexions API » pour MyUnisoft, Quadra/Cegid, JeDéclare, Yousign, Pennylane et autres API.
- Ajout de la migration `20270107_process_api_integrations.sql`. Les clés et secrets ne sont jamais stockés dans la table de configuration.
