-- Schéma initial de la plateforme d'enchères, dérivé du modèle du domaine (dossier de conceptualisation)
--
-- Agrégat Vente : ventes (racine) + encheres (entités internes).
-- Particulier et Objet sont référencés par identifiant.
-- Les rôles (vendeur, enchérisseur, acquéreur) sont des colonnes qui pointent vers particuliers.

CREATE TYPE statut_vente AS ENUM ('CREEE', 'OUVERTE', 'CLOTUREE', 'ANNULEE');

CREATE TABLE particuliers (
    id       SERIAL PRIMARY KEY,
    nom      VARCHAR(100) NOT NULL,
    prenom   VARCHAR(100) NOT NULL,
    email    VARCHAR(255) NOT NULL UNIQUE,
    cree_le  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE objets (
    id               SERIAL PRIMARY KEY,
    proprietaire_id  INTEGER NOT NULL REFERENCES particuliers(id),
    titre            VARCHAR(150) NOT NULL,
    description      TEXT,
    cree_le          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Montants en centimes
CREATE TABLE ventes (
    id                      SERIAL PRIMARY KEY,
    vendeur_id              INTEGER NOT NULL REFERENCES particuliers(id),
    objet_id                INTEGER NOT NULL REFERENCES objets(id),
    -- Conditions de vente (immuables après la création)
    prix_depart             INTEGER NOT NULL CHECK (prix_depart > 0),
    increment_minimal       INTEGER NOT NULL CHECK (increment_minimal > 0),
    prix_reserve            INTEGER CHECK (prix_reserve > 0),
    date_ouverture          TIMESTAMPTZ NOT NULL,
    date_cloture            TIMESTAMPTZ NOT NULL,
    -- État de la vente
    date_cloture_effective  TIMESTAMPTZ NOT NULL, -- repoussée de 2 min par une enchère dans les 2 dernières minutes
    statut                  statut_vente NOT NULL DEFAULT 'CREEE',
    -- Résultat (renseigné à la clôture si la vente est adjugée)
    acquereur_id            INTEGER REFERENCES particuliers(id),
    montant_adjuge          INTEGER CHECK (montant_adjuge > 0),
    cree_le                 TIMESTAMPTZ NOT NULL DEFAULT now(),
    mis_a_jour_le           TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (date_ouverture < date_cloture),
    CHECK (date_cloture_effective >= date_cloture),
    CHECK ((acquereur_id IS NULL) = (montant_adjuge IS NULL))
);

-- Enchères acceptées d'une vente (les enchères refusées ne sont pas enregistrées)
CREATE TABLE encheres (
    id               SERIAL PRIMARY KEY,
    vente_id         INTEGER NOT NULL REFERENCES ventes(id) ON DELETE CASCADE,
    encherisseur_id  INTEGER NOT NULL REFERENCES particuliers(id),
    montant          INTEGER NOT NULL CHECK (montant > 0),
    deposee_le       TIMESTAMPTZ NOT NULL,
    UNIQUE (vente_id, montant)
);

-- Un objet ne peut être que dans une seule vente non terminée à la fois
CREATE UNIQUE INDEX idx_ventes_objet_en_cours ON ventes (objet_id) WHERE statut IN ('CREEE', 'OUVERTE');

CREATE INDEX idx_ventes_vendeur ON ventes (vendeur_id);
CREATE INDEX idx_ventes_statut ON ventes (statut);
CREATE INDEX idx_encheres_vente ON encheres (vente_id, montant DESC);
