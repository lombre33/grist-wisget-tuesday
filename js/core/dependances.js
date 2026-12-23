// Les dépendances entre tâches (colonne « Prédécesseurs », une liste de références vers la même table) : les flèches de la chronologie, le conflit de dates, et ce qu'une tâche peut prendre pour prédécesseur
// sans fermer une boucle. Pas de recalcul de dates ici (Tuesday ne décale rien tout seul) ; aucune écriture.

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
