// Les vues enregistrées de l'équipe : un nom et les réglages d'affichage (vue, regroupement, tri, zoom, couleurs, filtres), gardés en JSON dans la colonne `Views` du projet.
// Ni « Je suis… » ni les lignes repliées : ce sont les choix de chacun. Lecture tolérante, aucun DOM.
import { lire as lireReglages } from './reglages.js';

export const COLONNE_VUES = ['Views', 'Text'];
export const MAX_VUES = 20;
const CHAMPS = ['vue', 'regroupement', 'tri', 'zoom', 'colorier', 'masques', 'filtres'];

export const extraire = reglages => Object.fromEntries(CHAMPS.map(k => [k, reglages[k]]));
const propre = reglages => extraire(lireReglages(JSON.stringify(reglages ?? {})));

export function lireVues(texte) {
  let brut = [];
  try { const v = JSON.parse(texte || '[]'); if (Array.isArray(v)) brut = v; } catch (e) { brut = []; }
  return brut.filter(v => v && typeof v.nom === 'string' && v.nom.trim()).slice(0, MAX_VUES).map(v => ({ nom: v.nom.trim(), reglages: propre(v.reglages) }));
}

export const ecrireVues = vues => JSON.stringify(vues);

// Une vue du même nom est remplacée à sa place ; sinon la nouvelle s'ajoute à la fin.
export function ajouterVue(vues, nom, reglages) {
  const vue = { nom: nom.trim(), reglages: propre(reglages) };
  return vues.some(v => v.nom === vue.nom) ? vues.map(v => (v.nom === vue.nom ? vue : v)) : [...vues, vue];
}

export const retirerVue = (vues, nom) => vues.filter(v => v.nom !== nom);

// Le nom de la vue enregistrée qui montre exactement ce que l'écran montre, ou null.
export function vueCourante(vues, reglages) {
  const ici = JSON.stringify(propre(reglages));
  return vues.find(v => JSON.stringify(v.reglages) === ici)?.nom ?? null;
}
