import { ErreurVenteInvalide } from '../erreurs.js';
import { versDate } from '../commun/dates.js';

// Objet-valeur immuable, porté par les ConditionsDeVente : période pendant laquelle la vente accepte des enchères.
// - dateOuverture et dateCloture (prévue) sont fixées par le vendeur à la création ;
// - dateClotureEffective part de la clôture prévue et peut être repoussée (I7) par repousserCloture(),
//   qui renvoie une nouvelle période : une période existante n'est jamais modifiée.
export class PeriodeDeVente {
  #dateOuverture;
  #dateCloture;
  #dateClotureEffective;

  constructor({ dateOuverture, dateCloture, dateClotureEffective = null }) {
    const ouverture = versDate(dateOuverture, 'dateOuverture', ErreurVenteInvalide);
    const cloture = versDate(dateCloture, 'dateCloture', ErreurVenteInvalide);
    // Invariant : date d'ouverture < date de clôture.
    if (ouverture.getTime() >= cloture.getTime()) {
      throw new ErreurVenteInvalide('La date d\'ouverture doit être antérieure à la date de clôture');
    }
    // Invariant : la clôture effective ne peut qu'être repoussée, jamais avancée
    const effective = dateClotureEffective === null || dateClotureEffective === undefined
      ? cloture
      : versDate(dateClotureEffective, 'dateClotureEffective', ErreurVenteInvalide);
    if (effective.getTime() < cloture.getTime()) {
      throw new ErreurVenteInvalide('La date de clôture effective ne peut pas précéder la date de clôture prévue');
    }
    this.#dateOuverture = ouverture;
    this.#dateCloture = cloture;
    this.#dateClotureEffective = effective;
  }

  get dateOuverture() { return new Date(this.#dateOuverture); }
  get dateCloture() { return new Date(this.#dateCloture); }
  get dateClotureEffective() { return new Date(this.#dateClotureEffective); }

  // Renvoie une nouvelle période dont la clôture effective est repoussée de `dureeEnMs`
  repousserCloture(dureeEnMs) {
    if (!Number.isInteger(dureeEnMs) || dureeEnMs <= 0) {
      throw new ErreurVenteInvalide('La durée de prolongation doit être un nombre entier positif de millisecondes');
    }
    return new PeriodeDeVente({
      dateOuverture: this.#dateOuverture,
      dateCloture: this.#dateCloture,
      dateClotureEffective: new Date(this.#dateClotureEffective.getTime() + dureeEnMs),
    });
  }

  estAvantOuverture(instant) {
    return instant.getTime() < this.#dateOuverture.getTime();
  }

  // La période est terminée à partir de la clôture effective (prolongations comprises)
  estTermineeA(instant) {
    return instant.getTime() >= this.#dateClotureEffective.getTime();
  }

  // Vrai si la clôture effective intervient dans `dureeEnMs` ou moins après `instant`
  clotureDansMoinsDe(dureeEnMs, instant) {
    return this.#dateClotureEffective.getTime() - instant.getTime() <= dureeEnMs;
  }

  egale(autre) {
    return autre instanceof PeriodeDeVente
      && autre.dateOuverture.getTime() === this.#dateOuverture.getTime()
      && autre.dateCloture.getTime() === this.#dateCloture.getTime()
      && autre.dateClotureEffective.getTime() === this.#dateClotureEffective.getTime();
  }
}
