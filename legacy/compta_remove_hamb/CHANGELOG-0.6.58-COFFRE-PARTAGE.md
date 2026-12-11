# Coffre-fort partagé — Novacab 0.6.58

- Ajout du coffre-fort partagé entre Novacab Compta et Novacab Process via le même projet Supabase.
- Stockage chiffré côté serveur des plateformes, identifiants, URL et notes.
- Suppression du champ mot de passe dans l'interface et rejet de toute valeur de mot de passe lors des sauvegardes.
- Nettoyage des anciennes entrées lors de leur ouverture : les propriétés password, motDePasse et secret sont retirées puis rechiffrées.
- Import préparé de 192 accès regroupés par SIREN, sans colonne mot de passe ni réponses aux questions secrètes.
- Import idempotent par dossier grâce à un événement d'audit dédié.

Voir `INSTALLATION-COFFRE-PARTAGE-IMPORT.md` pour le déploiement Supabase et l'import initial.
