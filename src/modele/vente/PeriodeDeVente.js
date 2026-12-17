import { ErreurVenteInvalide } from '../erreurs.js';
import { versDate } from '../commun/dates.js';

// Objet-valeur immuable : période prévue de la vente, fixée par le vendeur.
// Invariant : date d'ouverture < date de clôture.
// La date de clôture effective (repoussée par les enchères de dernière minute) est portée par la Vente.
export class PeriodeDeVente {
  #dateOuverture;
  #dateCloture;

  constructor({ dateOuverture, dateCloture }) {
    const ouverture = versDate(dateOuverture, 'dateOuverture', ErreurVenteInvalide);
    const cloture = versDate(dateCloture, 'dateCloture', ErreurVenteInvalide);
    if (ouverture.getTime() >= cloture.getTime()) {
      throw new ErreurVenteInvalide('La date d\'ouverture doit être antérieure à la date de clôture');
    }
    this.#dateOuverture = ouverture;
    this.#dateCloture = cloture;
  }

  get dateOuverture() { return new Date(this.#dateOuverture); }
  get dateCloture() { return new Date(this.#dateCloture); }

  egale(autre) {
    return autre instanceof PeriodeDeVente
      && autre.dateOuverture.getTime() === this.#dateOuverture.getTime()
      && autre.dateCloture.getTime() === this.#dateCloture.getTime();
  }
}
