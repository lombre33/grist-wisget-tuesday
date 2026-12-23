// Un projet enregistré : une ligne de `Tuesday_Projects` (table source + une colonne de texte par rôle, lisible et corrigeable depuis Grist). Aller-retour ligne ↔ correspondance.
import { ROLES } from './mapping.js';

export const TABLE_PROJETS = 'Tuesday_Projects';
export const CLE_PROJET_PAGE = 'tuesday_project'; // réglage de la vue : le projet sur lequel cette page s'ouvre
export const SCHEMA = 1;
const PREFIXE = { titre: 'ColTitle', statut: 'ColStatus', responsable: 'ColAssignee', predecesseurs: 'ColPredecessors', debut: 'ColStart', echeance: 'ColDue', priorite: 'ColPriority', etiquettes: 'ColLabels', parent: 'ColParent', groupe: 'ColGroup', avancement: 'ColProgress', ordre: 'ColOrder', description: 'ColDescription' };

export const colonneDuRole = role => PREFIXE[role];

// Les colonnes que Tuesday_Projects doit avoir (identifiant, type) : à créer une fois, avec l'accord de la personne.
export const COLONNES_PROJETS = [
  ['Name', 'Text'], ['ProjectType', 'Text'], ['Folder', 'Text'], ['ModifiedAt', 'DateTime:UTC'], ['Source', 'Text'],
  ...ROLES.map(r => [PREFIXE[r], 'Text']), ['Settings', 'Text'], ['Schema', 'Int'],
];

export function depuisLigne(ligne) {
  if (!ligne || !ligne.Source) return null;
  const mapping = Object.fromEntries(ROLES.map(r => [r, ligne[PREFIXE[r]] ? String(ligne[PREFIXE[r]]) : null]));
  return { id: ligne.id, nom: String(ligne.Name ?? ''), dossier: String(ligne.Folder ?? ''), source: String(ligne.Source), mapping, reglages: typeof ligne.Settings === 'string' ? ligne.Settings : '', schema: ligne.Schema ?? 0 };
}

export function versLigne({ nom, source, mapping, reglages = '' }, maintenant = Date.now() / 1000) {
  const ligne = { Name: nom, ProjectType: 'projet', Folder: '', ModifiedAt: Math.floor(maintenant), Source: source, Settings: reglages, Schema: SCHEMA };
  for (const r of ROLES) ligne[PREFIXE[r]] = mapping?.[r] ?? '';
  return ligne;
}

// Identifiant stable d'un projet pour la clé de stockage : la ligne enregistrée, sinon la table source.
export const idProjet = (projet, source) => (projet?.id ? `p${projet.id}` : `t_${source}`);
