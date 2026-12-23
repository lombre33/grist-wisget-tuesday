// Le journal des changements : qui a changé le statut, le responsable ou l'échéance d'une tâche, quand, avant et après. Une entrée par champ changé, écrite dans `Tuesday_Comments` (`Kind` = `change`),
// le changement en JSON dans `Body` avec des noms anglais, pour se relire aussi dans Grist : {"field":"status","from":"À faire","to":"En cours"}. Aucun DOM, aucune écriture.
import { GENRE_CHANGEMENT, versLigneCommentaire } from './commentaires.js';

export const CHAMPS_SUIVIS = Object.freeze({ statut: 'status', responsable: 'assignee', echeance: 'due' });
const ROLES_PAR_CHAMP = Object.freeze({ status: 'statut', assignee: 'responsable', due: 'echeance' });

// Les changements d'une écriture : pour chaque colonne suivie que l'écriture touche, la valeur lisible d'avant et d'après ; celles qui ne changent rien pour un lecteur sont écartées.
// `lire(role, valeurBrute)` rend le texte lisible ; `avant` / `apres` sont les valeurs brutes de Grist, par identifiant de colonne.
export function changements({ mapping, avant, apres, lire }) {
  const sortie = [];
  for (const [role, champ] of Object.entries(CHAMPS_SUIVIS)) {
    const col = mapping?.[role];
    if (!col || !(col in apres)) continue;
    const de = lire(role, avant[col]);
    const vers = lire(role, apres[col]);
    if (de !== vers) sortie.push({ field: champ, from: de, to: vers });
  }
  return sortie;
}

// La ligne à écrire dans `Tuesday_Comments` pour un changement.
export function versLigneJournal({ table, ligne, auteur, courriel, quand, changement }) {
  const valeurs = versLigneCommentaire({ table, ligne, auteur, courriel, quand, corps: JSON.stringify(changement) });
  return valeurs ? { ...valeurs, Kind: GENRE_CHANGEMENT } : null;
}

// Le changement qu'une entrée décrit, ou null si le texte n'en est pas un (quelqu'un l'a modifié à la main).
export function lireChangement(corps) {
  try {
    const c = JSON.parse(corps);
    const role = ROLES_PAR_CHAMP[c?.field];
    return role && typeof c.from === 'string' && typeof c.to === 'string' ? { role, de: c.from, vers: c.to } : null;
  } catch (e) { return null; }
}

// Les entrées d'une tâche, de la plus récente à la plus ancienne (à égalité : la dernière écrite d'abord).
export function journalDe(entrees, table, ligne) {
  return entrees.filter(c => c.genre === GENRE_CHANGEMENT && c.table === table && c.ligne === ligne)
    .sort((a, b) => (b.quand ?? 0) - (a.quand ?? 0) || b.id - a.id)
    .map(c => ({ ...c, changement: lireChangement(c.corps) })).filter(c => c.changement);
}
