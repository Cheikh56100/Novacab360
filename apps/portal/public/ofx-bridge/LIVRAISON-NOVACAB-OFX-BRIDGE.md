# OFX Bridge — livraison de l'interface NOVACAB

## Modifications incluses
- Harmonisation de l'écran de connexion avec l'identité NOVACAB : surfaces claires, bleu profond, bleu d'action et accents turquoise.
- Harmonisation de l'espace de travail : navigation bleu nuit, cartes et tableaux clairs, boutons cohérents et responsive mobile.
- Repères visuels bancaires locaux : monogrammes générés à partir des noms des banques, visibles dans la banque détectée et la liste des banques prises en charge.
- Aperçu des écritures en partie double sous le tableau des transactions : deux lignes par mouvement, journal BQ, date, compte, libellé, débit et crédit.
- Les écritures restent un brouillon de prévisualisation. Le compte 471000 est une contrepartie provisoire, à remplacer par les comptes issus du plan comptable et des règles de ventilation du dossier.

## Éléments conservés
- Parsing PDF et OCR.
- Moteur Python et génération OFX.
- Export Excel.
- Authentification Supabase, inscription et récupération de mot de passe.
- Détection des banques existante.

## Limites restantes avant mise en production
- Les repères bancaires sont des monogrammes locaux, pas les fichiers de logos officiels des établissements.
- Il faut raccorder le plan comptable réel et les règles de comptabilisation avant d'activer toute validation d'écritures.
- Les tests de bout en bout dans Edge (connexion, import de relevés représentatifs, exports OFX/Excel) restent à exécuter sur le poste local.
- Cette livraison est l'application OFX Bridge autonome ; son rattachement final au portail NOVACAB 360 sera fait dans la phase d'intégration monorepo.

## Contrôles effectués
- Syntaxe JavaScript vérifiée avec `node --check`.
- Archive relue après création.
- Aucun changement ni migration Supabase effectué.
