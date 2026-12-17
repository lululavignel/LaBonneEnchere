import { ErreurParticulierInvalide } from '../erreurs.js';
import { Email } from '../commun/Email.js';
import { versDateFacultative } from '../commun/dates.js';

const LONGUEUR_MAX_NOM = 100;
const LONGUEUR_MAX_PRENOM = 100;

// Utilisateur de la plateforme. On retrouve leurs roles (Vendeur, enchérisseur et acquéreur)
// dans le contexte d'une vente donnée.
export class Particulier {
  #id;
  #nom;
  #prenom;
  #email;
  #creeLe;

  static creer({ nom, prenom, email }) {
    return new Particulier({ id: null, nom, prenom, email, creeLe: null });
  }

  constructor({ id = null, nom, prenom, email, creeLe = null }) {
    this.#definirId(id);
    this.#nom = Particulier.#validerNomOuPrenom('nom', nom, LONGUEUR_MAX_NOM);
    this.#prenom = Particulier.#validerNomOuPrenom('prenom', prenom, LONGUEUR_MAX_PRENOM);
    this.#email = new Email(email);
    this.#creeLe = versDateFacultative(creeLe, 'creeLe', ErreurParticulierInvalide);
  }

  // L'id est nul tant que le particulier n'est pas persisté (il est généré par la base)
  #definirId(id) {
    if (id !== null && (!Number.isInteger(id) || id <= 0)) {
      throw new ErreurParticulierInvalide('id doit être un entier positif');
    }
    this.#id = id;
  }

  get id() { return this.#id; }
  get nom() { return this.#nom; }
  get prenom() { return this.#prenom; }
  get email() { return this.#email; }
  get creeLe() { return this.#creeLe ? new Date(this.#creeLe) : null; }

  changerEmail(email) {
    this.#email = new Email(email);
  }

  static #validerNomOuPrenom(champ, valeur, longueurMax) {
    if (typeof valeur !== 'string' || valeur.trim() === '') {
      throw new ErreurParticulierInvalide(`Le ${champ} du particulier est obligatoire`);
    }
    if (valeur.trim().length > longueurMax) {
      throw new ErreurParticulierInvalide(`Le ${champ} du particulier ne doit pas dépasser ${longueurMax} caractères`);
    }
    return valeur.trim();
  }
}
