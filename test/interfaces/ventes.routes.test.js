import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

import { gestionnaireErreurs } from '../../src/interfaces/http/middlewares/gestionErreurs.js';

import { routeurVentes } from '../../src/interfaces/http/routes/vente.routes.js';
import { ServiceVente } from '../../src/application/vente/ServiceVente.js';
import { Vente } from '../../src/modele/vente/Vente.js';
import { Objet } from '../../src/modele/objet/Objet.js';

// Dépôt en mémoire : teste la route et le service sans base de données
class DepotVenteEnMemoire {
  constructor(ventes) { this.ventes = ventes; }
  async getAll() { return this.ventes; }
  async getById(id) { return this.ventes.find((vente) => vente.id === id) ?? null; }
  async existeVenteEnCoursPourObjet(objetId) {
    return this.ventes.some((vente) => vente.objetId === objetId && !vente.estTerminee);
  }
  // Comme le dépôt PostgreSQL : applique la modification, rien n'est changé si elle lève une erreur
  async modifier(id, modification) {
    const vente = await this.getById(id);
    if (!vente) return null;
    await modification(vente);
    return vente;
  }
  // Comme la base : attribue un id et renvoie la vente reconstituée
  async creer(vente) {
    const id = Math.max(0, ...this.ventes.map((v) => v.id ?? 0)) + 1;
    const { conditions, periode } = vente;
    const enregistree = new Vente({
      id, vendeurId: vente.vendeurId, objetId: vente.objetId,
      prixDepart: conditions.prixDepart.valeur, incrementMinimal: conditions.incrementMinimal.valeur,
      prixReserve: conditions.prixReserve?.valeur ?? null,
      dateOuverture: periode.dateOuverture, dateCloture: periode.dateCloture, statut: vente.statut,
    });
    this.ventes.push(enregistree);
    return enregistree;
  }
}

class DepotObjetEnMemoire {
  constructor(objets) { this.objets = objets; }
  async getById(id) { return this.objets.find((objet) => objet.id === id) ?? null; }
  async enregistrer(objet) {
    this.objets = this.objets.map((o) => (o.id === objet.id ? objet : o));
  }
}

// Objet 1 (Alice) déjà dans la vente ouverte ; objets 2 et 4 (Bruno) libres ; objet 3 (Bruno) dans la vente créée
const objets = [
  new Objet({ id: 1, proprietaireId: 1, titre: 'Vélo' }),
  new Objet({ id: 2, proprietaireId: 2, titre: 'Appareil photo' }),
  new Objet({ id: 3, proprietaireId: 2, titre: 'Lampe' }),
  new Objet({ id: 4, proprietaireId: 2, titre: 'Guitare' }),
];

const venteOuverte = new Vente({
  id: 1, vendeurId: 1, objetId: 1, prixDepart: 10000, incrementMinimal: 500, prixReserve: 15000,
  dateOuverture: '2026-03-01T10:00:00Z', dateCloture: '2026-03-08T10:00:00Z', statut: 'OUVERTE',
  encheres: [
    { id: 1, encherisseurId: 2, montant: 10000, deposeeLe: '2026-03-02T10:00:00Z' },
    { id: 2, encherisseurId: 3, montant: 10500, deposeeLe: '2026-03-03T10:00:00Z' },
  ],
});
const venteCreee = Vente.creer({
  vendeurId: 2, objetId: 3, prixDepart: 5000, incrementMinimal: 200,
  dateOuverture: '2026-04-01T10:00:00Z', dateCloture: '2026-04-03T10:00:00Z',
});

const venteAnnulee = new Vente({
  id: 3, vendeurId: 3, objetId: 5, prixDepart: 2000, incrementMinimal: 100,
  dateOuverture: '2026-03-01T10:00:00Z', dateCloture: '2026-03-08T10:00:00Z', statut: 'ANNULEE',
});

