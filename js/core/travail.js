// « Mon travail » : les tâches ouvertes de la personne qui est là, dans tous les projets, rangées par échéance. Des comptes et des tris, aucun calcul d'effort ; aucune écriture, aucun DOM.
// Une entrée par projet : { projet: { cle, nom }, taches, moi } où `moi` est l'identifiant de responsable de la personne dans ce projet (ou null : le projet ne la reconnaît pas encore).
import { ajouterJours } from './dates.js';

export const PLAGES = Object.freeze(['retard', 'aujourdhui', 'semaine', 'plus', 'sansDate']);

// La plage d'une tâche d'après son échéance : « semaine » = de demain à dans six jours (une plage par jour serait du bruit).
export function plageDe(tache, aujourdhui) {
  if (!tache.fin) return 'sansDate';
  if (tache.fin < aujourdhui) return 'retard';
  if (tache.fin === aujourdhui) return 'aujourdhui';
  return tache.fin <= ajouterJours(aujourdhui, 6) ? 'semaine' : 'plus';
}

const estMienne = (tache, moi) => moi !== null && moi !== undefined && tache.responsables.some(r => r.id === moi);

// { groupes: [{ plage, taches: [{ projet, tache }] }] (les plages vides y sont, dans l'ordre), total, sansPersonne: [projet] }.
// `sansPersonne` : les projets où la personne n'est reconnue ni par son adresse ni par « Je suis… » ; on le dit au lieu de les taire.
export function travail(entrees, aujourdhui) {
  const groupes = PLAGES.map(plage => ({ plage, taches: [] }));
  const sansPersonne = [];
  for (const { projet, taches, moi } of entrees) {
    if (moi === null || moi === undefined) { sansPersonne.push(projet); continue; }
    for (const tache of taches) if (!tache.termine && estMienne(tache, moi)) groupes[PLAGES.indexOf(plageDe(tache, aujourdhui))].taches.push({ projet, tache });
  }
  for (const g of groupes) g.taches.sort((a, b) => (a.tache.fin ?? '').localeCompare(b.tache.fin ?? '') || a.projet.nom.localeCompare(b.projet.nom) || a.tache.pos - b.tache.pos);
  return { groupes, total: groupes.reduce((n, g) => n + g.taches.length, 0), sansPersonne };
}
