// Les colonnes facultatives : dates prévues et temps passé. Elles se lisent sur les colonnes que la table a déjà, reconnues à leur nom et à leur type, et ne sont jamais enregistrées dans
// Tuesday_Projects ; quand elles manquent, l'app propose de les ajouter à la table (au seul accord de la personne). Rien n'est calculé qui s'écrive : l'écart est un affichage. Aucun DOM.
import { normaliser } from './texte.js';
import { baseType } from './colonnes.js';
import { ecartJours } from './dates.js';

export const OPTIONS = {
  debutPrevu: {
    groupe: 'prevu', types: ['Date', 'DateTime'], type: 'Date',
    noms: ['debut prevu', 'date de debut prevue', 'debut previsionnel', 'debut initial', 'planned start', 'baseline start'],
    id: { fr: 'Debut_prevu', en: 'Planned_start' }, libelle: { fr: 'Début prévu', en: 'Planned start' },
  },
  echeancePrevue: {
    groupe: 'prevu', types: ['Date', 'DateTime'], type: 'Date',
    noms: ['echeance prevue', 'fin prevue', 'date de fin prevue', 'echeance initiale', 'echeance previsionnelle', 'planned due', 'planned due date', 'planned end', 'baseline due', 'baseline end'],
    id: { fr: 'Echeance_prevue', en: 'Planned_due' }, libelle: { fr: 'Échéance prévue', en: 'Planned due date' },
  },
  tempsPasse: {
    groupe: 'temps', types: ['Numeric', 'Int'], type: 'Numeric',
    noms: ['temps passe', 'temps passe h', 'temps passe heures', 'heures passees', 'time spent', 'time spent h', 'time spent hours', 'hours spent'],
    id: { fr: 'Temps_passe', en: 'Time_spent' }, libelle: { fr: 'Temps passé (h)', en: 'Time spent (h)' },
  },
};

export const ROLES_OPTION = Object.keys(OPTIONS);
export const GROUPES_OPTION = [...new Set(ROLES_OPTION.map(r => OPTIONS[r].groupe))];
export const rolesDuGroupe = groupe => ROLES_OPTION.filter(r => OPTIONS[r].groupe === groupe);

// { role: colId | null } : une colonne déjà reliée à un rôle (ou prise par une autre option) n'est pas reprise.
export function detecterOptions(colonnes, mapping) {
  const prises = new Set(Object.entries(mapping ?? {}).filter(([role]) => !ROLES_OPTION.includes(role)).map(([, id]) => id).filter(Boolean));
  const sortie = {};
  for (const role of ROLES_OPTION) {
    const o = OPTIONS[role];
    const col = colonnes.find(c => !prises.has(c.id) && o.types.includes(baseType(c.type)) && (o.noms.includes(normaliser(c.libelle)) || o.noms.includes(normaliser(c.id))));
    sortie[role] = col?.id ?? null;
    if (col) prises.add(col.id);
  }
  return sortie;
}

// Les colonnes à créer pour les groupes demandés : celles que la table n'a pas encore, avec un identifiant libre. Rend [{ role, colId, info }].
export function colonnesACreer(groupes, colonnes, mapping, langue = 'fr') {
  const l = langue === 'en' ? 'en' : 'fr';
  const detectees = detecterOptions(colonnes, mapping);
  const pris = new Set(colonnes.map(c => c.id.toLowerCase()));
  return ROLES_OPTION.filter(role => groupes.includes(OPTIONS[role].groupe) && !detectees[role]).map(role => {
    const o = OPTIONS[role];
    let colId = o.id[l];
    for (let n = 2; pris.has(colId.toLowerCase()); n++) colId = `${o.id[l]}${n}`;
    pris.add(colId.toLowerCase());
    return { role, colId, info: { label: o.libelle[l], type: o.type, isFormula: false } };
  });
}

// Jours entre la date prévue et la date actuelle : positif = plus tard que prévu. null s'il manque l'une des deux.
export const glissement = (prevue, actuelle) => (prevue && actuelle ? ecartJours(prevue, actuelle) : null);

// Ce que « Reprendre les dates actuelles comme prévues » écrit : une ligne par tâche dont le prévu diffère des dates actuelles. Une date actuelle vide ne vide pas le prévu.
export function lotPrevisions(taches, mapping) {
  return taches.map(t => {
    const parRole = {};
    if (mapping.debutPrevu && t.debut && t.debut !== t.debutPrevu) parRole.debutPrevu = t.debut;
    if (mapping.echeancePrevue && t.fin && t.fin !== t.finPrevue) parRole.echeancePrevue = t.fin;
    return { id: t.id, parRole };
  }).filter(x => Object.keys(x.parRole).length);
}