// Horloge réglable par les tests (par défaut : pendant la période de la vente ouverte)
let maintenant = new Date('2026-03-05T10:00:00Z');

const application = express();
application.use(express.json());
const depotVente = new DepotVenteEnMemoire([venteOuverte, venteCreee, venteAnnulee]);
application.use('/api/ventes', routeurVentes(new ServiceVente(depotVente, new DepotObjetEnMemoire(objets), () => maintenant)));
application.use(gestionnaireErreurs);
const serveur = application.listen(0);
const urlBase = `http://localhost:${serveur.address().port}`;

after(() => serveur.close());

test('GET /api/ventes liste toutes les ventes', async () => {
  const reponse = await fetch(`${urlBase}/api/ventes`);
  const ventes = await reponse.json();

  assert.equal(reponse.status, 200);
  assert.equal(ventes.length, 3);
  assert.deepEqual(ventes.map((v) => v.statut), ['OUVERTE', 'CREEE', 'ANNULEE']);
});

test('chaque vente est renvoyée avec ses conditions, ses enchères et sa prochaine enchère minimale', async () => {
  const [vente] = await (await fetch(`${urlBase}/api/ventes`)).json();

  assert.deepEqual(vente.conditions, {
    prixDepart: 10000,
    incrementMinimal: 500,
    prixReserve: 15000,
    dateOuverture: '2026-03-01T10:00:00.000Z',
    dateCloture: '2026-03-08T10:00:00.000Z',
  });
  assert.equal(vente.dateClotureEffective, '2026-03-08T10:00:00.000Z');
  assert.equal(vente.encheres.length, 2);
  assert.deepEqual(vente.meilleureEnchere, { id: 2, encherisseurId: 3, montant: 10500, deposeeLe: '2026-03-03T10:00:00.000Z' });
  assert.equal(vente.montantMinimumProchaineEnchere, 11000);
  assert.equal(vente.resultat, null);
});

test('une vente sans enchère ni prix de réserve est renvoyée avec des valeurs nulles', async () => {
  const [, vente] = await (await fetch(`${urlBase}/api/ventes`)).json();

  assert.equal(vente.id, null);
  assert.equal(vente.conditions.prixReserve, null);
  assert.equal(vente.meilleureEnchere, null);
  assert.equal(vente.montantMinimumProchaineEnchere, 5000);
});

test('GET /api/ventes/:id renvoie la vente demandée', async () => {
  const reponse = await fetch(`${urlBase}/api/ventes/1`);
  const vente = await reponse.json();

  assert.equal(reponse.status, 200);
  assert.equal(vente.id, 1);
  assert.equal(vente.statut, 'OUVERTE');
  assert.equal(vente.encheres.length, 2);
});

test('GET /api/ventes/:id renvoie 404 si la vente n\'existe pas', async () => {
  const reponse = await fetch(`${urlBase}/api/ventes/999`);

  assert.equal(reponse.status, 404);
  assert.match((await reponse.json()).erreur, /Vente 999 introuvable/);
});

test('GET /api/ventes/:id renvoie 400 si l\'identifiant est invalide', async () => {
  for (const id of ['abc', '0', '-3', '1.5']) {
    const reponse = await fetch(`${urlBase}/api/ventes/${id}`);
    assert.equal(reponse.status, 400, `id ${id}`);
  }
});

// ---------- POST /api/ventes ----------

const nouvelleVente = {
  vendeurId: 2, objetId: 2, prixDepart: 3000, incrementMinimal: 100, prixReserve: 5000,
  dateOuverture: '2026-05-01T10:00:00Z', dateCloture: '2026-05-08T10:00:00Z',
};

function poster(corps) {
  return fetch(`${urlBase}/api/ventes`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps),
  });
}

