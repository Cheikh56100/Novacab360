# Décisions d’architecture — NOVACAB 360

## Décisions validées
- Portail unique et comptes uniques.
- Espaces métier Process et Compta conservés distincts.
- Référentiel et services communs centralisés progressivement dans NOVACAB CORE.
- Automatisation mixte : les robots récupèrent, classent, analysent et préparent; les actions sensibles nécessitent une validation humaine selon des règles de droits serveur.
- Pas de fusion destructive des dépôts existants.

## Décisions techniques en attente
- Lockfile et gestionnaire de paquets racine.
- Versions communes React/Vite et stratégie de mise à niveau.
- Contrats publics des packages CORE.
- SSO entre domaines / origines et stratégie de session du portail.
- Référentiel canonique des migrations Supabase et processus CI/CD.
- Import local JSON `suivi-avis/1` pour Suivi Avis ; une ingestion serveur ne sera étudiée que si un besoin de synchronisation partagée est validé.

## Principes non négociables
- Autorisation côté serveur et RLS.
- Aucune clé secrète côté navigateur.
- Journalisation traçable des traitements automatisés.
- Validation distincte pour les opérations à quatre yeux.
- Aucun déploiement ou changement de schéma sans tests et contrôle de l’état réel de Supabase.


## Phase 12 — premier portail (v0.8.22)
- Application `apps/portal` ajoutée : connexion Supabase partagée, vérification du profil `team` et lancement des modules.
- Les rôles `admin` et `super_admin` voient Process et ses raccourcis Suivi Avis / AGE-AGO ; les profils actifs voient Compta.
- Le SSO effectif dépend d'un hébergement sur la même origine, avec le même projet Supabase et le même stockage de session.
- La visibilité des modules dans le portail ne remplace pas l'autorisation serveur. La matrice centrale et ses contrôles RLS restent à construire/valider.

## Phase 13 — préparation du déploiement unifié (v0.8.23)
- Le build racine `build:unified` assemble le portail, Process et Compta sous une même origine avec les chemins `/`, `/process/`, `/compta/`.
- Le `netlify.toml` racine prépare un site unique ; aucun déploiement ni basculement des domaines n'est effectué automatiquement.
- Le portail traite la récupération du mot de passe et l'activation des invitations de plateforme.
- La recette SSO sur préproduction et la matrice serveur centralisée restent à valider.
