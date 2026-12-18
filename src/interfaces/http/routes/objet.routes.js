import { Router } from 'express';

// Conversion modèle vers JSON
export function versJsonObjet(objet) {
  return {
    id: objet.id,
    proprietaireId: objet.proprietaireId,
    titre: objet.titre,
    description: objet.description,
    creeLe: objet.creeLe,
  };
}

export function routeurObjets(serviceObjet) {
  const routeur = Router();

  // Créer un objet. Corps : { proprietaireId, titre, description? }
  routeur.post('/', async (requete, reponse) => {
    const objet = await serviceObjet.creerObjet(requete.body);
    reponse.status(201).location(`${requete.baseUrl}/${objet.id}`).json(versJsonObjet(objet));
  });

  // Récupérer un objet par son id
  routeur.get('/:id', async (requete, reponse) => {
    const objet = await serviceObjet.obtenirObjetParId(Number(requete.params.id));
    reponse.json(versJsonObjet(objet));
  });

  return routeur;
}
