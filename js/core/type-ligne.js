// Le type d'une ligne (tâche, jalon, décision, risque) se lit sur une colonne Choix que la personne a déjà, nommée « Type » ou « Nature », dont au moins un choix est jalon, décision ou risque.
// Rien n'est créé ni enregistré : sans cette colonne, il n'y a pas de type. Une valeur qui n'est aucun des trois est une tâche ordinaire. Aucun DOM.
import { normaliser } from './texte.js';
import { baseType } from './colonnes.js';

const NOMS = ['type', 'type de ligne', 'nature', 'row type', 'kind'];
const SENS = [['jalon', /^(jalons?|milestones?)$/], ['decision', /^decisions?$/], ['risque', /^(risques?|risks?)$/]];

export const sensDe = valeur => SENS.find(([, motif]) => motif.test(normaliser(valeur)))?.[0] ?? null;

// L'identifiant de la colonne de type, ou null. Une colonne déjà reliée à un autre rôle n'est pas reprise.
export function colonneType(colonnes, mapping) {
  const prises = new Set(Object.values(mapping ?? {}).filter(Boolean));
  const col = colonnes.find(c => baseType(c.type) === 'Choice' && !prises.has(c.id)
    && (NOMS.includes(normaliser(c.libelle)) || NOMS.includes(normaliser(c.id))) && c.choix.some(x => sensDe(x.valeur)));
  return col?.id ?? null;
}
