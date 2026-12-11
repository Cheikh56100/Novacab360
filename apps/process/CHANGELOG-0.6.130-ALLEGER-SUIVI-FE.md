# Novacab Process 0.6.130 — Allègement du suivi FE

- Remplacement de l’affichage SIRET par SIREN dans la fiche de suivi FE.
- Suppression des champs IDCC, nombre de salariés et LOGICIEL FACTURATION2 du formulaire.
- Suppression de leur reprise à l’import et de leur sélection API ; les colonnes historiques en base sont conservées pour éviter toute perte de données.
- Le rapprochement privilégie désormais le SIREN ; les anciens fichiers contenant un SIRET restent acceptés en compatibilité.
