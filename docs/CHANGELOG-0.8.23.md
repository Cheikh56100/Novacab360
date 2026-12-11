# NOVACAB 360 v0.8.23 — déploiement unifié et parcours d'authentification

- Ajout d'une commande `build:unified` pour compiler le portail, Process et Compta avec leurs bases de chemin respectives puis assembler les trois sorties dans un seul `dist/`.
- Ajout d'une configuration Netlify racine pour publier un site unique et de règles de repli SPA par application.
- Le portail gère la définition d'un nouveau mot de passe après un lien `PASSWORD_RECOVERY`.
- Le portail reprend le parcours d'activation des invitations de plateforme : mise à jour du mot de passe, puis appel de la RPC d'activation uniquement pour ces invitations.
- Le profil collaborateur est rechargé après l'activation.
- Tests du helper de détection des parcours de mot de passe ajoutés.
- Aucun changement de schéma, migration ou écriture Supabase distante.

La compilation unifiée et le déploiement Netlify doivent être vérifiés après installation des dépendances. La compilation des trois applications de la version précédente v0.8.22 a été validée sur Windows par l'utilisateur.
