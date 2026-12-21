# OFX Bridge — harmonisation NOVACAB 360

## Inclus
- Harmonisation visuelle de l'écran de connexion : fond clair, champs lisibles, boutons bleu NOVACAB et accents turquoise.
- Harmonisation de l'espace intérieur : navigation bleu nuit, surfaces blanches, tableaux clairs et actions bleues.
- Ajout d'un aperçu comptable en partie double sous les transactions, alimenté par les mouvements réellement détectés dans l'écran.
- Chaque mouvement est présenté sur deux lignes avec date, journal BQ, libellé, débit et crédit.

## Limite importante de l'aperçu comptable
Le compte bancaire 512000 et le compte d'attente 471000 sont des comptes provisoires d'illustration. Ils ne constituent pas une imputation comptable certifiée. La validation finale est volontairement absente : il faudra connecter le plan comptable du dossier, les règles d'affectation et les contrôles d'équilibre avant d'autoriser une validation.

## Préservation
Le moteur Python, le parsing PDF, l'OCR, l'authentification Supabase, l'export OFX et l'export Excel d'origine sont conservés. Aucun appel de migration Supabase n'a été effectué.

## Vérifications effectuées
- Syntaxe JavaScript vérifiée avec `node --check`.
- Structure de l'archive vérifiée après création.
- Le rendu dans Edge et les parcours réels de connexion/import/export doivent encore être testés sur le poste local.
