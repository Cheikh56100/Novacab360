# NOVACAB 360 — 0.8.158

## Entrée en mission / LCB-FT
- Les dossiers LCB-FT convertis en dossiers clients sont maintenant dirigés vers NOVACAB Process, au lieu d'ouvrir l'espace de saisie prospect qui ne peut plus les modifier après transfert.
- Ajout de la modification d'une fiche de suivi confidentiel déjà créée (la RPC serveur contrôle toujours l'habilitation et le périmètre du dossier).
- Renforcement des validations côté interface sur le titre des diligences (minimum 3 caractères) et la description des opérations sensibles (3 à 5 000 caractères), conformément aux contraintes PostgreSQL.

## Vérifications
- Contrôle des signatures et des définitions SQL des RPC de vigilance et de suivi confidentiel sur le projet Supabase.
- Vérification des contraintes, des politiques RLS et des politiques Storage du périmètre LCB-FT prospect.
- Les tests automatisés et la vérification JSX sont exécutés avant publication de l'archive.
