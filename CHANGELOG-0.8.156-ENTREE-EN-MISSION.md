# NOVACAB 360 — 0.8.156 — Entrée en mission

## Nouveau logiciel indépendant
- Ajout de `NOVACAB Entrée en mission` dans le portail, avec route `/entree-mission/` et habilitations cabinet / collaborateur.
- Ajout d'une application autonome dans `apps/novacab-entree-mission`, partageant l'authentification et le projet Supabase NOVACAB 360.
- Vue portefeuille prospects, création de prospect, fiche prospect, suivi des lettres de mission, ouverture LCB-FT et questionnaire réutilisé depuis Process.
- Gestion des justificatifs prospects via le bucket privé `ldm-prospect-documents`, avec confirmation de téléversement et liens signés temporaires.
- Demande d'ouverture et conversion vers client via les RPC existantes, sans dupliquer les règles métier.

## Sécurité et intégration
- L'application vérifie les habilitations logicielles avant affichage des données.
- Les règles RLS et RPC Supabase restent l'autorité d'accès.
- Les documents restent rattachés au prospect d'origine après conversion.
- Le build unifié publie l'application sous `/entree-mission/`.

## Limites de cette première livraison
- Les écrans de connaissance client, vigilance avancée, diligences et opérations sensibles prospect doivent encore être complétés dans le nouveau logiciel.
- Les fonctions LCB-FT existantes de Process sont réutilisées uniquement là où le périmètre prospect est compatible.
