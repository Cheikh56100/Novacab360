# NOVACAB 360 0.8.165 — Catalogue de prestations et tarifs par cabinet

## Référence fonctionnelle
Tarifs de référence repris du cahier des charges « Refonte du module Entrée en mission (parcours Devizen) », section 5.5 : bulletin 25 €, entrée salarié 30 €, sortie salarié 25 €, plateformes Business 19 €, B Go 25 €, B Open 29 €, B Up 49 €, paramétrages comptable/social/juridique 130 €/249 €/240 €, choix statut 840 €, conjoint collaborateur 730 €, créations SARL-EURL/SAS-SASU/SA 1 250 €/1 450 €/1 550 €, budget prévisionnel 850 €, accompagnement banque 350 €, bilan 1 000 €, AGO 300 €. TVA par défaut 20 %.

## Implémentation
- Catalogue `ldm_quote_catalog_items` isolé par portefeuille/cabinet avec RLS.
- Initialisation automatique des tarifs de référence à la première ouverture du catalogue d'un cabinet vide.
- Modification des prix et ajout de prestations personnalisées.
- Ajout d'une prestation au devis en reprenant catégorie, prix HT et TVA.
- Tarifs unitaires indicatifs (bulletin, entrée, sortie) séparés des totaux du devis.
- Les tarifs du devis sont copiés dans les lignes du devis et dans l'instantané de version ; une modification ultérieure du catalogue ne réécrit pas les devis existants.

## Vérification
- Migration Supabase appliquée et table vérifiée avec RLS activée.
- 19 tests Node réussis sur 19.
- Build Vite non exécuté : dépendances non installées dans l'environnement de travail.
