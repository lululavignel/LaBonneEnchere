import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { Vente } from '../../../src/modele/vente/Vente.js';
import { StatutVente } from '../../../src/modele/vente/StatutVente.js';
import {
  ErreurActionNonAutorisee,
  ErreurEnchereRefusee,
  ErreurMontantInvalide,
  ErreurTransitionInterdite,
  ErreurVenteInvalide,
} from '../../../src/modele/erreurs.js';

const VENDEUR = 1;
const ALICE = 2;
const BRUNO = 3;

const avantOuverture = new Date('2026-03-01T09:00:00Z');
const ouverture = new Date('2026-03-01T10:00:00Z');
const pendant = new Date('2026-03-01T11:00:00Z');
const cloture = new Date('2026-03-01T12:00:00Z');
const apres = new Date('2026-03-01T13:00:00Z');

// Prix en centimes : départ 10,00 €, incrément 1,00 €, réserve 20,00 €
const donneesValides = {
  vendeurId: VENDEUR, objetId: 10, prixDepart: 1000, incrementMinimal: 100, prixReserve: 2000,
  dateOuverture: ouverture, dateCloture: cloture,
};

function nouvelleVente(surcharges = {}) {
  return Vente.creer({ ...donneesValides, ...surcharges });
}

function minutesAvant(date, minutes) {
  return new Date(date.getTime() - minutes * 60 * 1000);
}

// Capture l'état observable d'une vente, pour vérifier qu'une opération refusée ne l'a pas modifié
function etat(vente) {
  return {
    statut: vente.statut,
    encheres: vente.encheres.map((e) => [e.encherisseurId, e.montant.valeur]),
    cloture: vente.dateClotureEffective.getTime(),
    resultat: vente.resultat,
  };
}

describe('création (I1)', () => {
  test('créer une vente la place dans l\'état CREEE, sans enchère ni résultat', () => {
    const vente = nouvelleVente();

    assert.equal(vente.statut, StatutVente.CREEE);
    assert.equal(vente.id, null);
    assert.equal(vente.encheres.length, 0);
    assert.equal(vente.resultat, null);
    assert.equal(vente.conditions.prixDepart.valeur, 1000);
    assert.deepEqual(vente.dateClotureEffective, cloture);
  });

  test('le prix de réserve est facultatif', () => {
    assert.equal(nouvelleVente({ prixReserve: null }).conditions.prixReserve, null);
  });

  test('impossible de créer une vente avec un prix de départ, un incrément ou une réserve non strictement positifs', () => {
    assert.throws(() => nouvelleVente({ prixDepart: 0 }), ErreurMontantInvalide);
    assert.throws(() => nouvelleVente({ incrementMinimal: -100 }), ErreurMontantInvalide);
    assert.throws(() => nouvelleVente({ prixReserve: 0 }), ErreurMontantInvalide);
    assert.throws(() => nouvelleVente({ prixDepart: 10.5 }), ErreurMontantInvalide);
  });

  test('impossible de créer une vente dont la date d\'ouverture n\'est pas antérieure à la clôture', () => {
    assert.throws(() => nouvelleVente({ dateOuverture: cloture, dateCloture: ouverture }), ErreurVenteInvalide);
    assert.throws(() => nouvelleVente({ dateOuverture: cloture, dateCloture: cloture }), ErreurVenteInvalide);
  });

  test('impossible de créer une vente sans vendeur, sans objet ou avec une date invalide', () => {
    assert.throws(() => nouvelleVente({ vendeurId: 0 }), ErreurVenteInvalide);
    assert.throws(() => nouvelleVente({ objetId: '10' }), ErreurVenteInvalide);
    assert.throws(() => nouvelleVente({ dateOuverture: 'pas une date' }), ErreurVenteInvalide);
  });
});

describe('ouverture', () => {
  test('ouvrir une vente à partir de sa date d\'ouverture', () => {
    const vente = nouvelleVente();

    vente.ouvrir(ouverture);

    assert.equal(vente.statut, StatutVente.OUVERTE);
  });

  test('impossible d\'ouvrir une vente avant sa date d\'ouverture', () => {
    assert.throws(() => nouvelleVente().ouvrir(avantOuverture), ErreurTransitionInterdite);
  });
});

