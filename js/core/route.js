// La feuille de route : les phases (la colonne Groupe) avec leurs dates et leurs jalons, pour rendre compte. Des listes et des comptes, aucun pourcentage, rien d'écrit, aucun DOM.
import { minIso, maxIso } from './dates.js';

// Un jalon ici : une ligne de type « jalon », sinon une tâche dont le début et l'échéance sont le même jour. Une tâche qui n'a qu'une échéance n'en est pas un.
export const estJalonDeRoute = t => Boolean(t.finEff) && (t.sens === 'jalon' || Boolean(t.debut && t.fin && t.debut === t.fin));

const parDate = (a, b) => a.finEff.localeCompare(b.finEff) || a.pos - b.pos;

function phase(nom, taches) {
  let debut = null;
  let fin = null;
  for (const t of taches) { debut = minIso(debut, t.debutEff); fin = maxIso(fin, t.finEff); }
  return { nom, debut, fin, total: taches.length, faites: taches.filter(t => t.termine).length, jalons: taches.filter(estJalonDeRoute).sort(parDate) };
}

// Les phases dans l'ordre de leur début ; une phase sans aucune date est la dernière. `nom` vide : les tâches sans groupe (ou tout le projet quand il n'y a pas de groupe).
export function feuilleDeRoute(taches) {
  const groupes = new Map();
  for (const t of taches) {
    if (!groupes.has(t.groupe)) groupes.set(t.groupe, []);
    groupes.get(t.groupe).push(t);
  }
  const phases = [...groupes].map(([nom, liste]) => phase(nom, liste));
  const rang = p => p.debut ?? '9999';
  return phases.sort((a, b) => rang(a).localeCompare(rang(b)));
}
