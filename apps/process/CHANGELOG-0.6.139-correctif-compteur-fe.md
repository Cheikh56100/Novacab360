# 0.6.139 — Correctif du compteur Facturation électronique

- Correction de la tuile de synthèse Facturation électronique : elle utilisait la synthèse générique des lettres et ignorait donc les choix de plateforme effectués par les clients.
- Elle utilise désormais `buildFeRegister` et `summarizeFe`, comme la vue détaillée : une lettre signée par le client ou un choix client compte comme un dossier validé.
- Le calcul se met à jour lorsque les fiches de suivi FE changent.
