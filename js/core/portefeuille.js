// Le portefeuille : une ligne par projet, des comptes et la prochaine échéance. Aucun pourcentage, aucun classement (les projets restent dans leur ordre), aucune écriture, aucun DOM.
// Une entrée par projet, comme pour « Mon travail » : { projet: { cle, nom }, taches }.

const parEcheance = (a, b) => a.fin.localeCompare(b.fin) || a.pos - b.pos;

export function resumeProjet(taches, aujourdhui) {
  const ouvertes = taches.filter(t => !t.termine);
  return {
    total: taches.length, ouvertes: ouvertes.length, faites: taches.length - ouvertes.length,
    enRetard: ouvertes.filter(t => t.fin && t.fin < aujourdhui).length,
    bloquees: ouvertes.filter(t => t.bloqueePar.length).length,
    // La prochaine échéance à tenir : d'aujourd'hui à plus tard ; un retard est déjà compté à part.
    prochaine: ouvertes.filter(t => t.fin && t.fin >= aujourdhui).sort(parEcheance)[0] ?? null,
  };
}

export function portefeuille(entrees, aujourdhui) {
  const projets = entrees.map(e => ({ projet: e.projet, ...resumeProjet(e.taches, aujourdhui) }));
  const somme = cle => projets.reduce((n, p) => n + p[cle], 0);
  return { projets, ouvertes: somme('ouvertes'), enRetard: somme('enRetard') };
}