describe('dépôt d\'une enchère (I3 à I8)', () => {
  test('la première enchère au prix de départ est acceptée et ouvre la vente', () => {
    const vente = nouvelleVente();

    const enchere = vente.deposerEnchere({ encherisseurId: ALICE, montant: 1000 }, pendant);

    assert.equal(enchere.montant.valeur, 1000);
    assert.equal(vente.statut, StatutVente.OUVERTE);
    assert.equal(vente.meilleureEnchere.encherisseurId, ALICE);
    assert.equal(vente.montantMinimumProchaineEnchere.valeur, 1100);
  });

  test('la première enchère doit être au moins égale au prix de départ (I4)', () => {
    const vente = nouvelleVente();

    assert.throws(() => vente.deposerEnchere({ encherisseurId: ALICE, montant: 999 }, pendant), ErreurEnchereRefusee);
  });

  test('une enchère suivante doit dépasser la meilleure d\'au moins l\'incrément minimal (I5)', () => {
    const vente = nouvelleVente();
    vente.deposerEnchere({ encherisseurId: ALICE, montant: 1000 }, pendant);

    assert.throws(() => vente.deposerEnchere({ encherisseurId: BRUNO, montant: 1099 }, pendant), ErreurEnchereRefusee);
    vente.deposerEnchere({ encherisseurId: BRUNO, montant: 1100 }, pendant);
    assert.equal(vente.meilleureEnchere.encherisseurId, BRUNO);
  });

  test('le vendeur ne peut pas enchérir sur sa propre vente (I6)', () => {
    assert.throws(
      () => nouvelleVente().deposerEnchere({ encherisseurId: VENDEUR, montant: 5000 }, pendant),
      ErreurEnchereRefusee,
    );
  });

  test('une enchère n\'est acceptée que pendant la période d\'ouverture (I3)', () => {
    const vente = nouvelleVente();

    assert.throws(() => vente.deposerEnchere({ encherisseurId: ALICE, montant: 1000 }, avantOuverture), ErreurEnchereRefusee);
    assert.throws(() => vente.deposerEnchere({ encherisseurId: ALICE, montant: 1000 }, cloture), ErreurEnchereRefusee);
    assert.throws(() => vente.deposerEnchere({ encherisseurId: ALICE, montant: 1000 }, apres), ErreurEnchereRefusee);
  });

  test('une enchère dans les deux dernières minutes repousse la clôture de deux minutes (I7)', () => {
    const vente = nouvelleVente();

    vente.deposerEnchere({ encherisseurId: ALICE, montant: 1000 }, minutesAvant(cloture, 1));

    assert.deepEqual(vente.dateClotureEffective, new Date('2026-03-01T12:02:00Z'));
  });

  test('la prolongation peut s\'appliquer plusieurs fois et une enchère est acceptée pendant la prolongation (I7)', () => {
    const vente = nouvelleVente();
    vente.deposerEnchere({ encherisseurId: ALICE, montant: 1000 }, minutesAvant(cloture, 1)); // clôture → 12:02
    vente.deposerEnchere({ encherisseurId: BRUNO, montant: 1100 }, new Date('2026-03-01T12:01:00Z')); // → 12:04

    assert.deepEqual(vente.dateClotureEffective, new Date('2026-03-01T12:04:00Z'));
    assert.deepEqual(vente.periode.dateCloture, cloture); // la clôture prévue ne change pas
  });

  test('une enchère plus de deux minutes avant la clôture ne la repousse pas', () => {
    const vente = nouvelleVente();

    vente.deposerEnchere({ encherisseurId: ALICE, montant: 1000 }, minutesAvant(cloture, 3));

    assert.deepEqual(vente.dateClotureEffective, cloture);
  });

  test('une enchère refusée ne modifie pas la vente (I8)', () => {
    const vente = nouvelleVente();
    vente.deposerEnchere({ encherisseurId: ALICE, montant: 1000 }, pendant);
    const avant = etat(vente);

    assert.throws(() => vente.deposerEnchere({ encherisseurId: BRUNO, montant: 1050 }, minutesAvant(cloture, 1)));
    assert.throws(() => vente.deposerEnchere({ encherisseurId: VENDEUR, montant: 5000 }, minutesAvant(cloture, 1)));

    assert.deepEqual(etat(vente), avant);
  });

  test('la liste des enchères exposée est une copie', () => {
    const vente = nouvelleVente();
    vente.deposerEnchere({ encherisseurId: ALICE, montant: 1000 }, pendant);

    vente.encheres.pop();

    assert.equal(vente.encheres.length, 1);
  });
});

