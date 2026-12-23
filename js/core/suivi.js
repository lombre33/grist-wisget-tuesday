// « Depuis ma dernière visite » : ce qui est nouveau ou a changé dans un projet depuis que la personne l'a vu. Rien n'est écrit dans Grist : le navigateur garde, par tâche, une empreinte courte de ce qui compte
// (titre, statut, responsables, dates, priorité, parent, description, nombre de commentaires). Pas de notification : un repère, à l'ouverture.

export const MAX_TACHES = 3000;

// Une empreinte de 32 bits (djb2) en base 36 : assez pour voir qu'une tâche a bougé, trop courte pour garder du contenu.
function hacher(texte) {
  let h = 5381;
  for (let i = 0; i < texte.length; i++) h = ((h * 33) ^ texte.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

export const empreinte = (tache, commentaires = 0) => hacher(JSON.stringify([tache.titre, tache.statut, tache.responsables.map(r => r.id), tache.debut, tache.fin, tache.priorite, tache.parentId, tache.description, commentaires]));

// { id: empreinte } pour toutes les tâches, ou null au-delà de MAX_TACHES (le repère se tait plutôt que de remplir le stockage).
export function instantane(taches, nombreCommentaires = () => 0) {
  if (taches.length > MAX_TACHES) return null;
  return Object.fromEntries(taches.map(t => [t.id, empreinte(t, nombreCommentaires(t.id))]));
}

// Les tâches nouvelles (absentes de l'instantané) et celles qui ont changé. Sans instantané (première visite), rien n'est marqué.
export function comparer(base, taches, nombreCommentaires = () => 0) {
  const nouvelles = new Set(); const modifiees = new Set();
  if (!base) return { nouvelles, modifiees };
  for (const t of taches) {
    if (!(t.id in base)) nouvelles.add(t.id);
    else if (base[t.id] !== empreinte(t, nombreCommentaires(t.id))) modifiees.add(t.id);
  }
  return { nouvelles, modifiees };
}

export const coder = instantane_ => Object.entries(instantane_).map(([id, e]) => `${id}:${e}`).join(',');
export function decoder(texte) {
  if (typeof texte !== 'string' || !texte) return null;
  const sortie = {};
  for (const morceau of texte.split(',')) {
    const [id, e] = morceau.split(':');
    if (!/^\d+$/.test(id ?? '') || !/^[0-9a-z]+$/.test(e ?? '')) return null;
    sortie[id] = e;
  }
  return sortie;
}
