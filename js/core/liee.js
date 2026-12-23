// La ligne liée d'une Référence, lue pour la montrer : une liste de champs (libellé, texte, et les références qu'on peut suivre à leur tour). Aucune écriture, aucun DOM.
import { baseType, estReference } from './colonnes.js';
import { jourDepuisGrist, etiquette } from './dates.js';

const liste = v => (Array.isArray(v) ? (v[0] === 'L' ? v.slice(1) : v) : v === null || v === undefined || v === '' ? [] : [v]);
export const idsDe = valeur => liste(valeur).filter(id => typeof id === 'number' && id > 0);

// `refs` : { [colId]: Map(id → texte) } pour les colonnes de la table ; rend [{ id, libelle, texte, liens: [{ table, id, texte }] | null }].
export function champsDeLigne(colonnes, ligne, refs, { langue = 'fr', oui = 'Oui', non = 'Non' } = {}) {
  return colonnes.filter(c => baseType(c.type) !== 'Attachments').map(c => {
    const valeur = ligne[c.id];
    const base = baseType(c.type);
    if (estReference(c.type) && c.table) {
      const liens = idsDe(valeur).map(id => ({ table: c.table, id, texte: refs?.[c.id]?.get(id) ?? `#${id}` }));
      return { id: c.id, libelle: c.libelle, texte: liens.map(l => l.texte).join(', '), liens };
    }
    let texte;
    if (base === 'Date' || base === 'DateTime') texte = etiquette(jourDepuisGrist(valeur, c.type) ?? '', langue, { day: 'numeric', month: 'short', year: 'numeric' });
    else if (base === 'Bool') texte = valeur ? oui : non;
    else texte = liste(valeur).map(String).join(', ');
    return { id: c.id, libelle: c.libelle, texte, liens: null };
  });
}
