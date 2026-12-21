# NOVACAB 360 — 0.8.65

## Abonnements et licences
- Le centre abonnements affiche désormais tous les cabinets actifs de la plateforme, y compris ceux sans ligne d'abonnement ; ceux-ci sont identifiés comme « Non configuré » sans création automatique d'offre ni de facturation.
- Les statuts proposés dans l'interface correspondent aux valeurs réellement autorisées par PostgreSQL (`trialing`, `active`, `past_due`, `cancelled`, `expired`).
- L'accès à NOVACAB Compta et NOVACAB Process dépend maintenant des licences logicielles du cabinet et des éventuelles restrictions individuelles, comme les autres logiciels du portail.
- Les applications Compta et Process vérifient également la licence côté chargement de leur référentiel : l'accès direct à leur URL ne contourne donc plus le contrôle du portail.
- Un logiciel doit être actif, disponible et doté d'une route interne pour être accordé à un cabinet. Cette règle est contrôlée dans l'interface, à la lecture des habilitations et par un trigger PostgreSQL.
- Le catalogue impose des chemins de lancement internes et refuse de déclarer disponible un logiciel sans route.

## Vérifications
- Tests du portail : 34/34 réussis.
- Migration appliquée sur Supabase central.
- Aucune ligne d'abonnement, aucun paiement et aucune licence client n'ont été créés automatiquement.
