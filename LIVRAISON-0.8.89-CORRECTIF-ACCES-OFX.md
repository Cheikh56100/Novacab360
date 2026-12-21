# NOVACAB 360 — Correctif d’accès OFX Bridge (0.8.89)

## Correction
- Le contrôle d’accès OFX Bridge ne quittait plus le script pour les comptes `super_admin` avant de charger le module : le compte était reconnu, mais le JavaScript de l’application n’était jamais injecté.
- Le contrôle est maintenant structuré pour que les super-administrateurs passent directement à l’étape de chargement de l’application.
- Pour les autres profils, les contrôles d’habilitation cabinet et de dérogation individuelle restent obligatoires et inchangés.

## Vérifications effectuées
- Syntaxe JavaScript du garde d’accès vérifiée avec `node --check`.
- La logique de contrôle d’habilitation non-super-admin est conservée.
- Aucun droit Supabase distant n’a été modifié.
- Aucun déploiement n’a été effectué.

## Limite
Le lancement réel dans le navigateur et la connexion au projet Supabase doivent encore être vérifiés sur le poste local.
