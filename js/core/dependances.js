// Les dépendances entre tâches (colonne « Prédécesseurs », une liste de références vers la même table) : les flèches de la chronologie, le conflit de dates, et ce qu'une tâche peut prendre pour prédécesseur
// sans fermer une boucle. Rien ne se décale tout seul : `decalerSuccesseurs` propose les nouvelles dates, la personne décide du geste ; aucune écriture ici.
import { ajouterJours, ecartJours } from './dates.js';

// Une flèche par couple (prédécesseur → tâche), pour les deux tâches qui existent. `conflit` : le prédécesseur n'est pas terminé et finit le jour où la tâche commence, ou après (les deux ont des dates).
export function aretes(taches) {
  const parId = new Map(taches.map(t => [t.id, t]));
  const sortie = [];
  for (const t of taches) {
    for (const pid of t.predecesseurs) {
      const p = parId.get(pid);
      if (!p) continue;
      const conflit = !p.termine && Boolean(p.finEff && t.debutEff) && p.finEff >= t.debutEff;
      sortie.push({ de: p.id, vers: t.id, conflit });
    }
  }
  return sortie;
}

// Les tâches qui dépendent, de près ou de loin, de `id` (on n'en fait pas un prédécesseur : la boucle bloquerait les deux).
export function successeurs(taches, id) {
  const enfants = new Map();
  for (const t of taches) for (const pid of t.predecesseurs) { if (!enfants.has(pid)) enfants.set(pid, []); enfants.get(pid).push(t.id); }
  const vus = new Set();
  const pile = [...(enfants.get(id) ?? [])];
  while (pile.length) {
    const cur = pile.pop();
    if (vus.has(cur)) continue;
    vus.add(cur);
    pile.push(...(enfants.get(cur) ?? []));
  }
  return vus;
}

// Les tâches qu'on peut choisir comme prédécesseurs de `id` : pas elle-même, pas celles qui dépendent d'elle. Celles déjà choisies restent proposées (pour les décocher), même si elles forment une boucle venue d'ailleurs.
export function candidats(taches, id) {
  const interdits = successeurs(taches, id);
  const deja = new Set(taches.find(t => t.id === id)?.predecesseurs ?? []);
  return taches.filter(t => t.id !== id && (deja.has(t.id) || !interdits.has(t.id)));
}

// Les tâches qui sont en conflit de dates avec un de leurs prédécesseurs (pour la fiche et la barre).
export const enConflit = taches => new Set(aretes(taches).filter(a => a.conflit).map(a => a.vers));

// Décaler les suivantes d'une tâche : les tâches qui dépendent d'elle, de près ou de loin, glissent du nombre de jours qu'il faut pour commencer le lendemain de la fin de leurs prédécesseurs (ceux qui ne sont pas
// terminés, tous, pas seulement `id`). Une tâche ne recule jamais ; une tâche terminée ou sans date ne bouge pas et ne pousse personne. Les deux dates d'une tâche glissent ensemble (sa durée est gardée).
// Rend [{ id, jours, debut, fin }] dans l'ordre des dépendances (debut / fin : la nouvelle date, `null` quand la tâche n'a pas cette date) ; rien si tout est déjà en ordre.
export function decalerSuccesseurs(taches, id) {
  const parId = new Map(taches.map(t => [t.id, t]));
  const aDecaler = successeurs(taches, id);
  const restant = new Map([...aDecaler].map(sid => [sid, parId.get(sid).predecesseurs.filter(p => aDecaler.has(p) && p !== sid).length]));
  const file = [...restant].filter(([, n]) => n === 0).map(([sid]) => sid);
  const fin = new Map(taches.map(t => [t.id, t.finEff]));
  const sortie = [];
  while (file.length) {
    const sid = file.shift();
    const t = parId.get(sid);
    const besoin = t.termine || !t.debutEff ? 0 : Math.max(0, ...t.predecesseurs.map(pid => parId.get(pid)).filter(p => p && !p.termine && fin.get(p.id)).map(p => ecartJours(t.debutEff, ajouterJours(fin.get(p.id), 1))));
    if (besoin > 0) {
      fin.set(sid, ajouterJours(t.finEff, besoin));
      sortie.push({ id: sid, jours: besoin, debut: t.debut ? ajouterJours(t.debut, besoin) : null, fin: t.fin ? ajouterJours(t.fin, besoin) : null });
    }
    for (const autre of aDecaler) if (autre !== sid && parId.get(autre).predecesseurs.includes(sid) && restant.has(autre)) { restant.set(autre, restant.get(autre) - 1); if (restant.get(autre) === 0) file.push(autre); }
  }
  return sortie;
}
