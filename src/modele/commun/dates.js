// Convertit une date (Date ou chaîne ISO) en Date, ou lève l'erreur fournie si elle est invalide.
// Utilitaire partagé par les entités du modèle : une date invalide ne doit jamais entrer dans le domaine.
export function versDate(valeur, champ, TypeErreur) {
  const date = valeur instanceof Date ? new Date(valeur.getTime()) : new Date(valeur);
  if (valeur === null || valeur === undefined || Number.isNaN(date.getTime())) {
    throw new TypeErreur(`${champ} doit être une date valide`);
  }
  return date;
}

// Même conversion pour une date facultative : null reste null
export function versDateFacultative(valeur, champ, TypeErreur) {
  return valeur === null || valeur === undefined ? null : versDate(valeur, champ, TypeErreur);
}