test('POST /api/ventes crée une vente au statut CREEE et la renvoie avec son id', async () => {
  const reponse = await poster(nouvelleVente);
  const vente = await reponse.json();

  assert.equal(reponse.status, 201);
  assert.equal(reponse.headers.get('location'), `/api/ventes/${vente.id}`);
  assert.equal(vente.statut, 'CREEE');
  assert.equal(vente.vendeurId, 2);
  assert.equal(vente.objetId, 2);
  assert.deepEqual(vente.conditions, {
    prixDepart: 3000, incrementMinimal: 100, prixReserve: 5000,
    dateOuverture: '2026-05-01T10:00:00.000Z', dateCloture: '2026-05-08T10:00:00.000Z',
  });
  assert.equal(vente.dateClotureEffective, '2026-05-08T10:00:00.000Z');
  assert.deepEqual(vente.encheres, []);
  assert.equal((await fetch(`${urlBase}/api/ventes/${vente.id}`)).status, 200);
});

test('POST /api/ventes renvoie 409 si l\'objet est déjà dans une vente en cours', async () => {
  const reponse = await poster({ ...nouvelleVente, vendeurId: 1, objetId: 1 });

  assert.equal(reponse.status, 409);
});

test('POST /api/ventes renvoie 403 si le vendeur n\'est pas propriétaire de l\'objet', async () => {
  const reponse = await poster({ ...nouvelleVente, vendeurId: 3, objetId: 3 });

  assert.equal(reponse.status, 403);
});

test('POST /api/ventes renvoie 404 si l\'objet n\'existe pas', async () => {
  const reponse = await poster({ ...nouvelleVente, objetId: 999 });

  assert.equal(reponse.status, 404);
});

test('POST /api/ventes renvoie 400 si les conditions de vente sont invalides', async () => {
  // Objet 4 : libre, pour que seules les conditions soient en cause
  const valide = { ...nouvelleVente, objetId: 4 };
  const cas = [
    { ...valide, vendeurId: 'deux' },
    { ...valide, objetId: undefined },
    { ...valide, prixDepart: 0 },
    { ...valide, incrementMinimal: 10.5 },
    { ...valide, dateCloture: '2026-04-01T10:00:00Z' }, // clôture avant ouverture
    { ...valide, dateOuverture: 'pas une date' },
  ];
  for (const corps of cas) {
    assert.equal((await poster(corps)).status, 400, JSON.stringify(corps));
  }
});

test('POST /api/ventes renvoie 400 si le corps n\'est pas du JSON valide', async () => {
  const reponse = await fetch(`${urlBase}/api/ventes`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{ pas du json',
  });

  assert.equal(reponse.status, 400);
});

// ---------- POST /api/ventes/:id/encheres ----------

function encherir(venteId, corps) {
  return fetch(`${urlBase}/api/ventes/${venteId}/encheres`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps),
  });
}

test('POST /api/ventes/:id/encheres accepte une enchère et renvoie la vente mise à jour', async () => {
  maintenant = new Date('2026-03-05T10:00:00Z');

  const reponse = await encherir(1, { encherisseurId: 2, montant: 11000 });
  const vente = await reponse.json();

  assert.equal(reponse.status, 201);
  assert.equal(vente.encheres.length, 3);
  assert.equal(vente.meilleureEnchere.montant, 11000);
  assert.equal(vente.meilleureEnchere.encherisseurId, 2);
  assert.equal(vente.meilleureEnchere.deposeeLe, '2026-03-05T10:00:00.000Z');
  assert.equal(vente.montantMinimumProchaineEnchere, 11500);
  assert.equal(vente.dateClotureEffective, '2026-03-08T10:00:00.000Z');
});

test('une enchère dans les deux dernières minutes repousse la clôture de deux minutes (I7)', async () => {
  maintenant = new Date('2026-03-08T09:59:00Z');

  const vente = await (await encherir(1, { encherisseurId: 3, montant: 11500 })).json();

  assert.equal(vente.dateClotureEffective, '2026-03-08T10:02:00.000Z');
});

