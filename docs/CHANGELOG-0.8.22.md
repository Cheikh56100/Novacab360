# NOVACAB 360 — v0.8.22

## Portail unifié — première tranche

- Ajout de `apps/portal`, première application de portail NOVACAB 360.
- Authentification et réinitialisation de mot de passe via Supabase partagé.
- Vérification du profil actif dans `public.team`.
- Affichage des espaces Compta / Process selon le rôle (`admin`, `super_admin`).
- Raccourcis Suivi Avis et AGE/AGO vers les routes existantes de Process pour les administrateurs.
- Scripts racine `dev:portal` et `build:portal`.
- Documentation des limites de cette première tranche et des conditions nécessaires au SSO même origine.

Aucune migration ni modification distante de Supabase.

Cette version ne finalise pas encore le déploiement multi-chemins ni la centralisation serveur de la matrice des habilitations.

## Validation de la tranche

- Tests automatisés : Core 82 réussis ; Process 772 réussis, 1 ignoré ; Compta 324 réussis ; Portail 4 réussis. Total : 1 182 réussis, 1 ignoré, 0 échec.
- Vérification syntaxique JSX/JS : réussie sur le portail et les deux entrées applicatives.
- Compilation Vite du portail et des builds sous chemins : non exécutée dans l'environnement de préparation faute de dépendances installées. À valider sous Windows après `npm install`.
- Aucun changement Supabase distant.
