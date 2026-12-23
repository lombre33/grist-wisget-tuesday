// La liste des projets du menu : rangée par dossier (celui de la ligne, que GFS remplit), puis par nom, et filtrée par des mots dans n'importe quel ordre. Aucun DOM.
import { correspond } from './texte.js';

// Rend des entrées de menu : { titre } en tête de dossier, puis { projet, cherche }. Sans aucun dossier, la liste reste à plat.
export function listeProjets(projets) {
  const nom = p => p.nom || p.source;
  const tries = [...projets].sort((a, b) => (a.dossier || '').localeCompare(b.dossier || '', 'fr') || nom(a).localeCompare(nom(b), 'fr'));
  const dossiers = tries.some(p => p.dossier);
  const sortie = [];
  let dernier = null;
  for (const projet of tries) {
    const dossier = projet.dossier || '';
    if (dossiers && dossier && dossier !== dernier) sortie.push({ titre: dossier });
    dernier = dossier;
    sortie.push({ projet, cherche: `${nom(projet)} ${dossier}` });
  }
  return sortie;
}

// Ne garde que ce qui répond à la recherche, et les titres qui ont encore quelque chose sous eux ; les autres actions du menu restent.
export function filtrerEntrees(items, requete) {
  if (!requete.trim()) return items;
  const gardes = items.filter(i => i.titre || i.cherche === undefined || correspond(requete, [i.cherche]));
  return gardes.filter((i, k) => !i.titre || i.fixe || gardes[k + 1]?.cherche !== undefined);
}
