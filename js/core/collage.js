// Coller des lignes d'un tableur dans le champ « Ajouter une tâche » : une ligne = une tâche. Colonnes séparées par une tabulation, dans l'ordre : titre, statut, échéance (les deux dernières facultatives).
// Un statut inconnu ou une date illisible est laissé de côté (la tâche est créée quand même, on le dit) : rien n'est inventé.
import { normaliser } from './texte.js';
import { estValide } from './dates.js';

export const MAX_LIGNES = 500;
const LONGUEUR_TITRE = 500;

const sansGuillemets = c => (c.length > 1 && c.startsWith('"') && c.endsWith('"') ? c.slice(1, -1).replace(/""/g, '"') : c);

// 24/12/2026, 24/12/26, 2026-12-24, 24.12.2026 → AAAA-MM-JJ, ou null.
export function dateDepuisTexte(brut) {
  const texte = String(brut ?? '').trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texte);
  if (iso) return estValide(texte) ? texte : null;
  const fr = /^(\d{1,2})[/.](\d{1,2})[/.](\d{2}|\d{4})$/.exec(texte);
  if (!fr) return null;
  const annee = fr[3].length === 2 ? `20${fr[3]}` : fr[3];
  const resultat = `${annee}-${fr[2].padStart(2, '0')}-${fr[1].padStart(2, '0')}`;
  return estValide(resultat) ? resultat : null;
}

// { lignes: [{ titre, statut?, echeance? }], ignorees, tronque } ; `statuts` : les valeurs de la colonne Statut (ou []). Moins de deux lignes non vides : ce n'est pas un collage de tableur, `lignes` est vide.
export function lignesDepuisCollage(texte, { statuts = [] } = {}) {
  const brutes = String(texte ?? '').split(/\r?\n/).filter(l => l.trim());
  if (brutes.length < 2) return { lignes: [], ignorees: 0, tronque: false };
  const connus = new Map(statuts.map(s => [normaliser(s), s]));
  let ignorees = 0;
  const lignes = [];
  for (const brute of brutes.slice(0, MAX_LIGNES)) {
    const [titreBrut, statutBrut, dateBrute] = brute.split('\t').map(c => sansGuillemets(c.trim()));
    const titre = (titreBrut ?? '').slice(0, LONGUEUR_TITRE);
    if (!titre) { ignorees += 1; continue; }
    const ligne = { titre };
    if (statutBrut) { const s = connus.get(normaliser(statutBrut)); if (s) ligne.statut = s; else ignorees += 1; }
    if (dateBrute) { const d = dateDepuisTexte(dateBrute); if (d) ligne.echeance = d; else ignorees += 1; }
    lignes.push(ligne);
  }
  return { lignes, ignorees, tronque: brutes.length > MAX_LIGNES };
}
