// Le modèle de départ : pour qui n'a pas de table de tâches. Colonnes recommandées (titre, statut à cinq choix colorés, responsable, début, échéance, priorité) et trois tâches d'exemple.
import { ajouterJours } from './dates.js';
import { CONTENUS, LIBELLES } from './modeles-contenu.js';

// Les modèles proposés à la mise en place : la liste simple (colonnes et trois tâches d'exemple), puis trois projets garnis (phases, jalons, décisions, risques).
export const MODELES = ['simple', ...Object.keys(CONTENUS)];

const choix = (liste, couleurs) => JSON.stringify({ choices: liste, choiceOptions: Object.fromEntries(liste.map((v, i) => [v, { fillColor: couleurs[i][0], textColor: couleurs[i][1] }])) });

export const STATUTS_DEPART = ['À faire', 'En cours', 'En revue', 'Terminé', 'Bloqué'];
export const PRIORITES_DEPART = ['Haute', 'Moyenne', 'Basse'];

export function modeleDepart(aujourdhui) {
  const secondes = iso => Date.parse(`${iso}T00:00:00Z`) / 1000;
  const jour = n => secondes(ajouterJours(aujourdhui, n));
  return {
    colonnes: [
      { id: 'Titre', type: 'Text', isFormula: false },
      { id: 'Statut', type: 'Choice', isFormula: false, widgetOptions: choix(STATUTS_DEPART, [['#E0E3EA', '#1B2430'], ['#CFE0FD', '#16367E'], ['#FBE3B0', '#5C3B00'], ['#C9ECD9', '#0E4A31'], ['#F8D0D0', '#7A1F1F']]) },
      { id: 'Responsable', type: 'Text', isFormula: false },
      { id: 'Debut', type: 'Date', isFormula: false, label: 'Début' },
      { id: 'Echeance', type: 'Date', isFormula: false, label: 'Échéance' },
      { id: 'Priorite', type: 'Choice', isFormula: false, label: 'Priorité', widgetOptions: choix(PRIORITES_DEPART, [['#F8D0D0', '#7A1F1F'], ['#FBE3B0', '#5C3B00'], ['#E0E3EA', '#1B2430']]) },
    ],
    lignes: [
      { Titre: 'Première tâche', Statut: 'Terminé', Debut: jour(-3), Echeance: jour(-1), Priorite: 'Moyenne' },
      { Titre: 'Deuxième tâche', Statut: 'En cours', Debut: jour(0), Echeance: jour(4), Priorite: 'Haute' },
      { Titre: 'Troisième tâche', Statut: 'À faire', Debut: jour(5), Echeance: jour(9), Priorite: 'Basse' },
    ],
  };
}

const COULEURS = {
  statuts: [['#E0E3EA', '#1B2430'], ['#CFE0FD', '#16367E'], ['#FBE3B0', '#5C3B00'], ['#C9ECD9', '#0E4A31'], ['#F8D0D0', '#7A1F1F']],
  priorites: [['#F8D0D0', '#7A1F1F'], ['#FBE3B0', '#5C3B00'], ['#E0E3EA', '#1B2430']],
  phases: [['#CFE0FD', '#16367E'], ['#E7D9FB', '#3F2270'], ['#FBE3B0', '#5C3B00'], ['#C9ECD9', '#0E4A31']],
  types: [['#E0E3EA', '#1B2430'], ['#CFE0FD', '#16367E'], ['#E7D9FB', '#3F2270'], ['#F8D0D0', '#7A1F1F']],
};

// Le modèle choisi, dans la langue de la personne : { colonnes, lignes }. Un identifiant inconnu rend la liste simple. Les exemples d'un modèle garni portent des dates autour d'aujourd'hui.
export function modele(id, aujourdhui, langue = 'fr') {
  const contenu = CONTENUS[id];
  if (!contenu) return modeleDepart(aujourdhui);
  const l = LIBELLES[langue === 'en' ? 'en' : 'fr'];
  const k = langue === 'en' ? 1 : 0;
  const jour = n => (n === null ? null : Date.parse(`${ajouterJours(aujourdhui, n)}T00:00:00Z`) / 1000);
  const phases = contenu.phases.map(x => x[k]);
  const types = ['Text', 'Choice', 'Text', 'Date', 'Date', 'Choice', 'Choice', 'Choice'];
  const listes = { 1: [l.statuts, COULEURS.statuts], 5: [l.priorites, COULEURS.priorites], 6: [phases, COULEURS.phases], 7: [l.types, COULEURS.types] };
  const colonnes = l.ids.map((colId, i) => ({ id: colId, type: types[i], isFormula: false, label: l.colonnes[i], ...(listes[i] ? { widgetOptions: choix(...listes[i]) } : {}) }));
  const lignes = contenu.lignes.map(([titre, statut, role, debut, fin, priorite, phase, type]) => Object.fromEntries(
    [titre[k], l.statuts[statut], contenu.roles[role][k], jour(debut), jour(fin), l.priorites[priorite], phases[phase], l.types[type]].map((v, i) => [l.ids[i], v])));
  return { colonnes, lignes };
}
