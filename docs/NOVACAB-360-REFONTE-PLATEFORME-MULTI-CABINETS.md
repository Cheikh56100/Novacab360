# NOVACAB 360 — Refonte visuelle et plateforme multi-cabinets (0.8.49)

## Interface portail
- Accueil organisé en cinq familles : Gestion comptable, Gestion financière, Solutions bancaires, Automatisation et Gestion documentaire.
- Présentation groupée des logiciels connus : NOVACAB Process, NOVACAB Compta, OFX Bridge, Suivi fiscal, AGE/AGO, Encaissement, Auto-Saisie, Révision et Paperasse.
- Vue Super Admin : centre de contrôle global, catalogue, cabinets, habilitations, abonnements et paramètres (navigation préparée).
- Vue Administrateur de cabinet : équipe, dossiers, logiciels autorisés et activité (navigation préparée).
- Vue Collaborateur : accueil épuré, familles et logiciels accessibles selon les droits existants.
- Identité commune : bleu nuit, blanc, turquoise et responsive mobile.

## OFX Bridge
- Dernière interface OFX Bridge fusionnée dans le portail.
- Connexion et espace intérieur harmonisés avec la palette NOVACAB.
- Aperçu comptable en partie double ajouté en prévisualisation, avec comptes provisoires clairement signalés.
- Repères bancaires locaux sous forme de monogrammes (pas encore les logos officiels des établissements).
- Chemins des assets, worker et PDF.js adaptés au sous-chemin `/ofx-bridge/`.

## Sécurité et limites
- Authentification Supabase existante conservée.
- Le rôle `super_admin` ouvre le centre de contrôle global ; `admin` ouvre l'espace administrateur de cabinet ; les autres profils voient l'espace collaborateur.
- Les rubriques de gestion sont des écrans d'interface/navigation : elles ne créent pas encore de cabinets, licences, attributions ou affectations.
- Aucune migration Supabase et aucune modification de politique RLS n'a été exécutée.
- La séparation réelle des données par cabinet, le catalogue d'entitlements, les licences et la délégation des droits nécessitent un modèle multi-tenant serveur (cabinet_id, relations d'attribution, contraintes et RLS) avant activation fonctionnelle.

## Vérifications effectuées
- Tests portail : 8/8 réussis.
- Transpilation JSX/React avec TypeScript : aucune erreur de syntaxe.
- Syntaxe du module d'accès : validée.
- Le build Vite complet n'a pas été exécuté dans cet environnement (dépendances `node_modules` absentes).
- Les parcours de connexion, import PDF, export OFX/Excel et le rendu Edge doivent encore être testés sur le poste local.
