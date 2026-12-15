# Recette de sécurité — chantier LCB-FT

Cette recette doit être exécutée sur une base Supabase de test, avec des comptes distincts. Ne pas utiliser de déclaration réelle pour les essais.

## 1. Matrice des profils

| Profil de test | Ouvrir l’espace confidentiel | Lire les fiches | Créer / modifier | Lire l’historique et le journal d’accès |
|---|---:|---:|---:|---:|
| Expert actif | Oui | Oui | Oui | Oui |
| Associé actif | Oui | Oui | Oui | Oui |
| Administrateur actif | Oui | Oui | Oui | Oui |
| Super-administrateur actif | Oui | Oui | Oui | Oui |
| Collaborateur actif sans rôle habilité | Non | Non | Non | Non |
| Membre désactivé, même avec ancien rôle habilité | Non | Non | Non | Non |
| Utilisateur authentifié d’un autre portefeuille | Non | Non | Non | Non |
| Utilisateur anonyme | Non | Non | Non | Non |

## 2. Scénarios fonctionnels et techniques

- [ ] Un profil habilité ouvre un dossier : une entrée `open_space` est créée dans `lcbft_confidential_declaration_access_log`.
- [ ] Le même profil consulte l’historique : une entrée `read_history` est créée avant le chargement de l’historique.
- [ ] Le journal ne contient ni note, ni référence du coffre-fort, ni snapshot de déclaration.
- [ ] Un profil non habilité ne peut pas appeler la RPC `lcbft_log_confidential_declaration_access`.
- [ ] Un profil non habilité ne peut pas lire directement les trois tables confidentielles via l’API Supabase.
- [ ] Un profil habilité d’un autre portefeuille ne peut pas lire ni journaliser le dossier testé.
- [ ] Un membre désactivé est refusé, même si son rôle historique est habilité.
- [ ] Un utilisateur ne peut pas insérer, modifier ou supprimer directement une ligne du journal de consultation.
- [ ] Un utilisateur ne peut pas modifier ou supprimer une ligne de l’historique des déclarations.
- [ ] Une tentative de changer `case_id`, `client_id`, `portefeuille_id`, `created_by_user_id` ou `created_at` est rejetée.
- [ ] Les exports ordinaires, le tableau de bord et l’historique général ne contiennent aucune donnée de cet espace.
- [ ] La désactivation de la RPC ou une erreur de journalisation bloque l’ouverture de l’espace et le chargement de son historique.

## 3. Contrôles SQL en lecture seule

Après les essais, un administrateur technique peut vérifier les volumes et les actions, sans afficher les contenus confidentiels :

```sql
select action, count(*) as nombre
from public.lcbft_confidential_declaration_access_log
group by action
order by action;

select count(*) as consultations_journalisees
from public.lcbft_confidential_declaration_access_log;
```

Ne pas exporter les snapshots de `lcbft_confidential_declaration_history` dans un outil de recette partagé.

## 4. Critères de clôture

Le chantier ne peut être déclaré validé en production qu’après :

1. application contrôlée des migrations 0.6.37 et 0.6.38 sur l’environnement cible ;
2. réussite de tous les scénarios de la matrice avec de vrais comptes de test ;
3. contrôle des journaux et vérification des exports ordinaires ;
4. validation par le responsable sécurité / DPO du coffre-fort documentaire et de ses habilitations ;
5. décision explicite du cabinet sur la conservation des journaux et les personnes autorisées à les consulter.

## 5. Limites connues

- Le journal enregistre l’ouverture de l’espace et l’ouverture de l’historique, pas chaque affichage individuel de fiche.
- Il n’y a pas de chiffrement applicatif de bout en bout des champs de suivi. Les documents intégraux et les informations les plus sensibles doivent rester dans un coffre-fort documentaire validé par le cabinet.
- Les tests automatisés du dépôt vérifient les contrats et garde-fous présents dans le code ; ils ne prouvent pas à eux seuls l’efficacité des politiques RLS en production.
- Aucun accès, aucune migration et aucune modification n’ont été effectués sur le projet Supabase réel dans le cadre de cette livraison.
