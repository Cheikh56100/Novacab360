# Novacab Process 0.6.62 — intégration des dossiers existants

## Première étape de centralisation
- Le répertoire Clients Novacab distingue désormais les dossiers actifs des dossiers inactifs, transférés ou archivés.
- Les compteurs affichent les volumes actifs, archivés et le total des dossiers accessibles.
- La recherche s'applique à la vue choisie.
- Chaque dossier affiche son statut Novacab.
- Les dossiers existants restent liés par leur identifiant Novacab : aucun dossier comptable n'est recréé et aucune donnée des tables partagées `clients`, `team` ou `portefeuilles` n'est modifiée.
- Les procédures opérationnelles restent réservées aux dossiers actifs selon les règles déjà en place.

## Limites de cette première étape
- La création automatique d'un nouveau dossier Novacab depuis Novacab Process n'est pas activée : elle nécessite encore de vérifier le code de création du logiciel Novacab et ses contraintes d'écriture.
- La synchronisation bidirectionnelle des affectations n'est pas activée.
- Aucun statut de LCB-FT ou de lettre de mission n'est présumé validé pour les dossiers historiques.

## Contrôles
- Tests automatisés : 240/240 réussis.
- Syntaxe JSX de `src/main.jsx` vérifiée.
- Build Vite non exécuté : le binaire `vite` n’est pas installé dans l’environnement de préparation.
- Aucun changement de schéma Supabase.
