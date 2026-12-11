# Extraction CORE — 0.8.4

## Décision
La règle de reconnaissance des profils ayant accès à l’ensemble du portefeuille est commune et relève de `@novacab/permissions`. Elle est maintenant exposée par `hasFullDossierAccess(member)`, construite sur les fonctions déjà centralisées `isAdminDossierMember` et `canSwitchDossierMode`.

## Adaptateurs applicatifs
- `apps/process/src/novacabMapping.js` délègue sa fonction `hasFullNovacabDossierAccess` au package CORE.
- `apps/compta/src/novacabMapping.js` délègue la même fonction au package CORE.
- Les filtres complets de dossiers ne sont pas fusionnés : Process et Compta gardent leurs comportements d’affectation et de consultation distincts.

## Pourquoi ne pas fusionner les autres fichiers divergents ?
L’audit a relevé des différences réelles dans les formulaires de création, la facturation annuelle, les calculs budgétaires, l’enrichissement NAF, les signatures EBICS et le filtrage des dossiers. Ces écarts doivent être traités par extraction de fonctions pures et tests de caractérisation, pas par remplacement d’un fichier applicatif par l’autre.

## Sécurité
Ce filtrage côté interface est une défense complémentaire. Les autorisations effectives restent imposées par les politiques RLS et les contrôles serveur Supabase.
