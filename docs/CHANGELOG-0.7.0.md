# Changelog — NOVACAB 360 0.7.0

## Ajouts
- Inventaire RLS table par table sur les migrations Process et Compta.
- Inventaire policy par policy avec commande, rôle cible, USING, WITH CHECK et source.
- Analyse des policies générées dynamiquement pour les encaissements et le moteur de procédures.
- Signalement des lectures globales des POP et accusés, des accès confidentiels LCB-FT, des tables plateforme sans accès direct, du bypass historique `super_admin` et de l’absence de preuve RLS pour les tables de tâches préexistantes.
- Contrôles requis avant toute migration corrective sur le Supabase distant.

## Validation
- `npm run test:core` : 21 tests réussis, 0 échec.
- Aucun SQL exécuté sur la base distante ; aucune policy ni donnée de production modifiée.