test('une enchère refusée par les règles de la vente renvoie 400 et ne change rien', async () => {
  maintenant = new Date('2026-03-08T10:00:00Z');
  const cas = [
    { encherisseurId: 2, montant: 11600 }, // inférieure à la meilleure (11500) + incrément (500)
    { encherisseurId: 1, montant: 20000 }, // le vendeur enchérit sur sa propre vente (I6)
    { encherisseurId: 'deux', montant: 20000 },
    { encherisseurId: 2, montant: -5 },
  ];
  for (const corps of cas) {
    assert.equal((await encherir(1, corps)).status, 400, JSON.stringify(corps));
  }
  maintenant = new Date('2026-03-08T10:02:00Z'); // à la clôture effective (prolongée) : trop tard (I3)
  assert.equal((await encherir(1, { encherisseurId: 2, montant: 20000 })).status, 400);

  const vente = await (await fetch(`${urlBase}/api/ventes/1`)).json();
  assert.equal(vente.encheres.length, 4);
  assert.equal(vente.meilleureEnchere.montant, 11500);
});

test('POST /api/ventes/:id/encheres renvoie 409 sur une vente terminée (I12)', async () => {
  maintenant = new Date('2026-03-05T10:00:00Z');

  assert.equal((await encherir(3, { encherisseurId: 2, montant: 5000 })).status, 409);
});

test('POST /api/ventes/:id/encheres renvoie 404 si la vente n\'existe pas, 400 si l\'id est invalide', async () => {
  assert.equal((await encherir(999, { encherisseurId: 2, montant: 5000 })).status, 404);
  assert.equal((await encherir('abc', { encherisseurId: 2, montant: 5000 })).status, 400);
});

// ---------- POST /api/ventes/:id/cloture ----------
// Application séparée, avec ses propres données, pour ne pas dépendre des tests précédents.

const depotObjetsCloture = new DepotObjetEnMemoire([
  new Objet({ id: 1, proprietaireId: 1, titre: 'Vélo' }),
  new Objet({ id: 2, proprietaireId: 1, titre: 'Lampe' }),
]);
const periodeCloture = { dateOuverture: '2026-03-01T10:00:00Z', dateCloture: '2026-03-08T10:00:00Z' };
const depotVentesCloture = new DepotVenteEnMemoire([
  // Réserve atteinte (16000 ≥ 15000) : sera adjugée à l'enchérisseur 3
  new Vente({
    id: 1, vendeurId: 1, objetId: 1, prixDepart: 10000, incrementMinimal: 500, prixReserve: 15000,
    ...periodeCloture, statut: 'OUVERTE',
    encheres: [
      { id: 1, encherisseurId: 2, montant: 10000, deposeeLe: '2026-03-02T10:00:00Z' },
      { id: 2, encherisseurId: 3, montant: 16000, deposeeLe: '2026-03-03T10:00:00Z' },
    ],
  }),
  // Réserve non atteinte (12000 < 15000) : se terminera sans acquéreur
  new Vente({
    id: 2, vendeurId: 1, objetId: 2, prixDepart: 10000, incrementMinimal: 500, prixReserve: 15000,
    ...periodeCloture, statut: 'OUVERTE',
    encheres: [{ id: 3, encherisseurId: 2, montant: 12000, deposeeLe: '2026-03-02T10:00:00Z' }],
  }),
]);
let maintenantCloture = new Date('2026-03-08T10:00:00Z');

const applicationCloture = express();
applicationCloture.use(express.json());
applicationCloture.use('/api/ventes', routeurVentes(
  new ServiceVente(depotVentesCloture, depotObjetsCloture, () => maintenantCloture),
));
applicationCloture.use(gestionnaireErreurs);
const serveurCloture = applicationCloture.listen(0);
const urlCloture = `http://localhost:${serveurCloture.address().port}`;
after(() => serveurCloture.close());

