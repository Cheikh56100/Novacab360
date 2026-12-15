# Novacab Compta 0.6.41

## Identité visuelle et connexion
- Menu latéral bleu marine / cyan, logo officiel, signature NOVACAB et badge Comptabilité.
- Page de connexion commune aux deux logiciels : connexion, demande d'inscription soumise à validation administrative et réinitialisation du mot de passe.
- Centre de notifications dans la barre supérieure avec compteur, lecture et accès à l'action.

## Social
- Remplacement de la page de missions générique par trois vues : Vue d'ensemble, Révisions mensuelles et Checklist bilan social.
- Activation du périmètre social par dossier (`clients.data.socialManagementEnabled`).
- Affectation d'un gestionnaire social indépendant.
- Suivi mensuel URSSAF, retraite complémentaire, prévoyance, mutuelle, CIBTP, PRO BTP et rapprochement comptabilité / DSN.
- Checklist de révision sociale du bilan avec dates et collaborateur de réalisation.
- Les paramètres et suivis sont enregistrés dans le JSONB `clients.data`.

## Juridique
- Quatre onglets : Vue d'ensemble, AGE / AGO, Formalités exceptionnelles et Demandes juridiques.
- AGE / AGO est déplacé dans Juridique et retiré de la navigation Passerelles métiers de Compta.
- Suivi des formalités exceptionnelles : demande, documents, signature, dépôt Guichet unique, suivi INPI / greffe et finalisation.
- Les demandes juridiques réutilisent le circuit de missions partagé existant.
- Les formalités sont enregistrées dans `clients.data.legalFormalities`.

## Vérifications
- 148 tests Node réussis.
- Compilation Vite non exécutée : les répertoires de dépendances présents dans l'environnement sont incomplets et l'installation npm a expiré.
- Aucune migration SQL ajoutée pour les nouveaux suivis Social/Juridique (stockage JSONB client existant).
