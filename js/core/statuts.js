// Ajouter un choix à la colonne Statut (ce que Grist fait quand on tape un choix neuf) : le reste des options de la colonne est gardé tel quel. Aucun DOM.
import { normaliser } from './texte.js';
import { optionsDe } from './colonnes.js';

// `brut` : widgetOptions tel que Grist le donne. Rend { raison } (« vide », « existe ») ou { apres } : le texte à écrire.
export function avecNouveauChoix(brut, nom) {
  const propre = String(nom ?? '').trim();
  if (!propre) return { raison: 'vide' };
  const options = optionsDe(brut);
  const choix = Array.isArray(options.choices) ? options.choices.map(String) : [];
  if (choix.some(c => normaliser(c) === normaliser(propre))) return { raison: 'existe' };
  return { apres: JSON.stringify({ ...options, choices: [...choix, propre] }) };
}
