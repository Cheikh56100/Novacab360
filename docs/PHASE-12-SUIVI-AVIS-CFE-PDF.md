# Phase 12 — Vue CFE et archivage des PDF dans NOVACAB

## Périmètre livré
- Le filtre « CFE uniquement » conserve les dossiers ayant au moins un avis explicitement identifié CFE ou une créance dont le champ source `impot` identifie explicitement CFE.
- Dans la fiche fiscale en mode CFE, seuls les avis CFE et les créances CFE sont affichés. Les AMR génériques sont masqués : le format source ne précise pas leur rattachement à la CFE.
- L'extension Suivi Avis 1.0.1 joint au JSON les PDF CFE disponibles dans son IndexedDB local. Les PDF des autres impôts ne sont pas joints.
- NOVACAB importe les PDF de 15 Mo maximum dans le bucket privé `novacab-tax-notice-pdfs`. Les métadonnées et objets Storage sont protégés par RLS selon les droits dossier existants. La fiche fiscale génère un lien signé de 60 secondes pour consulter le document.

## Procédure de recette
1. Appliquer en préproduction la migration `20261211180000_novacab_suivi_avis_cfe_pdfs.sql`.
2. Recharger l'extension Suivi Avis 1.0.1 dans Chrome/Edge.
3. Depuis Réglages de l'extension, exporter le JSON. Le message indique combien de PDF CFE sont joints.
4. Importer ce JSON dans NOVACAB > Process > Suivi Avis.
5. Ouvrir un dossier rapproché ayant un avis CFE avec PDF et vérifier le bouton « Consulter le PDF CFE ».
6. Tester avec deux comptes ayant des périmètres dossier différents : un utilisateur ne doit pas pouvoir consulter le PDF d'un dossier hors de son périmètre.
7. Dans le répertoire, choisir « CFE uniquement » et vérifier que les autres taxes ne sont plus affichées et que les créances affichées sont exclusivement celles identifiées CFE dans la source.

## Limites explicites
- Un PDF présent uniquement sur un autre poste n'est pas accessible tant qu'il n'a pas été exporté depuis ce poste puis importé dans NOVACAB.
- Les PDF absents de l'IndexedDB local ne peuvent pas être reconstruits depuis les seules métadonnées JSON.
- Les créances sont classées CFE uniquement si le champ `impot` source indique CFE ; aucune déduction n'est faite à partir du montant, du libellé libre ou d'un AMR non typé.
- La migration est livrée mais n'est pas appliquée à Supabase.
