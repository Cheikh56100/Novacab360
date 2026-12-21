# Gestion documentaire — ressources du cabinet et réunions

L’espace est accessible depuis le portail NOVACAB 360, famille **Gestion documentaire**.

## Ressources du cabinet
Bibliothèque de PDF internes classés par thème : guide utilisateur NOVACAB, procédure Qonto / MyUnisoft, partage des calendriers Outlook et code couleur du planning. Les responsables peuvent ajouter ou remplacer les PDF.

## Réunions du cabinet
Espace de classement des comptes rendus de réunions au format PDF, sur le même principe que **Ressources du cabinet**. Un responsable renseigne uniquement le titre et la date de la réunion, puis dépose le PDF préparé en dehors de NOVACAB. Les membres du cabinet consultent les documents ; les responsables peuvent remplacer un fichier ou archiver une entrée. Aucun formulaire de rédaction manuelle du compte rendu n’est proposé.

Les PDF sont stockés dans le bucket privé `novacab-cabinet-resources` avec des URL signées temporaires.

## Sécurité
L’accès est conditionné à l’habilitation `paperasse`, au statut actif du membre et au portefeuille courant. Les tables et le bucket de documents sont privés et protégés par RLS/Storage policies.
