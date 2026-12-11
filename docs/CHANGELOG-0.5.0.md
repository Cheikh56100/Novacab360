# NOVACAB 360 — 0.5.0

## Audit des migrations Supabase et de la sécurité

- Inventaire des 141 migrations actives Process et 35 migrations actives Compta.
- Identification de 20 migrations communes strictement identiques.
- Identification de 121 migrations spécifiques Process et 15 spécifiques Compta.
- Catalogue de 156 migrations uniques.
- Comparaison des définitions SQL et identification de six fonctions communes divergentes (dont un écart principalement de formatage).
- Scan statique des instructions RLS, politiques et fonctions SECURITY DEFINER.
- Ajout d'un diagnostic SQL en lecture seule pour contrôler l'état réel du projet Supabase.
- Documentation des risques et de la méthode de consolidation.

## Sécurité et non-régression

- Aucun script de migration n'a été exécuté.
- Aucun projet Supabase distant n'a été modifié.
- Aucun historique de migration n'a été réparé ou réécrit.
- Les migrations source restent dans les applications d'origine.
- Aucun fichier de migration n'a été fusionné dans `supabase/migrations` : l'historique distant doit être réconcilié avant de créer une chaîne canonique exécutable.

## Limites

Audit statique des archives fournies. Builds, exécution PostgreSQL, vérification des politiques effectives et tests avec comptes réels restent à effectuer.
