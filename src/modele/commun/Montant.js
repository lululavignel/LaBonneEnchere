import { ErreurMontantInvalide } from '../erreurs.js';

// Objet-valeur immuable : montant strictement positif, exprimé en centimes (ex. 1500 = 15,00 €).
// Utilisé pour le prix de départ, l'incrément minimal, le prix de réserve et le montant d'une enchère.
export class Montant {
  #valeur;

  constructor(valeur) {
    if (!Number.isInteger(valeur) || valeur <= 0) {
      throw new ErreurMontantInvalide(`Un montant doit être un entier de centimes strictement positif : ${JSON.stringify(valeur)}`);
    }
    this.#valeur = valeur;
  }

  // Accepte un Montant existant ou un nombre de centimes
  static depuis(valeur) {
    return valeur instanceof Montant ? valeur : new Montant(valeur);
  }

  get valeur() { return this.#valeur; }

  ajouter(autre) {
    return new Montant(this.#valeur + Montant.depuis(autre).valeur);
  }

  estSuperieurOuEgalA(autre) {
    return this.#valeur >= Montant.depuis(autre).valeur;
  }

  egale(autre) {
    return autre instanceof Montant && autre.valeur === this.#valeur;
  }

  toString() { return `${this.#valeur}`; }
}
