# NOVACAB 360 — 0.8.188

## Devis & facturation
- Identité de l'entreprise : nouveau champ **Code APE / NAF** (après le SIRET). Il alimente déjà le pied des devis et factures (« APE : … ») et est figé dans l'instantané de l'entreprise à l'émission.
- Migration à appliquer : `supabase/migrations/20270210130000_novacab_facturation_identite_code_ape.sql` (ajoute la colonne `ape` à `pilotage_company_identity`, idempotente). Sans elle, l'enregistrement de l'identité peut échouer.
- En-tête : le nom du cabinet en haut à droite (« Axe experts ») passe en blanc (une règle propre à Facturation le grisait).

## Compta et Process
- Suppression de la barre « Rechercher… Ctrl K » placée entre « Direction · cabinet / Mes dossiers » et « Infos cabinet ». La recherche commune de la suite (Ctrl K, barre sous le logo) la remplace, comme dans Facturation et le portail.

## NOVACAB Temps — ouverture plus rapide
- La liste des clients (jusqu'à 5 000 dossiers, JSON complet de chacun) n'est plus téléchargée au démarrage : seuls le nom et les indicateurs d'archivage sont lus, et le chargement est différé de 1,5 s (ou immédiat à l'ouverture de « Saisir du temps » / du chronomètre).
- Polices Google préconnectées et demandées dès le HTML (elles n'étaient découvertes qu'après le téléchargement de la feuille de style).

## Validation
- Temps 26/26, Facturation 45/45, Portail 53/53. Compta (6), Process (105) et UI (2) : mêmes échecs que dans l'archive 0.8.183 d'origine. Build Vite et rendu non vérifiés ; gain de vitesse non mesuré.
