# 0.8.102 — Identité des connexions et activation Facturation / Temps

- Remplace le logo PNG historique de la page de connexion NOVACAB 360 par le logo SVG Option A.
- Harmonise la signature de marque sur les écrans d'accès Suivi AGO et Suivi Avis.
- Publie NOVACAB Facturation dans le catalogue sous le libellé définitif, en conservant le slug historique `encaissement` et la route `/facturation/`.
- Confirme NOVACAB Temps comme logiciel disponible à la route `/temps/`.
- Ajoute une migration idempotente qui active les licences Facturation et Temps pour tous les cabinets actifs disposant de collaborateurs actifs et accorde explicitement les droits aux collaborateurs actifs existants.
- Les nouveaux collaborateurs héritent des licences de leur cabinet en l'absence de dérogation individuelle.
- Aucun compte, mot de passe, rôle métier, dossier client ou donnée comptable n'est supprimé ou modifié.
- Tests ciblés des règles d'activation : 11 tests réussis.
