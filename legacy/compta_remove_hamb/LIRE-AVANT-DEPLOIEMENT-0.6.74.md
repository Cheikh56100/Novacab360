# Déploiement Novacab Compta 0.6.75

1. Sauvegarder le projet Supabase habituellement.
2. Vérifier les dossiers historiques : cette migration ne les supprime ni ne les fusionne. Les doublons déjà présents sont conservés, mais toute nouvelle création portant le même SIREN dans le portefeuille sera bloquée.
3. Exécuter UNE SEULE FOIS sur le projet Supabase partagé la migration `supabase/migrations/20270119_novacab_siren_required_and_unique.sql`. La copie présente dans Novacab Process est identique ; ne pas exécuter deux fois.
4. Déployer ensuite le frontend Novacab Compta 0.6.75. Le module Budgets est maintenant aligné sur Novacab Process : Tableau des budgets, Exports et Indicateurs.
5. Tester un SIREN absent, un SIREN à 8 chiffres, un SIREN déjà présent dans le portefeuille et le même SIREN dans un autre portefeuille.

Aucune Edge Function n’est modifiée. La migration ajoute une fonction de recherche sécurisée et un trigger sur `public.clients`.
