# NOVACAB 360 — 0.8.169

## Entrée en mission — lettre de mission et signature
- Ajout des métadonnées d'archivage PDF (chemin privé, empreinte SHA-256, date d'archivage) sur les versions de lettres de mission.
- Création du bucket privé `ldm-engagement-archives` et politiques de lecture/écriture limitées au portefeuille.
- Déploiement de `ldm-engagement-pdf` : fige une version brouillon, génère un PDF côté serveur, calcule son empreinte et archive le document sans écrasement.
- Raccordement du constructeur de lettre de mission à l'archivage PDF et à l'ouverture du document archivé.
- Raccordement de l'action d'envoi à `ldm-yousign-create`.
- Renforcement du contrôle LCB-FT côté serveur : dossier `validated`, dernier instantané complet à 100 %, diligences traitées et vérifications toutes validées.
- Protection contre une seconde demande de signature pour une lettre déjà envoyée ou signée.

## Limites / intervention humaine
- Aucun envoi réel n'a été exécuté pendant la livraison.
- Le secret `YOUSIGN_API_KEY` doit être fourni par le cabinet dans les secrets Supabase avant utilisation réelle.
- La validation LCB-FT reste une décision humaine du cabinet ; le logiciel ne la fabrique pas.
- Le build Vite n'a pas pu être exécuté dans l'environnement de livraison (dépendance `vite` absente après expiration de l'installation). Les tests Node du module Entrée en mission passent : 22/22.