const cloturer = (venteId) => fetch(`${urlCloture}/api/ventes/${venteId}/cloture`, { method: 'POST' });

test('POST /api/ventes/:id/cloture renvoie 409 avant la date de clôture effective (I10)', async () => {
  maintenantCloture = new Date('2026-03-08T09:59:59Z');

  assert.equal((await cloturer(1)).status, 409);
  assert.equal((await (await fetch(`${urlCloture}/api/ventes/1`)).json()).statut, 'OUVERTE');
});

test('une vente dont la réserve est atteinte est adjugée et l\'objet change de propriétaire', async () => {
  maintenantCloture = new Date('2026-03-08T10:00:00Z');

  const reponse = await cloturer(1);
  const vente = await reponse.json();

  assert.equal(reponse.status, 200);
  assert.equal(vente.statut, 'CLOTUREE');
  assert.deepEqual(vente.resultat, { estAdjugee: true, acquereurId: 3, montant: 16000 });
  assert.equal(vente.montantMinimumProchaineEnchere, null);
  assert.equal((await depotObjetsCloture.getById(1)).proprietaireId, 3);
});

test('une vente ne peut être clôturée qu\'une seule fois (409)', async () => {
  assert.equal((await cloturer(1)).status, 409);
});

test('une vente dont la réserve n\'est pas atteinte se termine sans acquéreur, l\'objet reste au vendeur', async () => {
  const vente = await (await cloturer(2)).json();

  assert.equal(vente.statut, 'CLOTUREE');
  assert.deepEqual(vente.resultat, { estAdjugee: false, acquereurId: null, montant: null });
  assert.equal((await depotObjetsCloture.getById(2)).proprietaireId, 1);
});

test('POST /api/ventes/:id/cloture renvoie 404 si la vente n\'existe pas, 400 si l\'id est invalide', async () => {
  assert.equal((await cloturer(999)).status, 404);
  assert.equal((await cloturer('abc')).status, 400);
});

// ---------- POST /api/ventes/:id/annulation ----------

const periodeAnnulation = { dateOuverture: '2026-03-01T10:00:00Z', dateCloture: '2026-03-08T10:00:00Z' };
const depotVentesAnnulation = new DepotVenteEnMemoire([
  new Vente({ id: 1, vendeurId: 1, objetId: 1, prixDepart: 1000, incrementMinimal: 100, ...periodeAnnulation, statut: 'OUVERTE' }),
  new Vente({
    id: 2, vendeurId: 1, objetId: 2, prixDepart: 1000, incrementMinimal: 100, ...periodeAnnulation, statut: 'OUVERTE',
    encheres: [{ id: 1, encherisseurId: 2, montant: 1000, deposeeLe: '2026-03-02T10:00:00Z' }],
  }),
  new Vente({ id: 3, vendeurId: 1, objetId: 3, prixDepart: 1000, incrementMinimal: 100, ...periodeAnnulation, statut: 'OUVERTE' }),
]);
let maintenantAnnulation = new Date('2026-03-05T10:00:00Z');

const applicationAnnulation = express();
applicationAnnulation.use(express.json());
applicationAnnulation.use('/api/ventes', routeurVentes(
  new ServiceVente(depotVentesAnnulation, new DepotObjetEnMemoire([]), () => maintenantAnnulation),
));
applicationAnnulation.use(gestionnaireErreurs);
const serveurAnnulation = applicationAnnulation.listen(0);
const urlAnnulation = `http://localhost:${serveurAnnulation.address().port}`;
after(() => serveurAnnulation.close());

const annuler = (venteId, corps) => fetch(`${urlAnnulation}/api/ventes/${venteId}/annulation`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps),
});

test('POST /api/ventes/:id/annulation renvoie 403 si le demandeur n\'est pas le vendeur', async () => {
  assert.equal((await annuler(1, { demandeurId: 2 })).status, 403);
});

