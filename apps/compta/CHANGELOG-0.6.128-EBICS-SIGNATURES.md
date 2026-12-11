# Correctif EBICS – signatures indépendantes

- Ajout des états distincts « Mandat signé par le client » et « Mandat signé par l’expert-comptable ».
- Enregistrement séparé des deux signatures dans `pilotage_procedure_steps`, avec `completed_at` et événement d’audit dans `pilotage_procedure_events`.
- Création à la volée des étapes de signature lorsque les procédures existantes n’en possèdent pas.
- Compteurs des mandats restant à signer par client et expert-comptable.
- Cases à cocher directement dans le registre EBICS principal et dans le détail d’une banque.
- Blocage de la validation de la banque tant que les deux signatures distinctes et les autres étapes obligatoires ne sont pas terminées.
- Compatibilité de lecture avec l’ancienne étape de signature commune.
