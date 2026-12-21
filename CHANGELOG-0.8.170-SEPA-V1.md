# NOVACAB 360 – 0.8.170 – SEPA V1

## Réalisé
- Ajout du socle `ldm_sepa_mandates` avec RLS par portefeuille, RUM unique par cabinet et statuts du cycle de vie SEPA.
- Préparation automatique d'un mandat à l'ouverture du dossier de lettre lorsque le devis est accepté et prévoit un prélèvement SEPA.
- Écran de complétion des coordonnées du débiteur, ICS, IBAN et BIC avec contrôle du format et checksum IBAN.
- Conservation de la périodicité et du montant mensuel issu de l'instantané du devis.
- Aucun document n'est déclaré signé ou actif sans étape ultérieure de signature et d'activation.

## Limites restantes
- Le modèle PDF de mandat doit être calibré sur le mandat actuel du cabinet.
- La signature électronique du mandat, le calendrier d'échéances et les notifications restent à réaliser.
- L'ICS réel du cabinet et les coordonnées bancaires du débiteur doivent être fournis/validés par une personne habilitée.
- Le build Vite n'a pas pu être exécuté dans cet environnement faute de dépendances installées ; les tests Node du module sont exécutés.
