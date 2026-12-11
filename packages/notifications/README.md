# @novacab/notifications

Composants et styles communs de notifications et de POP partagées.

## Extraits dans la version 0.3.0

- `NotificationsPopover` : consultation, lecture individuelle et lecture globale, rafraîchissement Realtime ;
- `PopsCenter` : publication, édition par l'auteur, accusés de lecture et masquage persistant ;
- feuilles de style associées.

Les façades historiques dans `apps/process/src` et `apps/compta/src` sont conservées afin de ne pas imposer une réécriture immédiate de tous les imports. Les règles RLS et migrations Supabase restent dans les applications jusqu'à la consolidation du plan de migration commun.
