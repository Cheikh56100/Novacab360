# NOVACAB 360 — Version 0.8.21

## Cohérence des dates métier locales

L'audit Process / Compta a révélé une seconde divergence fonctionnelle : plusieurs champs de date métier utilisaient `new Date().toISOString().slice(0,10)`, donc le jour UTC, alors que d'autres écrans utilisaient déjà le jour calendaire local. En France, les dates pouvaient ainsi être décalées pendant la première heure du jour (ou les deux premières heures en été).

Correction : les valeurs par défaut et comparaisons de dates métier concernées utilisent désormais `toLocalDateOnly()` dans les deux applications :
- dates de fin de mission et de lettres de mission ;
- dates de suivi EBICS et de profil client ;
- dates des suivis fiscaux et sociaux ;
- dates des transitions, procédures, bilans et révision ;
- dates de gestion des budgets et des problématiques.

Les horodatages techniques (`created_at`, `updated_at`, événements) restent en UTC. Les noms de fichiers d'exports peuvent également conserver leur date UTC : ils ne modifient pas les dates métier enregistrées.

## Divergences restantes

L'audit de comparaison conserve 165 chemins communs : 107 identiques et 58 divergents. Les différences restantes ne doivent pas être fusionnées mécaniquement : certaines correspondent aux périmètres fonctionnels propres à Process ou Compta (notamment l'import Infogreffe, l'exposition du mode de facturation des prospects et certains écrans/indicateurs EBICS), d'autres à des différences d'organisation interne du code. Elles seront arbitrées fonction par fonction.

Aucune modification de schéma, policy, fonction SQL, donnée Supabase ou configuration de production.

## Vérifications

- Core : 82 réussis, 0 échec.
- Process : 772 réussis, 1 ignoré, 0 échec.
- Compta : 324 réussis, 0 échec.
- Total : 1 178 réussis, 1 ignoré, 0 échec.
- Test ajouté : en fuseau `America/Los_Angeles`, un instant UTC du 25 novembre à 01:00 est bien interprété comme le 24 novembre en date locale ; la période de révision suit ce jour local.
- Build Vite de la 0.8.21 non exécuté dans l'environnement de travail (dépendances de build absentes). Il devra être validé sous Windows après extraction et `npm install`.
