# NOVACAB 360 — 0.8.116 — Autonomie de NOVACAB Facturation

## Changements
- Les écrans Devis & factures et Encaissements sont désormais copiés dans `apps/novacab-facturation`.
- Facturation utilise son propre client Supabase, construit avec `@novacab/database`.
- Le chargement du profil, des habilitations et des clients est porté par `apps/novacab-facturation/src/novacabReference.js`.
- L’accès logiciel continue d’utiliser le slug technique historique `encaissement`.
- Les packages communs NOVACAB restent mutualisés ; aucune dépendance directe aux sources Process ou Compta ne subsiste dans l’application Facturation.
- Ajout de tests d’isolation propres à Facturation.

## Hors périmètre
- Aucune migration Supabase appliquée.
- Aucune donnée ni politique RLS modifiée.
- Aucune branche créée.
- La génération PDF/Factur-X et le circuit de validation restent à développer/fiabiliser dans les étapes suivantes.
