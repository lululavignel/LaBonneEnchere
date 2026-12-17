# Examen / Domain Driven Design : LaBonneEnchere

Groupe : Lucas LAVIGNE / Karl **NZATSI KONDJI**

> Dossier de conceptualisation de la plateforme de vente aux enchères.
> Pour installer, lancer et tester le projet, voir la [documentation développeur](DocDeveloppeur.md).

## Sommaire

1. [Glossaire des principaux termes du domaine métier](#1---un-glossaire-des-principaux-termes-du-domaine-métier)
2. [Entités et objets-valeurs](#2---lidentification-des-entités-et-des-éventuels-objets-valeurs)
3. [Diagramme des concepts métier et de leurs relations](#3---un-diagramme-représentant-les-principaux-concepts-métier-et-leurs-relations)
4. [Invariants métier, agrégats et racines](#4---lidentification-des-invariants-métier-des-agrégats-et-de-leurs-racines)
5. [Cycle de vie d'une vente](#5---une-représentation-du-cycle-de-vie-dune-vente)
6. [Justification des choix de conception](#6---une-justification-succincte-de-vos-principaux-choix-de-conception)

## 1 - Un glossaire des principaux termes du domaine métier

| Terme | Définition métier |
| --- | --- |
| vente aux enchères | un vendeur propose un objet à la vente, des particuliers participants enchérissent pour tenter d’être le meilleur enchérisseur et acquérir l’objet mis en vente. Une vente peut donc se terminer sans acquéreur si aucune enchère n’est proposée. |
| particuliers | utilisateurs de l’application, peut être un vendeur et/ou participant aux enchères, pas les deux en même temps sur un même objet. |
| objet | élément mis en vente par un vendeur, le nouvel acquéreur de cet objet sera celui qui propose la meilleure enchère à la date de clôture de la vente. |
| acquisition | confirmation de la vente de l’objet entre le vendeur et l’acquéreur. L’objet appartient désormais à l’acquéreur. |
| conditions de vente | ensemble de règles définis par le vendeur lors de la création de vente aux enchères. Ces règles doivent être respectées tout au long du cycle de vie de la vente. |
| plateforme | est l’endroit qui va permettre  de de voir , contacter les différents vendeurs pour pouvoir participer à une ou plusieurs enchères |
| cycle de vie de la vente | une vente aux enchères débute à sa date d’ouverture, et et se termine à sa date de clôture. |
| vendeur | crée une vente aux enchères sur la palteforme, peut fixer un prix et mettre un objet en vente, les conditions de vente de l’objet. |
| acquéreur / meilleur enchérisseur | peut avoir l’objet si le prix de l’enchère est supérieur au prix de réserve, le particulier avec la meilleure enchère à la date de clôture de la vente. |
| enchère | nouvelle valeur proposée par un particulier. Pour qu’elle soit valide, elle doit être supérieure ou égale au prix de départ, et supérieure ou égale à la valeur de la dernière enchère plus l’incrément minimal. Une enchère ne peut être déposée que pendant la période d'ouverture de la vente. |
| prix de départ | premier montant fixé au début de l’enchère par le vendeur |
| incrément minimal | le montant minimal fixé par le vendeur qu’un participant doit ajouter au montant de la dernière enchère pour que son enchère soit valide. |
| date d'ouverture | date à partir de laquelle les particuliers peuvent commencer à faire des enchères sur l’objet du vendeur. |
| date de clôture | définit la date de fin de l’enchère, définit l’acquéreur de l’objet selon la meilleur enchère proposée à cette date. Elle est repoussée de deux minutes en cas d’enchère valide dans les deux dernières minutes avant la date de fin de l’enchère initialement prévue. |
| prix de réserve | prix en dessous duquel le vendeur refuse de céder son objet |
| annulation de vente | action possible par le vendeur tant qu'aucune enchère n'a été acceptée et que celle-ci n'est pas clôturée. |

## 2 - L'identification des entités et des éventuels objets-valeurs

### Les entités

- **Vente** : identifiée par un identifiant unique ; son état évolue tout au long de son cycle de vie.
- **Enchère** : identifiée au sein de sa vente (qui, combien, quand) ; elle n'existe qu'à l'intérieur d'une vente.
- **Particulier** : utilisateur de la plateforme, identifié de manière unique.
- **Objet** : élément mis en vente, identifié de manière unique ; son propriétaire change à l'acquisition.

**Vendeur** et **Acquéreur** ne sont pas des entités à part : ce sont des rôles joués par un Particulier dans une vente donnée. La vente garde l'identifiant du particulier vendeur et, à la clôture, celui de l'acquéreur.

### Les objets-valeurs

- **Montant** : valeur positive (prix de départ, incrément minimal, prix de réserve, montant d'une enchère).
- **Période de vente** : date d'ouverture et date de clôture, avec date d'ouverture < date de clôture.
- **Conditions de vente** : prix de départ, incrément minimal, prix de réserve facultatif et période de vente ; elles ne changent plus après la création.
- **Statut de la vente** : Créée, Ouverte, Clôturée, Annulée.
- **Résultat de la vente** : Adjugée (acquéreur + montant) ou Sans acquéreur.

Ces éléments n'ont pas d'identité propre : deux montants ou deux périodes de même valeur sont interchangeables, et on les remplace au lieu de les modifier.

## 3 - Un diagramme représentant les principaux concepts métier et leurs relations

![Diagramme des concepts métier](docs/images/diagramme-concepts.png)

### Relation entre les entités

| Relation | Signification métier |
| --- | --- |
| Vente – Particulier (vendeurId) | Une vente est créée par un seul particulier, dans le rôle de vendeur ; un particulier peut être vendeur de plusieurs ventes. |
| Vente – Objet (objetId) | Une vente concerne un seul objet ; un objet peut passer par plusieurs ventes au fil du temps. |
| Vente – Enchère (composition) | Une vente reçoit zéro ou plusieurs enchères, qui n'existent qu'à l'intérieur de cette vente. |
| Enchère – Particulier (encherisseurId) | Chaque enchère est déposée par un particulier, dans le rôle d'enchérisseur ; il ne peut pas être le vendeur de la vente. |
| Résultat de la vente – Particulier (acquereurId) | À la clôture, la vente est adjugée à au plus un particulier, dans le rôle d'acquéreur, ou se termine sans acquéreur. |
| Vente – Conditions de vente (composition) | Une vente est définie par une seule série de conditions de vente (prix de départ, incrément minimal, prix de réserve, période de vente). |
| Objet – Particulier (proprietaireId) | Un objet appartient à un seul particulier ; le propriétaire change à l'adjudication. |

## 4 - L'identification des invariants métier, des agrégats et de leurs racines

### Les agrégats et leurs racines

- **Vente** est l'agrégat central : toutes les règles métier du sujet portent sur une vente et ses enchères. Elles doivent donc être vérifiées ensemble, dans une seule transaction, par la racine Vente.
- **Enchère** est une entité *interne* à l'agrégat Vente : elle n'a pas de sens hors de sa vente, et on ne peut la créer qu'en passant par la racine. Personne ne modifie une enchère directement.

### Les objets-valeurs utilisés par l'agrégat Vente

- **Montant** : valeur positive, compare et additionne des montants (prix de départ, incrément, prix de réserve, montant d'une enchère).
- **Conditions de vente** : prix de départ, incrément minimal, prix de réserve facultatif, période de vente. Elles sont validées à la création et ne changent plus ensuite.
- **Période de vente** : date d'ouverture et date de clôture, avec date d'ouverture < date de clôture.
- **Statut de la vente** : Créée, Ouverte, Clôturée, Annulée.
- **Résultat de la vente** : Adjugée (acquéreur + montant) ou Sans acquéreur.

### Les invariants métier

Tous les invariants ci-dessous sont garantis par la racine **Vente**. Une opération qui en violerait un est refusée, et la vente reste dans son état précédent.

| # | Invariant | Opération concernée |
| --- | --- | --- |
| I1 | Prix de départ > 0, incrément minimal > 0, prix de réserve (s'il existe) > 0, date d'ouverture < date de clôture. | Création |
| I2 | Une fois la vente créée, les conditions de vente ne changent plus ; seule la date de clôture peut être repoussée (I7). | Toutes |
| I3 | Une enchère n'est acceptée que si la vente est ouverte et que date d'ouverture ≤ date de l'enchère < date de clôture. | Dépôt d'enchère |
| I4 | La première enchère est supérieure ou égale au prix de départ. | Dépôt d'enchère |
| I5 | Toute enchère suivante est supérieure ou égale à la meilleure enchère + l'incrément minimal. Les enchères acceptées forment donc une suite strictement croissante. | Dépôt d'enchère |
| I6 | Le vendeur ne peut pas enchérir sur sa propre vente. | Dépôt d'enchère |
| I7 | Une enchère acceptée dans les deux dernières minutes avant la date de clôture repousse celle-ci de deux minutes, autant de fois que nécessaire. | Dépôt d'enchère |
| I8 | Une enchère refusée n'est pas enregistrée et ne change ni la meilleure enchère ni la date de clôture. | Dépôt d'enchère |
| I9 | La vente ne peut être annulée que par son vendeur, tant qu'aucune enchère n'a été acceptée et qu'elle n'est pas clôturée. | Annulation |
| I10 | La clôture n'a lieu qu'à partir de la date de clôture (prolongations comprises), une seule fois. | Clôture |
| I11 | À la clôture, la vente est adjugée au meilleur enchérisseur si sa meilleure enchère atteint le prix de réserve (ou s'il n'y en a pas) ; sinon, ou s'il n'y a aucune enchère, elle se termine sans acquéreur. | Clôture |
| I12 | Une vente annulée ou clôturée est dans un état final : toute opération ultérieure est refusée. | Toutes |

### Règles hors de l'agrégat Vente

- **Un objet ne peut être mis que dans une seule vente non terminée à la fois.** Cette règle concerne plusieurs ventes : elle ne peut donc pas être garantie par une seule Vente. Elle est vérifiée à la création, par un service du domaine qui interroge les ventes existantes.
- **Seul le propriétaire d'un objet peut le mettre en vente.** Elle est vérifiée à la création, à partir de l'agrégat Objet.
- **Quand la vente est adjugée, l'objet change de propriétaire.** Cela se fait sur l’Objet, en réaction à l'événement « Vente adjugée ».

## 5 - Une représentation du cycle de vie d'une vente

On représente le cycle de vie d’une vente aux enchère par la machine à états suivante :

![Cycle de vie d'une vente](docs/images/cycle-de-vie-vente.png)

## 6 - Une justification succincte de vos principaux choix de conception

→ La vente est le seul agrégat du modèle :

- **Toutes les règles portent sur une vente et ses enchères** : elles sont vérifiées ensemble par la racine Vente, seul point d'entrée (créer, enchérir, annuler, clôturer). Une opération invalide est refusée sans modifier la vente.
- **L'enchère est interne à la vente** : elle n'a pas de sens seule, et l'accepter modifie la vente (meilleure enchère, prolongation, annulation impossible).
- **Les objets-valeurs** (montant, période, conditions de vente) empêchent de construire des valeurs invalides et sont immuables.
- **Particulier et Objet sont référencés par identifiant** : sans invariant propre, ils restent hors de l'agrégat.

→ Tous les utilisateurs sont des “Particuliers” :

- **Un rôle dépend d'une vente, pas de la personne** : un même particulier peut être vendeur d'une vente et enchérisseur sur une autre. Un rôle n'a pas d'identité propre : en faire des entités dupliquerait la personne.
- **On retrouve les rôles grâce aux références** : ”vendeurId” dans la vente, ”encherisseurId” dans l'enchère, ”aquereurId” dans le résultat, calculé à la clôture.
- **Les règles sur les rôles sont vérifiées par la vente** : par exemple “le vendeur ne peut pas enchérir” devient “encherriseurId ≠ vendeurId” (invariant numéro 6).
