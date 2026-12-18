import { ErreurObjetInvalide } from '../erreurs.js';
import { versDateFacultative } from '../commun/dates.js';

const LONGUEUR_MAX_TITRE = 150;

// Élément mis en vente. Il appartient à un seul particulier (proprietaireId) ;
// son propriétaire change quand une vente le concernant est adjugée.
export class Objet {
  #id;
  #proprietaireId;
  #titre;
  #description;
  #creeLe;

  static creer({ proprietaireId, titre, description = null }) {
    return new Objet({ id: null, proprietaireId, titre, description, creeLe: null });
  }

  constructor({ id = null, proprietaireId, titre, description = null, creeLe = null }) {
    this.#definirId(id);
    this.#definirProprietaireId(proprietaireId);
    this.#definirLeTitre(titre);
    this.#definirLaDescription(description);
    this.#creeLe = versDateFacultative(creeLe, 'creeLe', ErreurObjetInvalide);
  }

  // L'id est nul tant que l'objet n'est pas persisté (il est généré par la base)
  #definirId(id) {
    if (id !== null && (!Number.isInteger(id) || id <= 0)) {
      throw new ErreurObjetInvalide('id doit être un entier positif');
    }
    this.#id = id;
  }

  #definirProprietaireId(proprietaireId) {
    if (!Number.isInteger(proprietaireId) || proprietaireId <= 0) {
      throw new ErreurObjetInvalide('proprietaireId doit être un entier positif');
    }
    this.#proprietaireId = proprietaireId;
  }

  #definirLeTitre(titre) {
    if (typeof titre !== 'string' || titre.trim() === '') {
      throw new ErreurObjetInvalide('Le titre de l\'objet est obligatoire');
    }
    if (titre.trim().length > LONGUEUR_MAX_TITRE) {
      throw new ErreurObjetInvalide(`Le titre de l'objet ne doit pas dépasser ${LONGUEUR_MAX_TITRE} caractères`);
    }
    this.#titre = titre.trim();
  }

  // La description est facultative
  #definirLaDescription(description) {
    if (description !== null && typeof description !== 'string') {
      throw new ErreurObjetInvalide('La description doit être une chaîne de caractères');
    }
    this.#description = description === null || description.trim() === '' ? null : description.trim();
  }

  get id() { return this.#id; }
  get proprietaireId() { return this.#proprietaireId; }
  get titre() { return this.#titre; }
  get description() { return this.#description; }
  get creeLe() { return this.#creeLe ? new Date(this.#creeLe) : null; }

  appartientA(particulierId) {
    return this.#proprietaireId === particulierId;
  }

  // Appelé quand une vente de cet objet est adjugée : l'acquéreur devient propriétaire
  changerProprietaire(nouveauProprietaireId) {
    this.#definirProprietaireId(nouveauProprietaireId);
  }
}
