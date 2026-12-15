# Novacab Compta 0.6.42

## Corrections intégrées

### Identité visuelle et connexion
- Logo officiel `novacab-mark.png` conservé sans modification.
- Nouvelle page de connexion en deux panneaux, bleu marine et cyan.
- Onglets Connexion / Inscription, mot de passe oublié et réinitialisation par e-mail.
- L'inscription enregistre `access_status: pending` dans les métadonnées utilisateur et ne conserve pas une session automatiquement ouverte après inscription.
- Menu latéral bleu marine avec accents cyan et badge « Comptabilité ».
- Signature « TOUT VOTRE CABINET. UN SEUL PILOTE. ⭐ » conservée.

### Social
- Remplacement de l'écran générique par le tableau de pilotage Social.
- Onglets : Vue d'ensemble, Gestionnaires sociaux, Révisions mensuelles et Checklist bilan social.
- Périmètre piloté par `socialManagementEnabled` (paramètre également présent dans la fiche client).
- Affectation indépendante du gestionnaire comptable.
- Suivi mensuel URSSAF, retraite, prévoyance, mutuelle, CIBTP, PRO BTP et rapprochement comptabilité / DSN.
- Checklist sociale de bilan par exercice, avec date et auteur des coches.
- Données enregistrées dans `clients.data` (JSONB), sans migration SQL.

### Juridique
- Onglets : Vue d'ensemble, AGE / AGO, Formalités exceptionnelles et Demandes juridiques.
- AGE / AGO déplacé dans Juridique ; l'entrée de menu Passerelles Métiers est retirée dans Compta uniquement. L'ancienne route redirige vers Juridique.
- Suivi des formalités : demande, documents, signature, dépôt Guichet unique, suivi INPI / greffe et finalisation.
- Demandes juridiques pilotées via le référentiel de missions partagé existant.
- Formalités enregistrées dans `clients.data` (JSONB), sans migration SQL.

### TVA
- Filtres en cartes cliquables pour les régimes CA3 / CA12.
- Cartes de sélection du jour d'exigibilité (1 à 31), avec nombre de dossiers et filtre cumulable.
- Fenêtre « Résultat du contrôle » harmonisée : icône cyan, choix validé / non validé plus lisibles.

## Limites connues
- La compilation Vite complète n'a pas pu être exécutée : les dépendances npm ne sont pas disponibles dans l'environnement.
- L'inscription place la demande en attente via les métadonnées Supabase Auth ; l'écran d'administration pour approuver/refuser ces demandes n'est pas inclus dans cette version. L'administrateur doit rattacher le compte autorisé au référentiel `team` avant son accès opérationnel.
- Les fonctions avancées Profil/Paramètres (2FA, sessions multiples et localisation, support centralisé) ne sont pas toutes implémentées dans cette correction.
