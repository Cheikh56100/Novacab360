# Évolution 0.6.89 — Rapprochement du suivi des bilans avec le référentiel Novacab

## Principe retenu
- Le portefeuille de sociétés provient des fiches `public.clients` déjà présentes dans Novacab.
- Une fiche de suivi est liée à une société existante par `client_id` et `portefeuille_id`.
- Le classeur Excel n'est plus un import de sociétés : il sert uniquement à compléter les fiches de suivi après rapprochement.
- Aucun dossier n'est créé lorsqu'une correspondance est absente ou incertaine.

## Règles de rapprochement
1. Numéro de dossier Novacab, lorsqu'il existe dans les deux sources.
2. Numéro de compte, lorsqu'il existe dans les deux sources (le classeur fourni en renseigne 405/405).
3. Raison sociale strictement identique, à condition qu'elle corresponde à une seule société Novacab.
4. Homonymes, doublons de lignes Excel et absences de correspondance : arbitrage manuel dans l'aperçu.

Le classeur fourni contient 405 lignes : la colonne N° DOSSIER est vide sur les 405 lignes ; la colonne N° COMPTE est renseignée sur les 405 lignes. Le SIREN n'est pas utilisé car aucune colonne SIREN n'est présente.

## Préservation des données
- Les lignes de suivi déjà rattachées à une fiche Novacab ne sont pas remplacées lors du rattachement initial.
- Les données Excel ne complètent que les champs vides ; les valeurs saisies manuellement dans Novacab Process sont conservées.
- Les exercices historiques déjà enregistrés sont transférés vers la fiche Novacab correspondante uniquement si la raison sociale est strictement identique ; un exercice cible existant est conservé.
- Les lignes Excel non rapprochées restent dans l'aperçu et ne sont jamais créées comme sociétés.

## Accès
- Les collaborateurs consultent en lecture seule.
- Les administrateurs peuvent rapprocher le classeur, modifier les responsables et compléter les exercices.
- Les règles de lecture sont liées au périmètre de dossiers accessible via la RLS de `public.clients`.

## Migration à appliquer
`supabase/migrations/20261117223000_suivi_bilans_rattachement_novacab.sql`

Cette migration ajoute le lien `client_id`, rattache les fiches existantes et ajuste les politiques de lecture. Elle est additive et rejouable.
