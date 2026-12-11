# Novacab Compta 0.6.52 — correction d'affichage des dossiers TVA

## Cause corrigée
La grille reconnaissait uniquement les libellés CA3/CA12. Les fiches clients historiques peuvent contenir des valeurs telles que « Réel mensuel », « Réel trimestriel », « Réel simplifié », « Franchise en base » ou « Non applicable ». Elles étaient donc ignorées, même si le paramétrage était bien renseigné.

## Modifications
- Normalisation des anciens libellés vers CA3 mensuelle, CA3 trimestrielle, CA12 ou Franchise – non soumis.
- Déduction de la périodicité trimestrielle lorsque le libellé historique indique « Réel trimestriel ».
- Lecture des variantes de clés TVA dans les données client et le profil partagé.
- Lecture de repli des profils partagés par identifiants de dossiers accessibles si le compte historique ne possède pas `portefeuille_id`.
- Message vide ajusté.

## Vérifications
- 161 tests automatisés réussis.
- Archive ZIP vérifiée.
- Compilation Vite non exécutée : dépendances non installées dans cet environnement.
- Aucune migration SQL ajoutée.
