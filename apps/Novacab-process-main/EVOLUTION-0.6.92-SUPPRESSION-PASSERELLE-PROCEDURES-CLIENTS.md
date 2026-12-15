# Novacab Process 0.6.92 — Retrait de la passerelle Procédures clients

## Objectif
Simplifier la navigation en retirant la passerelle générique « Procédures clients », dont les usages opérationnels sont désormais portés par les passerelles métiers dédiées.

## Modifications
- Retrait de « Procédures clients » de la liste des modules et du menu latéral.
- Retrait de l'accès direct à l'écran générique depuis le routage principal ; une ancienne navigation vers cet identifiant revient à la vue d'ensemble.
- Retrait du bouton « Ouvrir les procédures » du tableau de pilotage, qui renvoyait vers la passerelle supprimée.
- Conservation du tableau de pilotage en lecture des historiques existants.
- Conservation du moteur et des tables `pilotage_procedures`, des étapes, modèles, pièces jointes et historiques : aucune suppression SQL ni suppression de données.
- Conservation du composant et des données EBICS, toujours utilisés depuis la passerelle Administration.
- Conservation des rapports qui exploitent les historiques de procédures.

## Sécurité et données
Aucune migration Supabase n'est nécessaire. Aucun enregistrement, historique ou document n'est supprimé. Les fonctions EBICS et les rapports continuent d'utiliser leurs sources existantes.
