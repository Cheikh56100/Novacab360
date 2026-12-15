# Évolution 0.6.82 — Réorganisation de Gestion EBICS

## Objectif
Centraliser le suivi bancaire EBICS dans la passerelle métier **Gestion EBICS** et supprimer son entrée redondante dans **Procédures clients**.

## Changements
- Retrait du bouton « Suivi EBICS par banque » de la barre des procédures clients. Les procédures classiques n’affichent plus les lignes de catégorie EBICS.
- Conservation de l’entrée autonome **Gestion EBICS** dans les Passerelles métiers.
- Regroupement dans Gestion EBICS de la couverture du portefeuille, des vues dossiers actifs / non actifs, des motifs de non-activation et du registre opérationnel **Suivi EBICS par banque**.
- Remplacement de l’ancienne synthèse redondante par un registre unique : une ligne par banque et par client, avec statut, activation, responsable et échéance. Le clic sur une ligne ouvre le dossier bancaire existant.
- La règle de couverture reste inchangée : un client est couvert dès qu’au moins une banque a un EBICS actif et validé. Le dénominateur reste l’ensemble des clients actifs.
- Aucun changement de schéma Supabase ni migration nouvelle.

## Vérifications
- Tests automatisés : 303 réussis.
- Build Vite : à vérifier dans l’environnement de déploiement si les dépendances ne sont pas installées localement.
- Cette archive n’est pas déployée automatiquement.