test('le vendeur annule sa vente sans enchère : statut ANNULEE', async () => {
  const reponse = await annuler(1, { demandeurId: 1 });
  const vente = await reponse.json();

  assert.equal(reponse.status, 200);
  assert.equal(vente.statut, 'ANNULEE');
  assert.equal(vente.resultat, null);
});

test('une vente déjà annulée ne peut plus être annulée (409)', async () => {
  assert.equal((await annuler(1, { demandeurId: 1 })).status, 409);
});

test('une vente qui a reçu une enchère ne peut pas être annulée (409)', async () => {
  assert.equal((await annuler(2, { demandeurId: 1 })).status, 409);
  assert.equal((await (await fetch(`${urlAnnulation}/api/ventes/2`)).json()).statut, 'OUVERTE');
});

test('une vente dont la période est terminée ne peut pas être annulée (409)', async () => {
  maintenantAnnulation = new Date('2026-03-08T10:00:00Z');

  assert.equal((await annuler(3, { demandeurId: 1 })).status, 409);
});

test('POST /api/ventes/:id/annulation renvoie 400 si les données sont invalides, 404 si la vente n\'existe pas', async () => {
  assert.equal((await annuler(3, {})).status, 400);
  assert.equal((await annuler(3, { demandeurId: 'un' })).status, 400);
  assert.equal((await annuler('abc', { demandeurId: 1 })).status, 400);
  assert.equal((await annuler(999, { demandeurId: 1 })).status, 404);
});

// ---------- POST /api/ventes/:id/ouverture ----------

const periodeOuverture = { dateOuverture: '2026-03-01T10:00:00Z', dateCloture: '2026-03-08T10:00:00Z' };
const depotVentesOuverture = new DepotVenteEnMemoire([
  new Vente({ id: 1, vendeurId: 1, objetId: 1, prixDepart: 1000, incrementMinimal: 100, ...periodeOuverture, statut: 'CREEE' }),
  new Vente({ id: 2, vendeurId: 1, objetId: 2, prixDepart: 1000, incrementMinimal: 100, ...periodeOuverture, statut: 'ANNULEE' }),
]);
let maintenantOuverture = new Date('2026-03-01T09:59:59Z');

const applicationOuverture = express();
applicationOuverture.use(express.json());
applicationOuverture.use('/api/ventes', routeurVentes(
  new ServiceVente(depotVentesOuverture, new DepotObjetEnMemoire([]), () => maintenantOuverture),
));
applicationOuverture.use(gestionnaireErreurs);
const serveurOuverture = applicationOuverture.listen(0);
const urlOuverture = `http://localhost:${serveurOuverture.address().port}`;
after(() => serveurOuverture.close());

const ouvrir = (venteId) => fetch(`${urlOuverture}/api/ventes/${venteId}/ouverture`, { method: 'POST' });

test('POST /api/ventes/:id/ouverture renvoie 409 avant la date d\'ouverture', async () => {
  assert.equal((await ouvrir(1)).status, 409);
  assert.equal((await (await fetch(`${urlOuverture}/api/ventes/1`)).json()).statut, 'CREEE');
});

test('une vente créée s\'ouvre à partir de sa date d\'ouverture', async () => {
  maintenantOuverture = new Date('2026-03-01T10:00:00Z');

  const reponse = await ouvrir(1);

  assert.equal(reponse.status, 200);
  assert.equal((await reponse.json()).statut, 'OUVERTE');
});

test('une vente déjà ouverte ou terminée ne peut pas être ouverte (409)', async () => {
  assert.equal((await ouvrir(1)).status, 409);
  assert.equal((await ouvrir(2)).status, 409);
});

test('POST /api/ventes/:id/ouverture renvoie 404 si la vente n\'existe pas, 400 si l\'id est invalide', async () => {
  assert.equal((await ouvrir(999)).status, 404);
  assert.equal((await ouvrir('abc')).status, 400);
});
