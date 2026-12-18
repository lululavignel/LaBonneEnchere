import { connexions } from '../bdd/connexion.js';
import { Vente } from '../../modele/vente/Vente.js';

// La vente est la racine de l'agrégat : elle est toujours chargée avec ses enchères (table encheres)
const SELECT_VENTE = `
  SELECT v.id, v.vendeur_id, v.objet_id, v.prix_depart, v.increment_minimal, v.prix_reserve,
         v.date_ouverture, v.date_cloture, v.date_cloture_effective, v.statut,
         v.acquereur_id, v.montant_adjuge, v.cree_le,
         COALESCE(
           (SELECT json_agg(json_build_object(
                     'id', e.id, 'encherisseurId', e.encherisseur_id, 'montant', e.montant, 'deposeeLe', e.deposee_le)
                   ORDER BY e.montant)
            FROM encheres e
            WHERE e.vente_id = v.id),
           '[]'::json) AS encheres
  FROM ventes v`;

// Reconstitution : le constructeur de Vente revérifie la cohérence de l'agrégat
function versVente(ligne) {
  return new Vente({
    id: ligne.id,
    vendeurId: ligne.vendeur_id,
    objetId: ligne.objet_id,
    prixDepart: ligne.prix_depart,
    incrementMinimal: ligne.increment_minimal,
    prixReserve: ligne.prix_reserve,
    dateOuverture: ligne.date_ouverture,
    dateCloture: ligne.date_cloture,
    dateClotureEffective: ligne.date_cloture_effective,
    statut: ligne.statut,
    encheres: ligne.encheres,
    acquereurId: ligne.acquereur_id,
    montantAdjuge: ligne.montant_adjuge,
    creeLe: ligne.cree_le,
  });
}

export class DepotVentePg {
  async getAll() {
    const { rows: lignes } = await connexions.query(`${SELECT_VENTE} ORDER BY v.id`);
    return lignes.map(versVente);
  }

  // Renvoie null si aucune vente ne porte cet id
  async getById(id) {
    const { rows: lignes } = await connexions.query(`${SELECT_VENTE} WHERE v.id = $1`, [id]);
    return lignes.length === 0 ? null : versVente(lignes[0]);
  }

  async getByVendeurId(vendeurId) {
    const { rows: lignes } = await connexions.query(`${SELECT_VENTE} WHERE v.vendeur_id = $1 ORDER BY v.id`, [vendeurId]);
    return lignes.map(versVente);
  }

  async getByEncherisseurId(encherisseurId) {
    const { rows: lignes } = await connexions.query(
      `${SELECT_VENTE}
       WHERE EXISTS (
         SELECT 1 FROM encheres e WHERE e.vente_id = v.id AND e.encherisseur_id = $1
       )
       ORDER BY v.id`,
      [encherisseurId],
    );
    return lignes.map(versVente);
  }

  async getByAcquereurId(acquereurId) {
    const { rows: lignes } = await connexions.query(
      `${SELECT_VENTE} WHERE v.acquereur_id = $1 AND v.statut = 'CLOTUREE' ORDER BY v.id`,
      [acquereurId],
    );
    return lignes.map(versVente);
  }

  // Vrai si l'objet est déjà dans une vente non terminée (créée ou ouverte)
  async existeVenteEnCoursPourObjet(objetId) {
    const { rows: lignes } = await connexions.query(
      `SELECT 1 FROM ventes WHERE objet_id = $1 AND statut IN ('CREEE', 'OUVERTE') LIMIT 1`,
      [objetId],
    );
    return lignes.length > 0;
  }

  // Modifie une vente existante dans une transaction :
  // 1. verrouille la ligne de la vente (SELECT ... FOR UPDATE), pour que deux enchères simultanées
  //    ne soient pas validées sur le même état ;
  // 2. recharge la vente et lui applique `modification` (qui appelle une opération du domaine) ;
  // 3. enregistre son nouvel état (statut, clôture effective, résultat, nouvelles enchères).
  // Si `modification` lève une erreur, rien n'est enregistré. Renvoie la vente relue, ou null si elle n'existe pas.
  async modifier(id, modification) {
    const client = await connexions.connect();
    try {
      await client.query('BEGIN');
      const { rowCount } = await client.query('SELECT 1 FROM ventes WHERE id = $1 FOR UPDATE', [id]);
      if (rowCount === 0) {
        await client.query('ROLLBACK');
        return null;
      }
      const { rows: lignes } = await client.query(`${SELECT_VENTE} WHERE v.id = $1`, [id]);
      const vente = versVente(lignes[0]);
      await modification(vente);
      await DepotVentePg.#enregistrerEtat(client, vente);
      await client.query('COMMIT');
    } catch (erreur) {
      await client.query('ROLLBACK');
      throw erreur;
    } finally {
      client.release();
    }
    return this.getById(id);
  }

  static async #enregistrerEtat(client, vente) {
    await client.query(
      `UPDATE ventes
       SET statut = $2, date_cloture_effective = $3, acquereur_id = $4, montant_adjuge = $5, mis_a_jour_le = now()
       WHERE id = $1`,
      [
        vente.id,
        vente.statut,
        vente.dateClotureEffective,
        vente.resultat?.acquereurId ?? null,
        vente.resultat?.montant?.valeur ?? null,
      ],
    );
    // Les enchères ne sont jamais modifiées : seules les nouvelles (id nul) sont insérées
    for (const enchere of vente.encheres.filter((e) => e.id === null)) {
      await client.query(
        'INSERT INTO encheres (vente_id, encherisseur_id, montant, deposee_le) VALUES ($1, $2, $3, $4)',
        [vente.id, enchere.encherisseurId, enchere.montant.valeur, enchere.deposeeLe],
      );
    }
  }

  // Enregistre une nouvelle vente (sans enchère) et la renvoie telle que relue en base, avec son id
  async creer(vente) {
    const { conditions, periode } = vente;
    const { rows: lignes } = await connexions.query(
      `INSERT INTO ventes (vendeur_id, objet_id, prix_depart, increment_minimal, prix_reserve,
                           date_ouverture, date_cloture, date_cloture_effective, statut)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id`,
      [
        vente.vendeurId,
        vente.objetId,
        conditions.prixDepart.valeur,
        conditions.incrementMinimal.valeur,
        conditions.prixReserve?.valeur ?? null,
        periode.dateOuverture,
        periode.dateCloture,
        periode.dateClotureEffective,
        vente.statut,
      ],
    );
    return this.getById(lignes[0].id);
  }
}