describe('annulation (I9)', () => {
  test('le vendeur peut annuler sa vente avant l\'ouverture', () => {
    const vente = nouvelleVente();

    vente.annuler(VENDEUR, avantOuverture);

    assert.equal(vente.statut, StatutVente.ANNULEE);
  });

  test('le vendeur peut annuler une vente ouverte sans enchère', () => {
    const vente = nouvelleVente();
    vente.ouvrir(ouverture);

    vente.annuler(VENDEUR, pendant);

    assert.equal(vente.statut, StatutVente.ANNULEE);
  });

  test('seul le vendeur peut annuler sa vente', () => {
    assert.throws(() => nouvelleVente().annuler(ALICE, pendant), ErreurActionNonAutorisee);
  });

  test('impossible d\'annuler une vente qui a reçu une enchère', () => {
    const vente = nouvelleVente();
    vente.deposerEnchere({ encherisseurId: ALICE, montant: 1000 }, pendant);

    assert.throws(() => vente.annuler(VENDEUR, pendant), ErreurTransitionInterdite);
    assert.equal(vente.statut, StatutVente.OUVERTE);
  });

  test('impossible d\'annuler une vente dont la période est terminée ou qui est clôturée', () => {
    const vente = nouvelleVente();
    assert.throws(() => vente.annuler(VENDEUR, apres), ErreurTransitionInterdite);

    vente.cloturer(apres);
    assert.throws(() => vente.annuler(VENDEUR, apres), ErreurTransitionInterdite);
  });
});

describe('clôture et résultat (I10, I11)', () => {
  test('la vente est adjugée au meilleur enchérisseur quand la réserve est atteinte', () => {
    const vente = nouvelleVente();
    vente.deposerEnchere({ encherisseurId: ALICE, montant: 1500 }, pendant);
    vente.deposerEnchere({ encherisseurId: BRUNO, montant: 2000 }, pendant);

    const resultat = vente.cloturer(apres);

    assert.equal(vente.statut, StatutVente.CLOTUREE);
    assert.equal(resultat.estAdjugee, true);
    assert.equal(resultat.acquereurId, BRUNO);
    assert.equal(resultat.montant.valeur, 2000);
  });

  test('la vente se termine sans acquéreur quand la réserve n\'est pas atteinte', () => {
    const vente = nouvelleVente();
    vente.deposerEnchere({ encherisseurId: ALICE, montant: 1900 }, pendant);

    const resultat = vente.cloturer(apres);

    assert.equal(resultat.estAdjugee, false);
    assert.equal(resultat.acquereurId, null);
  });

  test('la vente se termine sans acquéreur quand il n\'y a aucune enchère', () => {
    const vente = nouvelleVente();

    assert.equal(vente.cloturer(apres).estAdjugee, false);
    assert.equal(vente.statut, StatutVente.CLOTUREE);
  });

  test('sans prix de réserve, la meilleure enchère l\'emporte', () => {
    const vente = nouvelleVente({ prixReserve: null });
    vente.deposerEnchere({ encherisseurId: ALICE, montant: 1000 }, pendant);

    assert.equal(vente.cloturer(apres).acquereurId, ALICE);
  });

  test('impossible de clôturer avant la date de clôture effective, prolongations comprises (I10)', () => {
    const vente = nouvelleVente();
    vente.deposerEnchere({ encherisseurId: ALICE, montant: 1000 }, minutesAvant(cloture, 1)); // → 12:02

    assert.throws(() => vente.cloturer(pendant), ErreurTransitionInterdite);
    assert.throws(() => vente.cloturer(new Date('2026-03-01T12:01:00Z')), ErreurTransitionInterdite);
    assert.equal(vente.cloturer(new Date('2026-03-01T12:02:00Z')).acquereurId, null); // réserve non atteinte
  });

  test('une vente ne peut être clôturée qu\'une seule fois (I10)', () => {
    const vente = nouvelleVente();
    vente.cloturer(apres);

    assert.throws(() => vente.cloturer(apres), ErreurTransitionInterdite);
  });
});

