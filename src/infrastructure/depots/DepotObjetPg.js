import { connexions } from '../bdd/connexion.js';
import { Objet } from '../../modele/objet/Objet.js';

const COLONNES = 'id, proprietaire_id, titre, description, cree_le';

function versObjet(ligne) {
  return new Objet({
    id: ligne.id,
    proprietaireId: ligne.proprietaire_id,
    titre: ligne.titre,
    description: ligne.description,
    creeLe: ligne.cree_le,
  });
}

export class DepotObjetPg {
  async getById(id) {
    const { rows: lignes } = await connexions.query(`SELECT ${COLONNES} FROM objets WHERE id = $1`, [id]);
    return lignes[0] ? versObjet(lignes[0]) : null;
  }

  async getByProprietaireId(proprietaireId) {
    const { rows: lignes } = await connexions.query(
      `SELECT ${COLONNES} FROM objets WHERE proprietaire_id = $1 ORDER BY id`,
      [proprietaireId],
    );
    return lignes.map(versObjet);
  }

  // Insère un nouvel objet et le renvoie avec son id et sa date de création
  async creer(objet) {
    const { rows: lignes } = await connexions.query(
      `INSERT INTO objets (proprietaire_id, titre, description) VALUES ($1, $2, $3) RETURNING ${COLONNES}`,
      [objet.proprietaireId, objet.titre, objet.description],
    );
    return versObjet(lignes[0]);
  }

  // Enregistre les champs modifiables d'un objet existant (propriétaire, titre, description)
  async enregistrer(objet) {
    await connexions.query(
      'UPDATE objets SET proprietaire_id = $2, titre = $3, description = $4 WHERE id = $1',
      [objet.id, objet.proprietaireId, objet.titre, objet.description],
    );
  }
}
