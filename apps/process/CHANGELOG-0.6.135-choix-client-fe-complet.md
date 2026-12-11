# 0.6.135 — Choix de plateforme par le client

- Dans la synthèse FE par cheffe / chef de mission, retrait des indicateurs « À vérifier », « % signées », « Logiciel » et « PA agréée ».
- Lorsqu'une plateforme est marquée comme choisie par le client, les signatures de la lettre de mission ne sont plus attendues dans le suivi FE.
- Les contrôles d'envoi et de signatures sont masqués pour ce dossier, le reste client est à zéro et le statut devient « Complète », même si aucune lettre n'est suivie.
- Les compteurs FE « Lettre de mission non signée », « dont en cours » et « Attente cabinet » excluent ces dossiers.
- Aucun changement de schéma Supabase ni migration SQL requis.
