# Novacab Process 0.6.280 — sécurisation des routes et version visible

- Les routes historiques masquées (`billing`, `collections`, `lcbft`, `maintien`) sont désormais redirigées vers la vue d'ensemble même lorsqu'elles sont ouvertes par URL directe ou par l'historique du navigateur.
- La route Plateforme est résolue avec le contrôle de propriétaire déjà existant.
- Les routes Gestion des collaborateurs et Applications connectées sont recontrôlées après chargement du membre, en plus du contrôle de navigation.
- La version affichée dans l'interface et les métadonnées npm est alignée sur 0.6.280.
