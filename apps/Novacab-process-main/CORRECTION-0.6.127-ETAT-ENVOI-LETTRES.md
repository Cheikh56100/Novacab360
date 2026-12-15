# Novacab Process 0.6.127 — correction du statut des lettres de mission

## Correction
- Une cellule vide dans la colonne « Lettre envoyée ? » lors d'un import Excel est désormais enregistrée comme `NULL` (état non renseigné).
- Seule une valeur explicitement « Non » compte dans « À envoyer ».
- Un état d'envoi inconnu apparaît dans un compteur et filtre « À vérifier ».
- Les synthèses par cheffe/chef de mission et les exports Excel distinguent « À vérifier » de « À envoyer ».
- Une action permet de confirmer explicitement « non envoyé » pour les lignes à vérifier.

## Migration base de données
Appliquer `supabase/migrations/20270103_pilotage_engagement_letters_unknown_sent_state.sql`.
Elle rend la colonne `sent` nullable tout en conservant son défaut `false` pour les nouvelles lettres créées manuellement.

## Limite de reprise des données déjà présentes
Les enregistrements importés par une version antérieure ont pu être enregistrés avec `sent = false` alors que la cellule Excel source était vide. La base ne conserve pas l'information permettant de distinguer ces lignes d'une lettre réellement non envoyée. Il faut donc vérifier/reclasser ces anciennes lignes concernées dans l'interface ; cette version ne les modifie pas automatiquement pour éviter de changer à tort des statuts explicitement saisis.
