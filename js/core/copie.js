// Les valeurs d'une copie de tâche : tout ce qui s'écrit dans la ligne (ni formule ni temps déjà passé), le titre marqué, rangée juste après l'originale. Aucun DOM.
const PAS = 1024;

// `ligne` : la ligne telle que Grist la donne (déjà au codage de Grist). Rend les valeurs d'un AddRecord.
export function valeursCopie(ligne, colonnes, mapping, taches, suffixe) {
  const sans = new Set([mapping.tempsPasse]);
  const valeurs = Object.fromEntries(colonnes.filter(c => !c.formule && !sans.has(c.id) && c.id in ligne).map(c => [c.id, ligne[c.id]]));
  if (mapping.titre) valeurs[mapping.titre] = `${ligne[mapping.titre] ?? ''} ${suffixe}`.trim();
  if (mapping.ordre) valeurs[mapping.ordre] = rangApres(taches, ligne[mapping.ordre]);
  return valeurs;
}

// Entre le rang de l'originale et le suivant ; en fin de liste si elle n'en a pas.
export function rangApres(taches, rang) {
  const rangs = taches.map(x => x.ordre).filter(x => x !== null);
  if (typeof rang !== 'number') return Math.max(0, ...rangs) + PAS;
  const suivant = Math.min(...rangs.filter(x => x > rang));
  return Number.isFinite(suivant) ? (rang + suivant) / 2 : rang + PAS;
}
