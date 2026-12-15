# Novacab Compta 0.6.140 — sécurisation de la synchronisation

- Écritures de dossier en patch JSONB avec contrôle de version optimiste.
- Conflit explicite si le dossier a été modifié depuis son chargement.
- Fusion récursive du profil partagé ; `null` supprime une clé et les tableaux sont remplacés en bloc.
- Contrôles serveur de portefeuille, d’accès au dossier et de modification des champs sensibles.
- Les mises à jour de la fiche client et des modules Compta passent par la RPC versionnée.

La migration SQL commune doit être appliquée avant le déploiement de cette version.
