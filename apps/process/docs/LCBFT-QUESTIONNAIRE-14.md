# Questionnaire LCB-FT — version 0.6.33

## Objet

La migration `20261205_pilotage_lcbft_questionnaire_14_questions.sql` fait évoluer le modèle standard du cabinet vers 14 questions de connaissance client couvrant l'entité, la structure, la géographie, les bénéficiaires effectifs, les dirigeants et les opérations.

## Contenu des 14 questions

1. Antécédents de contrôle fiscal et redressements significatifs.
2. Filiales ou comptes étrangers sans lien commercial évident.
3. Opérations avec pays soumis à vigilance renforcée ou sanctions.
4. Activité générant des mouvements importants d'espèces.
5. Fournisseurs établis dans des pays à risque ou soumis à sanctions.
6. Clients établis dans des pays à risque ou soumis à sanctions.
7. Structures de détention complexes, sociétés interposées ou trusts.
8. Identification et vérification des bénéficiaires effectifs.
9. Cohérence entre capital, droits de vote et bénéficiaires effectifs déclarés.
10. Présence éventuelle de PPE parmi les bénéficiaires effectifs, dirigeants ou personnes liées.
11. Résidence des dirigeants et bénéficiaires effectifs dans des zones à risque accru.
12. Identification et cohérence de l'origine des fonds et, si pertinent, du patrimoine.
13. Opérations complexes, atypiques ou sans justification économique apparente.
14. Intermédiaires, paiements de tiers ou circuits financiers inhabituels.

Les réponses restent Oui / Non / N/A. Les commentaires sont exigés sur certaines réponses sensibles (par exemple bénéficiaires effectifs non identifiés, présence d'une PPE, origine des fonds non établie ou opérations atypiques).

## Migration et conservation

- Les nouveaux portefeuilles reçoivent directement le modèle standard de 14 questions.
- Pour chaque portefeuille existant, la migration lit la dernière version publiée et ajoute les questions manquantes dans une nouvelle version.
- Les identifiants et questions déjà présents sont conservés. Les questions propres au cabinet ne sont pas supprimées.
- Les questionnaires existants gardent leur photographie initiale du modèle : les brouillons, questionnaires soumis et questionnaires validés ne sont pas réécrits.
- Les métadonnées de rubrique et de nature de question sont désormais conservées lors de la normalisation SQL.

## Application

Exécuter dans Supabase SQL Editor :

`supabase/migrations/20261205_pilotage_lcbft_questionnaire_14_questions.sql`

Puis vérifier le dernier modèle de chaque portefeuille :

```sql
select portefeuille_id, version, jsonb_array_length(questions) as nombre_questions,
       (select count(*) from jsonb_array_elements(questions) q where coalesce((q->>'active')::boolean, true)) as questions_actives,
       change_note
from public.lcbft_questionnaire_templates t
where version = (
  select max(t2.version) from public.lcbft_questionnaire_templates t2
  where t2.portefeuille_id = t.portefeuille_id
)
order by portefeuille_id;
```

Le modèle standard comporte 14 questions. Si le cabinet avait déjà ajouté des questions personnalisées, le total peut être supérieur à 14 : elles sont volontairement conservées.

## Limites de cette livraison

Cette étape met à niveau le questionnaire interne utilisé en rendez-vous. Elle ne crée pas encore le lien client sécurisé, le portail externe de réponse, l'envoi d'invitation ni le mécanisme de retour des réponses. Ces fonctions nécessitent une phase distincte avec jetons à usage limité, expiration, révocation, vérification des accès, limitation des tentatives et journalisation. Aucune donnée LCB-FT ne doit être exposée dans un lien public permanent.

Le questionnaire est un outil d'aide à la collecte et à la documentation ; il ne détermine pas à lui seul la conformité du cabinet ni la décision de vigilance.
