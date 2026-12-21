# OFX Bridge — Finalisation OFX

## Corrections
- Sortie OFX UTF-8 cohérente avec le Blob navigateur (`ENCODING:UTF-8`, `CHARSET:65001`).
- Suppression des faux identifiants bancaires silencieux (`00000`, `0000000000`) : un compte sans identifiant exploitable bloque désormais l'export au lieu de produire un OFX trompeur.
- Validation du checksum IBAN avant dérivation d'un identifiant depuis l'IBAN.
- Séparation des règles de compatibilité par cible (Quadra, Sage, EBP, MyUnisoft, générique).
- `BANKID` et `BRANCHID` ne sont plus inventés lorsqu'ils sont inconnus ; ils sont omis et signalés comme avertissement.
- Contrôle des dates, devise, `TRNTYPE`, `TRNAMT`, `FITID` et unicité des `FITID` avant génération.
- Conservation du libellé complet dans `MEMO` lorsque `NAME` doit être limité.
- Échappement des caractères spéciaux dans les champs texte.
- `DTSERVER` en timestamp OFX complet et `DTASOF` aligné sur la fin de relevé.

## Validation locale
Le moteur Python a été compilé avec `py_compile` et testé sur une génération OFX avec IBAN FR valide, accents français et caractères spéciaux.

> La compatibilité réelle doit encore être validée par import dans chaque logiciel cible utilisé par le cabinet (Quadra, Sage, EBP, MyUnisoft, etc.).


## Corrections complémentaires
- Banque Populaire : lecture des colonnes DEBIT/CREDIT basée sur leur position réelle dans le PDF, au lieu de traiter tous les montants à droite comme des crédits.
- Contrôle de rapprochement : le total des débits et crédits imprimé par le relevé est utilisé pour valider la lecture.
- Authentification : ajout du parcours « Mot de passe oublié » avec envoi d'un lien Supabase.
- Authentification : ajout du changement de mot de passe après ouverture du lien de récupération.
- Inscription : prise en compte du cas où Supabase exige une confirmation d'e-mail, avec message explicite au lieu de fermer silencieusement la fenêtre.
- Déploiement : correction des noms de fichiers d'assets dans index.html (respect de la casse) et configuration Netlify adaptée à ce projet statique sans package.json.

## Corrections — relevés Société Générale / import Quadra
- `extract_iban` : un IBAN « nu » (sans mot-clé IBAN) doit maintenant avoir un checksum mod-97 valide. Avant, une référence de prélèvement (`RQ300000154479559`) était prise pour un IBAN et produisait un faux compte (BANKID 30000 / BRANCHID 01544 / ACCTID 79559).
- `_extract_sg_header` : le RIB (`n° BBBBB GGGGG CCCCCCCCCCC KK`) est lu en priorité et uniquement dans la zone d'en-tête, avant la liste des opérations.
- `_extract_sg_header` : le nouveau solde (`NOUVEAU SOLDE AU …`) et le solde précédent sont lus sur toutes les pages (avant : 0,00 car lus sur les 2 premières pages seulement) ; montants au format 17.263,37 correctement lus.
- `generate_ofx` : l'interface ne transmet que la chaîne `iban`. Un RIB français brut (23 chiffres) est redécoupé dans le moteur ; avant, ACCTID absorbait le 1er chiffre de la clé (`000200445224`).
- Profil Quadra : `ACCTKEY` (clé RIB), horodatages complets (`DTPOSTED`, `DTSTART`, `DTEND`, `DTASOF`), `TRNUID 1`, fins de ligne CRLF — identique au fichier validé à l'import dans Cegid Quadra Compta.
- `parse_sg` : la collecte du mémo s'arrête à « suite >>> », aux totaux et aux notes de bas de page (plus de texte de pied de page dans les libellés).
