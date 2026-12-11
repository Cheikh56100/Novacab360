# Notice

**Suivi Avis** est une version modifiée de **Relève** (extension Chrome/Edge de lecture des avis de taxe foncière et de CFE sur impots.gouv), créée par Romain Froment, expert-comptable.

- Œuvre d'origine : https://github.com/rfroment85/releve (licence EUPL 1.2, voir `LICENSE`)
- Cette version est distribuée sous la même licence, **EUPL 1.2**. Le code source est celui de cette extension : tous les fichiers du dossier sont lisibles et modifiables.
- Ce n'est pas la version officielle de Relève et elle n'est pas affiliée à son auteur ni à la DGFiP. Conformément au README de l'œuvre d'origine, elle porte un autre nom et un autre identifiant d'extension.

## Modifications par rapport à Relève 6.3.0
- Nouveau nom, nouvelle icône, nouvelle couleur ; identifiant d'extension différent (clé supprimée du manifeste).
- Suppression de tout appel vers releveavis.netlify.app (contrôle de version) et des liens, annonces et textes promotionnels qui y renvoyaient (« Confier ce dossier », conditions d'utilisation hébergées).
- Ajout de `lib/export.js` : export JSON (schéma `suivi-avis/1`) et envoi optionnel vers une application locale ; carte « Application de suivi des dossiers » dans les réglages.
- Le connecteur Claude (WebSocket local, désactivé par défaut) est conservé dans le code, mais le connecteur côté Claude n'est pas fourni.

Si vous diffusez cette extension (y compris à un autre cabinet), vous devez conserver ce fichier, la licence et la mention d'origine, et fournir le code source.
