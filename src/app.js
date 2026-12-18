import express from 'express';
import { routeurSante } from './interfaces/http/routes/sante.routes.js';
import { routeurVentes } from './interfaces/http/routes/vente.routes.js';
import { routeurParticuliers } from './interfaces/http/routes/particulier.routes.js';
import { gestionnaireErreurs, gestionnaireRouteIntrouvable } from './interfaces/http/middlewares/gestionErreurs.js';
import { DepotVentePg } from './infrastructure/depots/DepotVentePg.js';
import { DepotObjetPg } from './infrastructure/depots/DepotObjetPg.js';
import { DepotParticulierPg } from './infrastructure/depots/DepotParticulierPg.js';
import { ServiceVente } from './application/vente/ServiceVente.js';
import { ServiceParticulier } from './application/particulier/ServiceParticulier.js';

export function creerApplication() {
  const application = express();
  application.use(express.json());

  // Composition : infrastructure -> application -> interface HTTP
  const depotVente = new DepotVentePg();
  const depotObjet = new DepotObjetPg();
  const serviceVente = new ServiceVente(depotVente, depotObjet);
  const serviceParticulier = new ServiceParticulier(new DepotParticulierPg(), depotObjet, depotVente);

  application.get('/', (_requete, reponse) => reponse.json({ nom: 'Enchères API', version: '0.1.0' }));
  application.use('/api/health', routeurSante);
  application.use('/api/ventes', routeurVentes(serviceVente));
  application.use('/api/particuliers', routeurParticuliers(serviceParticulier));

  application.use(gestionnaireRouteIntrouvable);
  application.use(gestionnaireErreurs);
  return application;
}
