// La synthèse et la charge : des comptes de tâches, rien d'autre (« pas de calcul dans le widget » : aucun pourcentage, aucune durée ; le cahier 5.3 et la décision 3 de la section 13). Aucune écriture, aucun DOM.
import { ajouterJours, debutSemaine } from './dates.js';

export const SANS = 'sans';
const jourDe = (aujourdhui, n) => ajouterJours(aujourdhui, n);

// Une tâche « ouverte » n'est pas terminée. « Cette semaine » : une échéance de aujourd'hui à dans six jours, retard exclu.
export function synthese(taches, aujourdhui, ordreStatuts = []) {
  const ouvertes = taches.filter(t => !t.termine);
  const fin7 = jourDe(aujourdhui, 6);
  const kpi = {
    total: taches.length, faites: taches.length - ouvertes.length, ouvertes: ouvertes.length,
    enRetard: ouvertes.filter(t => t.fin && t.fin < aujourdhui).length,
    cetteSemaine: ouvertes.filter(t => t.fin && t.fin >= aujourdhui && t.fin <= fin7).length,
    sansResponsable: ouvertes.filter(t => !t.responsables.length).length,
    sansDate: ouvertes.filter(t => !t.debut && !t.fin).length,
  };
  return { ...kpi, parStatut: parStatut(taches, ordreStatuts), parResponsable: parResponsable(taches), enRetardListe: enRetardListe(ouvertes, aujourdhui), aVenir: aVenir(ouvertes, aujourdhui, fin7) };
}

function parStatut(taches, ordre) {
  const nombres = new Map();
  for (const t of taches) nombres.set(t.statut || SANS, (nombres.get(t.statut || SANS) ?? 0) + 1);
  const connus = ordre.filter(v => nombres.has(v));
  const autres = [...nombres.keys()].filter(v => v !== SANS && !ordre.includes(v)).sort((a, b) => a.localeCompare(b));
  return [...connus, ...autres, ...(nombres.has(SANS) ? [SANS] : [])].map(valeur => ({ valeur, n: nombres.get(valeur) }));
}

// Par personne : sa part de tâches (une tâche à plusieurs responsables compte pour chacun), celles qui sont faites, celles qui sont en retard. « Sans responsable » en dernier.
function parResponsable(taches) {
  const lignes = new Map();
  const ligne = (id, label) => { if (!lignes.has(id)) lignes.set(id, { id, label, total: 0, faites: 0, enRetard: 0 }); return lignes.get(id); };
  for (const t of taches) {
    for (const r of t.responsables.length ? t.responsables : [{ id: SANS, label: '' }]) {
      const l = ligne(r.id, r.label);
      l.total += 1;
      if (t.termine) l.faites += 1;
      else if (t.enRetard) l.enRetard += 1;
    }
  }
  const tri = (a, b) => b.total - a.total || a.label.localeCompare(b.label);
  const sans = lignes.get(SANS);
  return [...[...lignes.values()].filter(l => l.id !== SANS).sort(tri), ...(sans ? [sans] : [])];
}

const parEcheance = (a, b) => a.fin.localeCompare(b.fin) || a.pos - b.pos;
const enRetardListe = (ouvertes, auj) => ouvertes.filter(t => t.fin && t.fin < auj).sort(parEcheance);
const aVenir = (ouvertes, auj, fin7) => ouvertes.filter(t => t.fin && t.fin >= auj && t.fin <= fin7).sort(parEcheance);

// La charge : pour chaque personne et chaque semaine (lundi à dimanche), les tâches ouvertes dont les dates touchent la semaine. Seules les tâches sans sous-tâche comptent (une tâche mère résume ses filles : la compter
// deux fois gonflerait la semaine) ; une tâche sans aucune date est comptée à part (« Sans date »), jamais posée sur une semaine.
export function charge(taches, arbre, aujourdhui, { decalage = 0, semaines = 6 } = {}) {
  const premier = ajouterJours(debutSemaine(aujourdhui), decalage * 7);
  const colonnes = Array.from({ length: semaines }, (_, i) => { const debut = ajouterJours(premier, i * 7); return { debut, fin: ajouterJours(debut, 6) }; });
  const feuilles = taches.filter(t => !t.termine && !(arbre.enfants.get(t.id)?.length));
  const lignes = new Map();
  const ligne = (id, label) => { if (!lignes.has(id)) lignes.set(id, { id, label, cases: colonnes.map(() => []), sansDate: [] }); return lignes.get(id); };
  for (const t of feuilles) {
    for (const r of t.responsables.length ? t.responsables : [{ id: SANS, label: '' }]) {
      const l = ligne(r.id, r.label);
      if (!t.debutEff) { l.sansDate.push(t); continue; }
      colonnes.forEach((c, i) => { if (t.debutEff <= c.fin && t.finEff >= c.debut) l.cases[i].push(t); });
    }
  }
  const liste = [...lignes.values()].map(l => ({ ...l, total: l.cases.reduce((s, c) => s + c.length, 0) + l.sansDate.length }));
  const tri = (a, b) => b.total - a.total || a.label.localeCompare(b.label);
  const sans = liste.find(l => l.id === SANS);
  const max = Math.max(0, ...liste.flatMap(l => l.cases.map(c => c.length)));
  return { colonnes, lignes: [...liste.filter(l => l.id !== SANS).sort(tri), ...(sans ? [sans] : [])], max };
}
