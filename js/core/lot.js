// Les actions groupées : cocher plusieurs tâches, puis changer un statut, une priorité, une échéance ou un responsable d'un coup (un seul pas d'historique : un Annuler défait tout), ou les supprimer. Pur, sans DOM.
import { baseType } from './colonnes.js';

export const basculer = (coches, id) => { const s = new Set(coches); if (s.has(id)) s.delete(id); else s.add(id); return s; };

// Maj + clic : toutes les tâches entre l'ancre et la cible, dans l'ordre où le tableau les montre. Sans ancre connue (ou plus visible), la cible seule.
export function plage(ordre, ancre, cible) {
  const a = ordre.indexOf(ancre);
  const b = ordre.indexOf(cible);
  if (b === -1) return [];
  if (a === -1) return [cible];
  return ordre.slice(Math.min(a, b), Math.max(a, b) + 1);
}

// Les cochées qui existent encore (une tâche supprimée ou filtrée ailleurs ne reste pas cochée dans le vide).
export const encore = (coches, taches) => { const ids = new Set(taches.map(t => t.id)); return new Set([...coches].filter(id => ids.has(id))); };

export const lotChamp = (ids, role, valeur) => ids.map(id => ({ id, parRole: { [role]: valeur } }));

// Un responsable pour toutes les tâches cochées : si toutes l'ont déjà, on le retire à toutes ; sinon on l'ajoute à celles qui ne l'ont pas. `type` : type de la colonne des responsables
// (liste de références : on ajoute ou retire dans la liste ; référence ou texte : on remplace ou on vide). Rend { lot, retire }.
export function lotResponsable(taches, ids, personne, type) {
  const choisies = taches.filter(t => ids.includes(t.id));
  const tous = choisies.length > 0 && choisies.every(t => t.responsables.some(r => r.id === personne));
  const base = baseType(type);
  const lot = choisies.map(t => {
    const courants = t.responsables.map(r => r.id);
    let valeur;
    if (base === 'Text') valeur = (tous ? courants.filter(x => x !== personne) : courants.includes(personne) ? courants : [...courants, personne]).join(', ');
    else if (base === 'Ref') valeur = tous ? 0 : personne;
    else valeur = tous ? courants.filter(x => x !== personne) : courants.includes(personne) ? courants : [...courants, personne];
    return { id: t.id, parRole: { responsable: valeur } };
  });
  return { lot, retire: tous };
}

// Tous les responsables possibles ont-ils déjà cette personne ? (pour cocher la case du menu)
export const tousOntLaPersonne = (taches, ids, personne) => {
  const choisies = taches.filter(t => ids.includes(t.id));
  return choisies.length > 0 && choisies.every(t => t.responsables.some(r => r.id === personne));
};
