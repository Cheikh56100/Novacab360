# Novacab Compta 0.6.155 — Correction du suivi annuel

- Corrige le `ReferenceError: operationalClients is not defined` dans `SuiviAnnuelPage`.
- La page reçoit désormais `operationalClients` et utilise `clients` comme valeur de repli, pour assurer la compatibilité des appels existants.
- Correction appliquée aux deux copies du code présentes dans l’archive.
