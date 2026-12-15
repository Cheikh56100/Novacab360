# Novacab 0.6.228

- Ajout d’un bloc de synthèse dans l’en-tête de la fiche client : logiciel comptable, régime fiscal, régime TVA et clôture d’exercice.
- Ajout d’un champ modifiable « Logiciel comptable » dans la fiche client.
- Enregistrement du logiciel dans `clients.data.logiciel`, sans migration SQL ni modification du schéma.
- Conservation des autres propriétés de `clients.data` lors de l’enregistrement.
- Présentation responsive des informations essentielles.
