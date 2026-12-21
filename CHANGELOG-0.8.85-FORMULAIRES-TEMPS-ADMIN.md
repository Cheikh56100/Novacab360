# NOVACAB 0.8.85 — Formulaires Temps et administration

## Périmètre
- NOVACAB Temps : amélioration visuelle des formulaires de saisie des temps et de déclaration d’absence, champs plus confortables, focus clavier visible et modale mobile en panneau inférieur.
- OFX Bridge : champs, listes, zones de texte, focus clavier et cases à cocher harmonisés avec une surface claire et un accent turquoise discret.
- Portail NOVACAB : formulaire d’invitation collaborateur structuré en grille responsive, libellés et champs plus lisibles, action principale mieux accessible.

## Garanties
- Modifications CSS uniquement dans les deux applications.
- Aucun changement des validations, des règles métier, des appels Supabase, des permissions ou des données.
- Les autres formulaires d’administration ne sont pas impactés par les règles ciblées `.platform-invite-form`.
- OFX Bridge est livré sous forme de bundle statique dans le portail ; seuls les styles des contrôles de saisie ont été ajustés, sans toucher au moteur OFX ni au JavaScript compilé.

## Vérifications
- Tests unitaires de NOVACAB Temps : à exécuter.
- Tests du portail : à exécuter.
- Builds Vite : non exécutés (dépendances absentes du dossier de travail).
- Contrôle syntaxique des CSS et comparaison des fichiers modifiés : effectués à la préparation de l’archive.
