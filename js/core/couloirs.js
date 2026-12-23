// Les couloirs du kanban : une rangée de colonnes de statut par personne, priorité ou groupe (le regroupement choisi). Déposer dans un autre couloir change le champ du couloir. Aucun DOM.
import { baseType } from './colonnes.js';

export const PAR_COULOIR = ['responsable', 'priorite', 'groupe'];

// Ce qu'écrit un changement de couloir, ou null (rien à changer, ou valeur qu'on ne sait pas écrire).
// `depuis` / `vers` : les couloirs { cle, label, sans } ; `col` : la colonne du rôle ; `refs` : Map(id → texte) de ses références.
export function changementCouloir(tache, par, depuis, vers, col, refs) {
  if (!col || col.formule || depuis.cle === vers.cle) return null;
  if (par === 'priorite') return { priorite: vers.sans ? '' : vers.cle };
  if (par === 'groupe') {
    if (baseType(col.type) !== 'Ref') return { groupe: vers.sans ? '' : vers.cle };
    if (vers.sans) return { groupe: 0 };
    const id = [...(refs ?? [])].find(([, texte]) => texte === vers.cle)?.[0];
    return id ? { groupe: id } : null;
  }
  if (par === 'responsable') return { responsable: responsablesApres(tache, depuis, vers, baseType(col.type)) };
  return null;
}

// La personne du couloir de départ est remplacée par celle d'arrivée ; les autres responsables restent.
function responsablesApres(tache, depuis, vers, base) {
  const restants = tache.responsables.map(r => r.id).filter(id => id !== depuis.cle && id !== vers.cle);
  const ids = vers.sans ? restants : [...restants, vers.cle];
  if (base === 'Ref') return vers.sans ? 0 : vers.cle;
  return base === 'Text' ? ids.join(', ') : ids;
}
