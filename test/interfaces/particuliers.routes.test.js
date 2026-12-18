import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

import { ServiceParticulier } from '../../src/application/particulier/ServiceParticulier.js';
import { Particulier } from '../../src/modele/particulier/Particulier.js';
import { Objet } from '../../src/modele/objet/Objet.js';
import { Vente } from '../../src/modele/vente/Vente.js';
import { routeurParticuliers } from '../../src/interfaces/http/routes/particulier.routes.js';
import { gestionnaireErreurs } from '../../src/interfaces/http/middlewares/gestionErreurs.js';

const particuliers = [
  new Particulier({ id: 1, nom: 'Martin', prenom: 'Alice', email: 'alice@example.test' }),
  new Particulier({ id: 2, nom: 'Durand', prenom: 'Bruno', email: 'bruno@example.test' }),
  new Particulier({ id: 3, nom: 'Petit', prenom: 'Chloé', email: 'chloe@example.test' }),
  new Particulier({ id: 4, nom: 'Moreau', prenom: 'David', email: 'david@example.test' }),
];
const objets = [
  new Objet({ id: 1, proprietaireId: 2, titre: 'Vélo' }),
  new Objet({ id: 2, proprietaireId: 1, titre: 'Guitare' }),
  new Objet({ id: 3, proprietaireId: 3, titre: 'Lampe' }),
];
const conditions = {
  prixDepart: 1000, incrementMinimal: 100,
  dateOuverture: '2026-03-01T10:00:00Z', dateCloture: '2026-03-08T10:00:00Z',
};
const ventes = [
  new Vente({
    ...conditions, id: 1, vendeurId: 2, objetId: 1, statut: 'OUVERTE',
    encheres: [
      { id: 1, encherisseurId: 1, montant: 1000, deposeeLe: '2026-03-02T10:00:00Z' },
      { id: 2, encherisseurId: 3, montant: 1100, deposeeLe: '2026-03-03T10:00:00Z' },
      { id: 3, encherisseurId: 1, montant: 1200, deposeeLe: '2026-03-04T10:00:00Z' },
    ],
  }),
  new Vente({ ...conditions, id: 2, vendeurId: 1, objetId: 2, statut: 'CREEE' }),
  new Vente({
    ...conditions, id: 3, vendeurId: 2, objetId: 3, statut: 'CLOTUREE',
    encheres: [{ id: 4, encherisseurId: 1, montant: 1100, deposeeLe: '2026-03-02T10:00:00Z' }],
    acquereurId: 1, montantAdjuge: 1100,
  }),
];

const depotParticulier = {
  async getAll() { return particuliers; },
  async getById(id) { return particuliers.find((p) => p.id === id) ?? null; },
  async creer(p) {
    const particulier = new Particulier({
      id: particuliers.length + 1, nom: p.nom, prenom: p.prenom, email: p.email.valeur,
    });
    particuliers.push(particulier);
    return particulier;
  },
  async enregistrerEmail(p) { return p; },
};
const depotObjet = {
  async getByProprietaireId(id) { return objets.filter((o) => o.appartientA(id)); },
};
const depotVente = {
  async getByVendeurId(id) { return ventes.filter((v) => v.vendeurId === id); },
  async getByEncherisseurId(id) {
    return ventes.filter((v) => v.encheres.some((e) => e.encherisseurId === id));
  },
  async getByAcquereurId(id) { return ventes.filter((v) => v.resultat?.acquereurId === id); },
};

const application = express();
application.use(express.json());
application.use('/api/particuliers', routeurParticuliers(new ServiceParticulier(depotParticulier, depotObjet, depotVente)));
application.use(gestionnaireErreurs);
const serveur = application.listen(0);
const urlBase = `http://localhost:${serveur.address().port}/api/particuliers`;
after(() => serveur.close());

async function obtenir(chemin) {
  const reponse = await fetch(urlBase + chemin);
  assert.equal(reponse.status, 200);
  return reponse.json();
}

test('les relations distinguent propriétaire actuel, vendeur, enchérisseur et acquéreur', async () => {
  const possedes = await obtenir('/1/objets');
  assert.deepEqual(possedes.map((o) => o.id), [2]);

  const misesEnVente = await obtenir('/1/ventes');
  assert.deepEqual(misesEnVente.map((v) => v.id), [2]);

  const encheres = await obtenir('/1/encheres');
  assert.deepEqual(encheres.map(({ id, venteId }) => [id, venteId]), [[1, 1], [3, 1], [4, 3]]);
  assert.ok(encheres.every((e) => e.encherisseurId === 1));

  const acquisitions = await obtenir('/1/acquisitions');
  assert.deepEqual(acquisitions.map((v) => v.id), [3]);
  assert.equal(acquisitions[0].resultat.acquereurId, 1);
});

test('les relations sont vides pour un particulier sans activité et donnent 404 pour un particulier inconnu', async () => {
  for (const relation of ['objets', 'ventes', 'encheres', 'acquisitions']) {
    assert.deepEqual(await obtenir(`/4/${relation}`), []);
    assert.equal((await fetch(`${urlBase}/999/${relation}`)).status, 404);
    assert.equal((await fetch(`${urlBase}/abc/${relation}`)).status, 400);
  }
});

test('création et modification de l’email passent par le modèle Particulier', async () => {
  const reponse = await fetch(urlBase, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nom: ' Martin ', prenom: 'Emma', email: 'Emma@example.test' }),
  });
  assert.equal(reponse.status, 201);
  const particulier = await reponse.json();
  assert.equal(particulier.email, 'emma@example.test');
  assert.equal(particulier.nom, 'Martin');
  assert.equal(reponse.headers.get('location'), `/api/particuliers/${particulier.id}`);
  assert.equal((await obtenir(`/${particulier.id}`)).id, particulier.id);

  const modifie = await fetch(`${urlBase}/${particulier.id}`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'nouveau@example.test' }),
  });
  assert.equal(modifie.status, 200);
  assert.equal((await modifie.json()).email, 'nouveau@example.test');

  const invalide = await fetch(`${urlBase}/${particulier.id}`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'invalide' }),
  });
  assert.equal(invalide.status, 400);
  assert.equal((await obtenir(`/${particulier.id}`)).email, 'nouveau@example.test');
});
