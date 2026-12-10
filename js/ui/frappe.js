// Toujours enregistré (règle 16 du guide des apps de GFS, consigne 021) : un texte en cours de frappe est écrit dans le document au plus 2,5 s après la première touche, sans geste de la personne, et jamais deux écritures à la fois.
// Ce module ne connaît ni le DOM ni Grist : on lui donne la lecture de la valeur courante et l'écriture. Une page que Grist reconstruit ne perd ainsi qu'au plus 2,5 s de frappe.
export const DELAI_FRAPPE = 2500;

export function creerFrappe({ lire, ecrire, suivre = () => {}, delai = DELAI_FRAPPE, minuteur = setTimeout, arreter = clearTimeout }) {
  let courant = null;
  let chaine = Promise.resolve();
  const enfiler = fn => {
    suivre(1); // une écriture en file compte comme « en cours » (la réponse à `fermer` l'attend)
    chaine = chaine.then(fn).catch(() => {}).finally(() => suivre(-1));
    return chaine;
  };
  const lancer = () => { courant = null; return enfiler(() => ecrire(lire())); };
  return {
    // À chaque touche : l'écriture est promise pour dans `delai` ms à partir de la première touche d'une série (pas repoussée par les suivantes, sinon une frappe continue ne s'écrirait jamais).
    saisir() { if (courant === null) courant = minuteur(lancer, delai); },
    // À la sortie du champ : écrit tout de suite ce qui attend, après l'écriture en cours.
    vider() { if (courant !== null) { arreter(courant); courant = null; } return lancer(); },
    // Échap : la série en attente est abandonnée.
    annuler() { if (courant !== null) { arreter(courant); courant = null; } },
    apres: enfiler,
    get enAttente() { return courant !== null; },
  };
}
