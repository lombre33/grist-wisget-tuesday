// La structure du document a changé pendant que Tuesday est ouvert (quelqu'un renomme ou supprime une colonne ou la table dans Grist) : Grist garde le même numéro de colonne et de table, ce qui
// permet de suivre un renommage. Aucun DOM, aucune écriture.
import { ROLES } from './mapping.js';

const colonne = (table, id) => table?.colonnes.find(c => c.id === id);

// Rend { source, mapping, renommees: [{ role, avant, apres }], perdues: [{ role, avant }], tableRenommee, tablePerdue }.
export function suivreStructure(avant, apres, source, mapping) {
  const ancienne = avant.tables[source];
  const table = apres.tables[source] ?? Object.values(apres.tables).find(x => ancienne && x.ref === ancienne.ref);
  if (!table) return { source, mapping, renommees: [], perdues: [], tableRenommee: false, tablePerdue: true };
  const sortie = { source: table.id, mapping: { ...mapping }, renommees: [], perdues: [], tableRenommee: table.id !== source, tablePerdue: false };
  for (const role of ROLES) {
    const id = mapping[role];
    if (!id || colonne(table, id)) continue;
    const ref = colonne(ancienne, id)?.ref;
    const nouvelle = ref ? table.colonnes.find(c => c.ref === ref) : null;
    sortie.mapping[role] = nouvelle?.id ?? null;
    (nouvelle ? sortie.renommees : sortie.perdues).push({ role, avant: id, ...(nouvelle ? { apres: nouvelle.id } : {}) });
  }
  return sortie;
}
