# NOVACAB 360 — 0.8.187

## Suivi Avis — en-tête en blanc
- Cause : `.notice-app .notice-top *{color:var(--text-2)!important}` et la règle des boutons de Suivi Avis écrasaient l'en-tête commun (texte grisé, champ de recherche blanc).
- Correction : ces deux règles ne s'appliquent plus à l'en-tête commun (`:not(.nova-suite-header)`). Le texte, les icônes, « Espace sécurisé » et le champ de recherche suivent maintenant le même style que Compta et Process.

## Portail — menu latéral plus lisible
- Libellés des logiciels et « Accueil » : bleu nuit foncé (#0F2F4F) et gras (700) ; titres de section plus foncés ; entrée active en 800 ; flèches plus contrastées ; taille 13,5 px quand le menu est déplié (inchangé en mode icônes).

## Validation
- Portail 52/52. Rendu visuel non vérifié (pas de build Vite ici).
