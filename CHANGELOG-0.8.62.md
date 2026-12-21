# NOVACAB 360 — 0.8.62

## Sécurisation des abonnements et gestion des licences

- Les cabinets peuvent lire leur propre abonnement ; seul le Super Admin peut créer, modifier ou supprimer un enregistrement d’abonnement.
- Le centre Super Admin présente le statut d’abonnement et les licences logicielles par cabinet dans un même écran.
- Les licences sont modifiables uniquement pour les logiciels actifs dont le cycle de vie est `available`. Les logiciels en préparation, à venir ou retirés restent non activables.
- Les échéances passées sont signalées à titre informatif ; aucun statut n’est changé automatiquement.
- Aucun paiement ni appel Stripe n’est déclenché.

## Migration Supabase

`20261216222024_novacab_subscription_mutations_superadmin_only_20261216.sql`

Migration appliquée au projet Supabase central.
