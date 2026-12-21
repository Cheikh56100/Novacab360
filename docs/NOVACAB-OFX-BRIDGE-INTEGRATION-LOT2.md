# NOVACAB 360 — Intégration OFX Bridge, lot 2

## Référence utilisée
- Archive source de livraison : `OFX-BRIDGE-NOVACAB-LIVRAISON-COMPLETE.zip`.
- Les fichiers de l'application ont été recopiés dans `apps/portal/public/ofx-bridge/` depuis cette archive, sans reconstruction du moteur.
- Le portail référence déjà `/ofx-bridge/` dans la famille « Solutions bancaires ».

## Travaux réalisés
- Rafraîchissement du bundle embarqué avec la dernière livraison complète (HTML, JS, CSS, worker PDF, parser et moteur Python).
- Le portail contrôle maintenant l'habilitation cabinet `ofx-bridge` dans `novacab_cabinet_software_access`.
- Si une dérogation individuelle existe dans `novacab_team_software_access`, elle prévaut sur l'autorisation du cabinet.
- En cas d'erreur de lecture des habilitations, le chargement du profil échoue de manière fermée : aucun accès OFX n'est accordé.
- Ajout de tests de non-régression sur l'accès logiciel et l'intégrité des ressources OFX.

## Vérifications
- Tests portail : 9/9 réussis.
- Le build portail n’a pas pu être exécuté dans cet environnement : dépendance locale `vite` absente (`node_modules` non installé).

## Limites non levées
- Le bundle livré conserve son authentification Supabase autonome et pointe encore vers l'ancien projet `rwfwqnxxjyydaoagpkik`. L'authentification unique n'est donc pas encore réalisée.
- Le bundle est compilé et ne contient pas les sources React/Vite. Il ne faut pas remplacer sa configuration d'authentification à l'aveugle.
- Le contrôle d'habilitation du portail masque l'entrée OFX pour les utilisateurs non autorisés, mais ne constitue pas à lui seul une protection serveur de la route statique `/ofx-bridge/`.
- Il reste à obtenir les sources OFX ou à reconstruire proprement le module avec le client `@novacab/auth` et `@novacab/database`, puis à protéger les données par RLS côté Supabase.
- L'aperçu comptable reste non validable : les comptes provisoires ne doivent pas être utilisés comme imputation réelle.

## Sécurité
Aucune clé `service_role`, aucun mot de passe utilisateur et aucune donnée métier n'ont été copiés. Aucune migration Supabase n'a été exécutée dans ce lot.
