# 0.6.141 — Correction I PRO BATIMENT / Facturation électronique

- I PRO BATIMENT est retiré des lettres signées client : signature client remise à faux et date de signature effacée.
- Le choix de sa propre plateforme agréée est conservé et comptabilisé dans « Choix client ».
- Le compteur FE calcule désormais l'union des signatures client réelles et des choix clients, sans double comptage.
- Le total attendu passe à 46/254 dans le cas décrit : 39 lettres réellement signées + 7 choix clients.
- La source CSV de reprise est corrigée pour ne plus réimporter la signature erronée.
