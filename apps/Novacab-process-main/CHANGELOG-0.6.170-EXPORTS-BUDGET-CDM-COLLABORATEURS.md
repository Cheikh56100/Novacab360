# Version 0.6.170 — Exports financiers détaillés et indicateurs hiérarchiques

## Exports PDF et Excel
- Refonte du détail d'export selon les 12 colonnes budgétaires demandées : NB PAIE, P.U, PAIE HT, COMPTA HT, BILAN+AG MENSUEL HT, TOTAL COMPTA MENSUEL, TOTAL PAIE+COMPTA MENSUEL, ANNUEL PAIE HT, ANNUEL COMPTA HT, ANNUEL COMPTA+PAIE HT, ANNUEL COMPTA TTC, ANNUEL COMPTA+PAIE TTC.
- Ajout des colonnes d'identification Client Novacab, CDM et Collaborateur pour que chaque ligne reste identifiable.
- Les exports conservent le périmètre cabinet ou collaborateur.
- Excel : feuille de détail filtrable avec totaux et feuille de synthèse hiérarchique CDM puis collaborateurs.
- PDF : rapport A3 paysage avec synthèse hiérarchique et tableau financier détaillé.

## Indicateurs
- Regroupement principal par CDM.
- Ventilation de chaque budget CDM par collaborateur, avec nombre de dossiers, budgets renseignés, dossiers à compléter, montant HT et part du portefeuille CDM.
- Un dossier sans CDM reste dans « Non attribué » ; le nom du collaborateur n'est plus utilisé comme CDM de substitution.
- Les affectations sont lues depuis la fiche client Novacab.

## Préservation
- Aucun changement de schéma Supabase.
- Saisie et calcul des budgets existants conservés.
- Les dossiers inactifs, transférés et archivés restent exclus des indicateurs et exports actifs.
- Styles adaptés aux modes clair et sombre.
