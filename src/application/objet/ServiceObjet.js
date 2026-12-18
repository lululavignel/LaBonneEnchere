import { ErreurIntrouvable, ErreurValidation } from '../erreurs.js';
import { Objet } from '../../modele/objet/Objet.js';

const ID_MAX = 2_147_483_647; // limite d'une colonne INTEGER PostgreSQL

function validerIdentifiant(champ, valeur) {
  if (!Number.isInteger(valeur) || valeur <= 0 || valeur > ID_MAX) {
    throw new ErreurValidation(`${champ} doit être un entier positif`);
  }
}

// Cas d'usage autour de l'Objet : un particulier enregistre un objet qu'il possède, avant de pouvoir le mettre en vente.
export class ServiceObjet {
  constructor(depotObjet, depotParticulier) {
    this.depotObjet = depotObjet;
    this.depotParticulier = depotParticulier;
  }

  async obtenirObjetParId(id) {
    validerIdentifiant('id', id);
    const objet = await this.depotObjet.getById(id);
    if (!objet) throw new ErreurIntrouvable(`Objet ${id} introuvable`);
    return objet;
  }

  async creerObjet(donnees) {
    const { proprietaireId, titre, description = null } = donnees ?? {};
    validerIdentifiant('proprietaireId', proprietaireId);   // Le propriétaire doit exister
    const objet = Objet.creer({ proprietaireId, titre, description });
    if (!(await this.depotParticulier.getById(proprietaireId))) {
      throw new ErreurIntrouvable(`Particulier ${proprietaireId} introuvable`);
    }
    return this.depotObjet.creer(objet);
  }
}