describe('états finaux (I12)', () => {
  test('une vente clôturée refuse toute opération sans être modifiée', () => {
    const vente = nouvelleVente();
    vente.deposerEnchere({ encherisseurId: ALICE, montant: 2500 }, pendant);
    vente.cloturer(apres);
    const avant = etat(vente);

    assert.throws(() => vente.deposerEnchere({ encherisseurId: BRUNO, montant: 9000 }, apres), ErreurTransitionInterdite);
    assert.throws(() => vente.annuler(VENDEUR, apres), ErreurTransitionInterdite);
    assert.throws(() => vente.ouvrir(apres), ErreurTransitionInterdite);

    assert.deepEqual(etat(vente), avant);
    assert.equal(vente.estTerminee, true);
  });

  test('une vente annulée refuse toute opération', () => {
    const vente = nouvelleVente();
    vente.annuler(VENDEUR, avantOuverture);

    assert.throws(() => vente.deposerEnchere({ encherisseurId: ALICE, montant: 1000 }, pendant), ErreurTransitionInterdite);
    assert.throws(() => vente.cloturer(apres), ErreurTransitionInterdite);
  });
});

describe('reconstitution depuis le dépôt', () => {
  const venteOuverte = {
    ...donneesValides, id: 5, statut: StatutVente.OUVERTE, dateClotureEffective: '2026-03-01T12:02:00Z',
    encheres: [
      { id: 2, encherisseurId: BRUNO, montant: 1100, deposeeLe: '2026-03-01T11:59:00Z' },
      { id: 1, encherisseurId: ALICE, montant: 1000, deposeeLe: '2026-03-01T11:00:00Z' },
    ],
  };

  test('reconstituer une vente conserve son état et trie ses enchères par montant', () => {
    const vente = new Vente(venteOuverte);

    assert.equal(vente.id, 5);
    assert.deepEqual(vente.encheres.map((e) => e.id), [1, 2]);
    assert.equal(vente.meilleureEnchere.encherisseurId, BRUNO);
    assert.deepEqual(vente.dateClotureEffective, new Date('2026-03-01T12:02:00Z'));
  });

  test('reconstituer une vente clôturée vérifie que le résultat correspond à la meilleure enchère', () => {
    const cloturee = { ...venteOuverte, statut: StatutVente.CLOTUREE, encheres: [{ encherisseurId: ALICE, montant: 2500, deposeeLe: pendant }] };

    assert.equal(new Vente({ ...cloturee, acquereurId: ALICE, montantAdjuge: 2500 }).resultat.acquereurId, ALICE);
    assert.throws(() => new Vente({ ...cloturee, acquereurId: BRUNO, montantAdjuge: 2500 }), ErreurVenteInvalide);
    assert.throws(() => new Vente(cloturee), ErreurVenteInvalide);
  });

  test('impossible de reconstituer une vente incohérente', () => {
    // enchères qui ne respectent pas l'incrément minimal
    assert.throws(() => new Vente({ ...venteOuverte, encheres: [
      { encherisseurId: ALICE, montant: 1000, deposeeLe: pendant },
      { encherisseurId: BRUNO, montant: 1050, deposeeLe: pendant },
    ] }), ErreurVenteInvalide);
    // enchère du vendeur
    assert.throws(() => new Vente({ ...venteOuverte, encheres: [{ encherisseurId: VENDEUR, montant: 1000, deposeeLe: pendant }] }), ErreurVenteInvalide);
    // vente annulée avec enchère
    assert.throws(() => new Vente({ ...venteOuverte, statut: StatutVente.ANNULEE }), ErreurVenteInvalide);
    // acquéreur sur une vente non clôturée
    assert.throws(() => new Vente({ ...venteOuverte, acquereurId: BRUNO, montantAdjuge: 1100 }), ErreurVenteInvalide);
    // clôture effective antérieure à la clôture prévue
    assert.throws(() => new Vente({ ...venteOuverte, dateClotureEffective: pendant }), ErreurVenteInvalide);
    // statut inconnu
    assert.throws(() => new Vente({ ...venteOuverte, statut: 'TERMINEE' }), ErreurVenteInvalide);
  });
});
