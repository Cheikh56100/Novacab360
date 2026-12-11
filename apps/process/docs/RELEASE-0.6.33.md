# Novacab Process 0.6.33

## LCB-FT — questionnaire standard en 14 questions

- Le modèle standard passe de 6 à 14 questions.
- Les nouvelles questions couvrent la structure de détention, l'identification des bénéficiaires effectifs, la cohérence capital/droits de vote, les PPE, la résidence des dirigeants/bénéficiaires effectifs, l'origine des fonds, les opérations atypiques et les circuits de paiement inhabituels.
- Les réponses sensibles déclenchent des commentaires obligatoires selon les règles du modèle.
- Les rubriques et la nature des questions sont désormais conservées par la normalisation SQL.
- Les portefeuilles existants reçoivent une nouvelle version de modèle, sans écraser les versions historiques ni les questionnaires déjà ouverts ou validés.

## Migration à appliquer

`supabase/migrations/20261205_pilotage_lcbft_questionnaire_14_questions.sql`

## Vérifications locales

- `npm test` : 140 tests réussis.
- `npm run build` : non validé dans cet environnement, car l'exécutable Vite n'est pas installé (`vite: not found`).
- La migration SQL n'a pas été exécutée sur le projet Supabase du cabinet. Une vérification après application reste nécessaire.

## Étape suivante

Construire le parcours client à distance : invitation individuelle, jeton aléatoire à usage limité, expiration/révocation, accès sans exposition des données internes, formulaire de réponse, contrôle de complétude, retour des réponses dans le dossier et validation interne à quatre yeux.
