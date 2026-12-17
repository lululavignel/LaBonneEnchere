import { ErreurEnchereRefusee } from '../erreurs.js';
import { Montant } from '../commun/Montant.js';
import { versDate } from '../commun/dates.js';

// Entité interne à l'agrégat Vente : une enchère acceptée (qui, combien, quand).
// Elle n'existe qu'à l'intérieur de sa vente et n'est créée que par Vente.deposerEnchere().
// Une enchère acceptée n'est jamais modifiée.
export class Enchere {
  #id;
  #encherisseurId;
  #montant;
  #deposeeLe;

  static creer({ encherisseurId, montant, deposeeLe }) {
    return new Enchere({ id: null, encherisseurId, montant, deposeeLe });
  }

  constructor({ id = null, encherisseurId, montant, deposeeLe }) {
    this.#definirId(id);
    this.#definirEncherisseurId(encherisseurId);
    this.#montant = Montant.depuis(montant);
    this.#deposeeLe = versDate(deposeeLe, 'deposeeLe', ErreurEnchereRefusee);
  }

  // L'id est nul tant que l'enchère n'est pas persistée (il est généré par la base)
  #definirId(id) {
    if (id !== null && (!Number.isInteger(id) || id <= 0)) {
      throw new ErreurEnchereRefusee('id doit être un entier positif');
    }
    this.#id = id;
  }

  #definirEncherisseurId(encherisseurId) {
    if (!Number.isInteger(encherisseurId) || encherisseurId <= 0) {
      throw new ErreurEnchereRefusee('encherisseurId doit être un entier positif');
    }
    this.#encherisseurId = encherisseurId;
  }

  get id() { return this.#id; }
  get encherisseurId() { return this.#encherisseurId; }
  get montant() { return this.#montant; }
  get deposeeLe() { return new Date(this.#deposeeLe); }
}
