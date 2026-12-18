import { connexions } from '../bdd/connexion.js';
import { Particulier } from '../../modele/particulier/Particulier.js';

const COLONNES = 'id, nom, prenom, email, cree_le';

function versParticulier(ligne) {
  return new Particulier({
    id: ligne.id,
    nom: ligne.nom,
    prenom: ligne.prenom,
    email: ligne.email,
    creeLe: ligne.cree_le,
  });
}

export class DepotParticulierPg {
  async getAll() {
    const { rows: lignes } = await connexions.query(`SELECT ${COLONNES} FROM particuliers ORDER BY id`);
    return lignes.map(versParticulier);
  }

  async getById(id) {
    const { rows: lignes } = await connexions.query(`SELECT ${COLONNES} FROM particuliers WHERE id = $1`, [id]);
    return lignes[0] ? versParticulier(lignes[0]) : null;
  }

  async creer(particulier) {
    const { rows: lignes } = await connexions.query(
      `INSERT INTO particuliers (nom, prenom, email) VALUES ($1, $2, $3) RETURNING ${COLONNES}`,
      [particulier.nom, particulier.prenom, particulier.email.valeur],
    );
    return versParticulier(lignes[0]);
  }

  async enregistrerEmail(particulier) {
    const { rows: lignes } = await connexions.query(
      `UPDATE particuliers SET email = $2 WHERE id = $1 RETURNING ${COLONNES}`,
      [particulier.id, particulier.email.valeur],
    );
    return lignes[0] ? versParticulier(lignes[0]) : null;
  }
}
