import { ErreurActionNonAutorisee, ErreurObjetDejaEnVente } from '../erreurs.js';
import { Vente } from './Vente.js';

// Service du domaine : règles de création qui dépassent une seule Vente (« Règles hors de l'agrégat Vente »).
// - seul le propriétaire d'un objet peut le mettre en vente (vérifié à partir de l'Objet) ;
// - un objet ne peut être que dans une seule vente non terminée à la fois (vérifié à partir des ventes existantes).
// Les autres règles (conditions, période) sont garanties par Vente.creer().
export function mettreEnVente({ objet, objetDejaEnVente, vendeurId, ...conditions }) {
  if (!objet.appartientA(vendeurId)) {
    throw new ErreurActionNonAutorisee(`Seul le propriétaire de l'objet ${objet.id} peut le mettre en vente`);
  }
  if (objetDejaEnVente) {
    throw new ErreurObjetDejaEnVente(`L'objet ${objet.id} est déjà dans une vente en cours`);
  }
  return Vente.creer({ vendeurId, objetId: objet.id, ...conditions });
}
