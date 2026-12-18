-- Données de démonstration (fictives)

INSERT INTO particuliers (nom, prenom, email) VALUES
    ('Martin', 'Alice', 'alice.martin@example.test'),
    ('Durand', 'Bruno', 'bruno.durand@example.test'),
    ('Petit', 'Chloé', 'chloe.petit@example.test');

INSERT INTO objets (proprietaire_id, titre, description) VALUES
    (1, 'Vélo de route', 'Cadre aluminium, taille M'),
    (1, 'Guitare acoustique', 'Bon état, avec housse'),
    (2, 'Appareil photo argentique', 'Années 1980, fonctionne');

-- Montants en centimes. Dates relatives au premier démarrage de la base.
-- Vente 1 : ouverte, avec deux enchères (départ 100 €, incrément 5 €, réserve 150 €)
-- Vente 2 : créée, ouvre dans un jour, sans prix de réserve
INSERT INTO ventes (vendeur_id, objet_id, prix_depart, increment_minimal, prix_reserve,
                    date_ouverture, date_cloture, date_cloture_effective, statut) VALUES
    (1, 1, 10000, 500, 15000, now() - interval '1 day', now() + interval '7 days', now() + interval '7 days', 'OUVERTE'),
    (2, 3, 5000, 200, NULL, now() + interval '1 day', now() + interval '3 days', now() + interval '3 days', 'CREEE');

INSERT INTO encheres (vente_id, encherisseur_id, montant, deposee_le) VALUES
    (1, 2, 10000, now() - interval '20 hours'),
    (1, 3, 10500, now() - interval '2 hours');
