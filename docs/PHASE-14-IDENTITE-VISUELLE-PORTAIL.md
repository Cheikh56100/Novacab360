# Phase 14 — Identité visuelle du portail NOVACAB 360

Version : 0.8.24

## Décision graphique

Le portail reprend les codes visuels de NOVACAB Process :
- encre / bleu ardoise `#242b43` pour la marque ;
- bleu ardoise `#3e4b74` pour les actions principales ;
- fonds neutres `#f6f7f9`, surfaces blanches et bordures gris doux ;
- accents pastel par module (bleu, violet, cyan, ambre), cohérents avec les icônes de Process.

## Modifications

- Harmonisation du bandeau, de la marque, des titres, boutons, fonds et états de focus.
- Cartes de modules retravaillées : bordures, reliefs, espacements et survols plus subtils.
- Modules non autorisés conservés visibles et lisibles, sans opacité globale trompeuse ; accès désactivé inchangé.
- Écran de connexion aligné sur la palette de Process.
- Texte d'état des modules verrouillés simplifié.

## Périmètre de non-régression

Aucune modification de l'authentification Supabase, de la résolution des rôles, des habilitations, des routes ou des règles d'accès. Le masquage/désactivation visuelle ne remplace pas les contrôles d'accès des applications et du serveur.
