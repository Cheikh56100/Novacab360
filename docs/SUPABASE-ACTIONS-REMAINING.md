# Actions Supabase restantes avant production

## Contrôles effectués en lecture seule

- Le projet lié au code est actif et en bonne santé.
- Aucun problème de sévérité critique n'a été retourné par le contrôle Supabase.
- La protection des mots de passe compromis est désactivée.
- 135 fonctions `SECURITY DEFINER` sont exécutables par `authenticated`; aucune de ces fonctions n'est exécutable par `anon`. Les fonctions sensibles échantillonnées appellent des contrôles de propriétaire, de rôle ou de périmètre. Une revue complète des 135 corps reste requise.
- 11 tables ont RLS activé sans politique, mais les privilèges directs SELECT/INSERT/UPDATE/DELETE sont absents pour `anon` et `authenticated` sur ces tables.
- Les fonctions `ago-watch-scan` et `stripe-webhook` ont `verify_jwt=false`; la première contrôle un en-tête `x-ago-watch-key`, la seconde vérifie la signature Stripe. Les autres fonctions observées utilisent la vérification JWT.
- Le code source contenait une ancienne clé client par défaut qui ne correspondait pas aux clés publiques actuellement enregistrées dans le projet. Les points d'entrée actifs utilisent désormais la clé publishable active et acceptent `VITE_SUPABASE_PUBLISHABLE_KEY` en priorité.
- Aucun enregistrement de facture importée correspondant au nettoyage temporaire DAVIDSEN n'a été trouvé. Le bouton de suppression a été retiré du code local. La RPC historique reste dans la base et doit être révoquée dans une migration après le déploiement du code retirant le bouton.

## Actions à réaliser

1. Dans Supabase Dashboard, Authentication → Security and Protection / Password Security, activer la protection contre les mots de passe compromis (Leaked Password Protection). Vérifier l'impact sur les parcours d'inscription/réinitialisation en préproduction.
2. Après déploiement du code qui retire le bouton DAVIDSEN, ajouter une migration qui révoque l'exécution de `public.pilotage_delete_davidsen_test_invoices(text)` pour `authenticated` et `PUBLIC`. Ne pas modifier rétroactivement les migrations déjà appliquées.
3. Réconcilier l'historique des migrations. Le projet distant déclare 240 versions appliquées ; l'archive contient 180 préfixes de version distincts dans les trois principaux dossiers de migrations. Les noms date-only, les migrations futures et les dossiers de référence empêchent de conclure à une simple absence. Ne pas exécuter `supabase db push` avant cette réconciliation.
4. Exécuter les tests d'isolation multi-cabinets et Storage avec deux cabinets de test et plusieurs profils.
5. Vérifier les valeurs d'environnement du service de déploiement. Si `VITE_SUPABASE_ANON_KEY` est déjà défini, il prendra toujours priorité sur le fallback ; le remplacer par la clé publishable active via `VITE_SUPABASE_PUBLISHABLE_KEY`.

## Aucune action distante destructive n'a été effectuée

Aucune migration, révocation de privilège, suppression de fonction ou modification de donnée n'a été appliquée pendant cet audit.
