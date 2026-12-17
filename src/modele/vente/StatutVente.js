/**
 * États possibles d'une vente et transitions autorisées (cycle de vie du dossier de conception).
 *
 *   CREEE ──► OUVERTE ──► CLOTUREE
 *     │          │
 *     └──────────┴──────► ANNULEE   (uniquement sans enchère : règle portée par Vente)
 *
 * CLOTUREE et ANNULEE sont des états finaux : plus aucune opération n'est possible (I12).
 */
export const StatutVente = Object.freeze({
  CREEE: 'CREEE',
  OUVERTE: 'OUVERTE',
  CLOTUREE: 'CLOTUREE',
  ANNULEE: 'ANNULEE',
});

const TRANSITIONS = Object.freeze({
  [StatutVente.CREEE]: [StatutVente.OUVERTE, StatutVente.ANNULEE],
  [StatutVente.OUVERTE]: [StatutVente.CLOTUREE, StatutVente.ANNULEE],
  [StatutVente.CLOTUREE]: [],
  [StatutVente.ANNULEE]: [],
});

export function peutTransitionner(depuis, vers) {
  return TRANSITIONS[depuis]?.includes(vers) ?? false;
}

export function estFinal(statut) {
  return TRANSITIONS[statut]?.length === 0;
}
