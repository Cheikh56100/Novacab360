# Installation — POP partagées

1. Sauvegarder la version en production.
2. Appliquer une seule fois le script `supabase/migrations/20261203_novacab_pops_partagees.sql` sur le projet Supabase commun à Novacab Process et Novacab Compta.
3. Déployer la version Process et la version Compta fournies.
4. Se connecter avec un compte authentifié, ouvrir le bouton POP, publier un message de test et confirmer sa prise de connaissance depuis un second compte.

La migration crée les tables `novacab_pops` et `novacab_pop_acknowledgements`, active la RLS et autorise la lecture partagée aux utilisateurs authentifiés. La publication est liée à l'auteur ; la prise de connaissance est enregistrée par utilisateur.
