# NOVACAB 360 — 0.8.150

## Harmonisation de la lisibilité entre les applications
- Nouveau fichier de jetons `packages/ui/src/novacab-app/tokens.css` : échelle commune de tailles (12 à 30 px) et d'espacements, référence NOVACAB Compta. Chargé juste après `base.css` dans Compta, Process, Temps, Suivi AGO et Suivi Avis.
- Tailles de texte hors échelle ramenées à 12 px minimum (9, 10 et 11 px) et 15 px ramené à 14 px : 63 occurrences dans Compta, 78 dans Process, 25 dans Facturation, 3 dans le Portail, 1 dans Temps.
- Tableaux : Temps, Suivi AGO et Suivi Avis chargent désormais le standard de tableau de référence (`design-system.css`, en-têtes 12 px en majuscules, cellules 12 px, séparateurs fins), comme Compta et Process.
- NOVACAB Temps : styles manquants de la section « Ma semaine » (0.8.148) : `personal-area`, `validate-button`, `validation-note`, établis sur les jetons communs.

## Limites connues
- Les espacements internes des composants ne sont pas tous ramenés aux jetons dans cette version ; les jetons sont définis et disponibles.
- NOVACAB Facturation et le Portail n'utilisent pas le socle partagé : seules leurs tailles de texte sont normalisées. Les aligner sur le socle demande une recette visuelle dédiée.
- Les tableaux spécifiques de Process (règles locales) n'ont pas été réduits dans cette version.

## Vérifications
- Tests : Compta 532/532, Process 786/787 (1 ignoré, comme avant), Temps 20/20, Suivi AGO 3/3, Suivi Avis 9/9.
- Compilation esbuild des feuilles modifiées et des points d'entrée Temps, AGO et Avis.
- Recette visuelle navigateur à effectuer (1440 px, 1024 px, 390 px) : non exécutée dans cet environnement.
