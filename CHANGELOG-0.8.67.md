# NOVACAB 360 — 0.8.67

## Verrouillage des dérogations individuelles et des cabinets suspendus
- Ajoute un contrôle PostgreSQL sur toute activation d’habilitation individuelle : membre actif, cabinet actif, licence cabinet active et logiciel disponible avec route interne.
- Le contrôle central d’accès logiciel refuse désormais aussi les cabinets suspendus.
- Audit préalable : aucune dérogation individuelle active ne violait les nouvelles conditions ; aucune donnée d’habilitation n’a été modifiée.
- Migration appliquée et synchronisée localement : `20261216225200_novacab_team_software_entitlement_and_active_cabinet_guard_20261216`.
