// La ligne liée dans la fiche : le fil d'Ariane (la tâche, puis chaque Référence suivie) et les champs de la ligne, en lecture.
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { icone } from './icones.js';
import { ouvrirMenu } from './menu.js';
import { baseType, estReference } from '../core/colonnes.js';
import { idsDe } from '../core/liee.js';

const t = (cle, vars) => I18n.t(cle, vars);

export const lienLigne = (app, table, id, texte) => h('button', { type: 'button', class: 'tu-lien', dataset: { liee: `${table}:${id}` }, title: t('liee.ouvrir', { table }), on: { click: () => app.liees.ouvrir(table, id) } }, texte);

// Le bouton « voir la ligne liée » à côté d'un champ de la tâche qui est une Référence vers une autre table (responsable, groupe).
export function boutonLiee(app, tache, role) {
  const col = app.colonne(role);
  if (!col || !estReference(col.type) || !col.table || col.table === app.source) return null;
  const ids = idsDe(tache.brut[col.id]);
  if (!ids.length) return null;
  const nom = id => app.refs[col.id]?.get(id) ?? `#${id}`;
  const libelle = t('liee.ouvrir', { table: col.table });
  return h('button', { type: 'button', class: 'gf-btn gf-btn-quiet tu-btn tu-btn-icone', 'aria-label': libelle, title: libelle, dataset: { geste: `liee-${role}` },
    on: { click: e => { if (ids.length === 1) app.liees.ouvrir(col.table, ids[0]); else ouvrirMenu(e.currentTarget, ids.map(id => ({ label: nom(id), valeur: id })), it => app.liees.ouvrir(col.table, it.valeur), { etiquette: libelle }); } } }, icone('droite', 14));
}

export function filAriane(app, tache) {
  const fil = app.liees.fil;
  const noms = [tache.titre || t('champ.sansTitre'), ...fil.map(p => p.nom)];
  return h('nav', { class: 'tu-fil', 'aria-label': t('liee.fil') }, noms.map((nom, i) => [
    i ? h('span', { class: 'tu-fil-sep', 'aria-hidden': 'true' }, icone('droite', 12)) : null,
    i < noms.length - 1 ? h('button', { type: 'button', class: 'tu-lien', dataset: { fil: String(i) }, on: { click: () => app.liees.revenir(i) } }, nom) : h('span', { 'aria-current': 'page' }, nom),
  ]));
}

export function ligneLiee(app) {
  const c = app.liees.courante;
  const champs = app.liees.champs({ langue: I18n.language, oui: t('liee.oui'), non: t('liee.non') });
  return h('section', { class: 'tu-fiche-section tu-liee', dataset: { table: c.table } },
    h('h3', { class: 'gf-section-title' }, t('liee.titre', { table: c.table })),
    champs.map(f => h('div', { class: 'tu-champ', dataset: { role: f.id } }, h('span', { class: 'tu-champ-libelle' }, f.libelle),
      h('div', { class: 'tu-champ-valeur' }, f.liens ? (f.liens.length ? f.liens.map(l => lienLigne(app, l.table, l.id, l.texte)) : '—') : h('span', { class: 'tu-lecture' }, f.texte || '—')))));
}
