# @novacab/ui

Socle visuel partagé de NOVACAB 360.

## Identité

Le système reprend volontairement les codes de NOVACAB Process : bleu ardoise `#242b43` / `#3e4b74`, fonds gris clair `#f6f7f9`, surfaces blanches, typographies DM Sans et Manrope.

## Feuille de style

`src/novacab-visual-system.css` est importée en dernier dans les points d'entrée Process et Compta. Elle fournit des tokens communs et des ajustements non structurels pour les surfaces, actions, champs, onglets, tableaux et focus clavier.

Les mises en page, composants métier, règles d'accès et styles propres à chaque application restent dans leurs applications respectives. Toute mutualisation plus profonde doit être faite composant par composant avec tests visuels et fonctionnels.
