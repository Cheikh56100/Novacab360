# NOVACAB 360 — 0.8.70

## Refonte visuelle Snow et intégration de NOVACAB Temps

- Portail et connexion basculés vers une interface claire : fond gris très léger, surfaces blanches, séparateurs fins, navigation compacte et accent turquoise discret.
- Socle visuel Snow commun chargé par Process, Compta, Suivi AGO, Suivi Avis et NOVACAB Temps.
- NOVACAB Temps présent dans le portail sous sa route indépendante `/temps/`, avec contrôle d’habilitation existant.
- Catalogue portail : entrée NOVACAB Facturation renommée, explicitement signalée comme non disponible tant que l’application et ses traitements ne sont pas intégrés.
- Ajout de `npm run build:all` comme alias du build unifié.

## Limites de livraison

- NOVACAB Facturation n’est pas encore une application opérationnelle dans cette version : aucune fausse route ni donnée métier simulée n’est exposée.
- La refonte visuelle est une couche commune et des ajustements ciblés ; chaque écran métier complexe reste à vérifier visuellement dans les parcours complets.
- Les migrations NOVACAB Temps sont livrées dans `supabase/migrations/` mais ne sont pas réputées appliquées à Supabase.
