// Les commentaires d'une tâche (décision d'Antoine du 23/12/2026 : une troisième table, `Tuesday_Comments`, créée au seul accord de la personne). Une ligne par commentaire, en colonnes lisibles de partout dans Grist :
// la table de la tâche, sa ligne, qui a écrit (nom et adresse quand on les connaît), le texte, l'instant. Un commentaire s'écrit, se lit, se retire ; il ne se modifie pas.
export const TABLE_COMMENTAIRES = 'Tuesday_Comments';
export const COLONNES_COMMENTAIRES = [['Table', 'Text'], ['Row', 'Int'], ['Author', 'Text'], ['Email', 'Text'], ['Body', 'Text'], ['CreatedAt', 'DateTime:UTC']];
export const LONGUEUR_MAX = 5000;

// Le journal des changements (décision d'Antoine du 23/12/2026) vit dans la même table, avec une colonne de plus, `Kind` : vide pour un commentaire, `change` pour une entrée du journal. La colonne n'existe
// qu'après l'accord de la personne : c'est elle qui dit que le journal est activé dans ce document.
export const COLONNE_GENRE = ['Kind', 'Text'];
export const GENRE_CHANGEMENT = 'change';

const texte = v => (typeof v === 'string' ? v.trim() : typeof v === 'number' && Number.isFinite(v) ? String(v) : '');
const minuscules = v => texte(v).toLowerCase();

export function commentaireDepuisLigne(row) {
  if (!row || typeof row !== 'object') return null;
  const ligne = Number(row.Row);
  const [table, corps] = [texte(row.Table), typeof row.Body === 'string' ? row.Body.trim() : ''];
  if (!table || !corps || !Number.isInteger(ligne) || ligne <= 0) return null;
  const quand = typeof row.CreatedAt === 'number' && Number.isFinite(row.CreatedAt) ? row.CreatedAt : null;
  return { id: row.id, table, ligne, auteur: texte(row.Author), courriel: minuscules(row.Email), corps, quand, genre: texte(row.Kind) };
}

// Les commentaires d'une tâche, du plus ancien au plus récent (à égalité de date ou sans date : dans l'ordre d'écriture, celui des lignes).
export function commentairesDe(commentaires, table, ligne) {
  return commentaires.filter(c => c.genre !== GENRE_CHANGEMENT && c.table === table && c.ligne === ligne).sort((a, b) => (a.quand ?? 0) - (b.quand ?? 0) || a.id - b.id);
}

// Les valeurs de la ligne à écrire, ou null si le texte est vide ou trop long. `quand` : secondes.
export function versLigneCommentaire({ table, ligne, auteur = '', courriel = '', corps, quand }) {
  const c = typeof corps === 'string' ? corps.trim() : '';
  if (!table || !Number.isInteger(ligne) || ligne <= 0 || !c || c.length > LONGUEUR_MAX) return null;
  const valeurs = { Table: table, Row: ligne, Author: texte(auteur), Email: minuscules(courriel), Body: c };
  if (typeof quand === 'number' && Number.isFinite(quand)) valeurs.CreatedAt = Math.floor(quand);
  return valeurs;
}

// Qui peut retirer un commentaire : son auteur (même adresse) ; un commentaire sans adresse ne se retire que si personne n'est reconnu (l'app seule, sans identité). Jamais celui d'une autre personne.
export function peutRetirer(commentaire, courrielDeMoi) {
  const moi = minuscules(courrielDeMoi);
  if (commentaire.courriel) return commentaire.courriel === moi;
  return !moi;
}

export const nombreDe = (commentaires, table, ligne) => commentairesDe(commentaires, table, ligne).length;
