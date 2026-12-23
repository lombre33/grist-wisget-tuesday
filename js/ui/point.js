// Le point d'équipe : une page en lecture (en retard, terminé depuis une date, à venir sur 14 jours, bloquées, sans responsable) à montrer ou à imprimer ; « Copier » en donne le texte pour un courriel.
// Aucune écriture. La date « depuis » est un réglage de la page, pas du projet : rien n'est gardé.
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { icone } from './icones.js';
import { avatars } from './pastille.js';
import { etiquette } from '../core/dates.js';
import { enTexte, JOURS_A_VENIR } from '../core/point.js';

const t = (cle, vars) => I18n.t(cle, vars);
const RUBRIQUES = ['enRetard', 'termine', 'aVenir', 'bloquees', 'sansResponsable'];

const libelleTache = tache => tache.titre || t('champ.sansTitre');
const quand = tache => (tache.fin ? etiquette(tache.fin, I18n.language) : '');

export const libellesPoint = p => ({
  chiffres: t('point.chiffres', { total: p.chiffres.total, faites: p.chiffres.faites, ouvertes: p.chiffres.ouvertes, enRetard: p.chiffres.enRetard }),
  enRetard: t('point.enRetard'), termine: t('point.termine', { date: etiquette(p.depuis, I18n.language) }), aVenir: t('point.aVenir', { n: JOURS_A_VENIR }), bloquees: t('point.bloquees'), sansResponsable: t('point.sansResponsable'), rien: t('point.rien'),
});

export function texteDuPoint(app) {
  const p = app.lePoint;
  return enTexte(p, { titre: t('point.titreDoc', { projet: app.projet?.nom || app.source, date: etiquette(app.aujourdhui, I18n.language, { day: 'numeric', month: 'long', year: 'numeric' }) }), libelles: libellesPoint(p),
    ligne: x => [libelleTache(x), quand(x), x.responsables.map(r => r.label).join(', ')].filter(Boolean).join(' · ') });
}

function rubrique(cle, taches, libelle, actions) {
  return h('section', { class: 'tu-synth-bloc tu-point-bloc', dataset: { rubrique: cle } },
    h('h3', { class: 'gf-section-title' }, libelle, h('span', { class: 'tu-groupe-compte' }, String(taches.length))),
    taches.length ? h('ul', { class: 'tu-travail-liste' }, taches.map(x => h('li', null, h('button', { type: 'button', class: 'tu-travail-tache', dataset: { id: String(x.id) }, on: { click: () => actions.ouvrirTacheDuPoint(x.id) } },
      h('span', { class: 'tu-travail-titre' }, libelleTache(x)), x.statut ? h('span', { class: 'tu-travail-projet' }, x.statut) : null,
      x.fin ? h('span', { class: `tu-travail-date${cle === 'enRetard' ? ' est-retard' : ''}` }, quand(x)) : null, avatars(x.responsables, 2))))) : h('p', { class: 'tu-vide' }, t('point.rien')));
}

export function vuePoint(app, actions) {
  const p = app.lePoint;
  const libelles = libellesPoint(p);
  return h('div', { class: 'tu-synth tu-point', dataset: { defile: 'point' } },
    h('div', { class: 'tu-point-entete' },
      h('h2', { class: 'tu-point-titre' }, t('point.titreDoc', { projet: app.projet?.nom || app.source, date: etiquette(app.aujourdhui, I18n.language, { day: 'numeric', month: 'long', year: 'numeric' }) })),
      h('p', { class: 'tu-travail-resume', dataset: { chiffres: 'oui' } }, libelles.chiffres)),
    h('div', { class: 'tu-point-actions' },
      h('label', { class: 'tu-point-depuis' }, t('point.depuis'), h('input', { type: 'date', class: 'tu-champ', value: p.depuis, max: app.aujourdhui, dataset: { geste: 'point-depuis' }, on: { change: e => app.poserDepuisPoint(e.target.value) } })),
      h('button', { type: 'button', class: 'gf-btn tu-btn', dataset: { geste: 'point-copier' }, on: { click: () => actions.copierPoint() } }, icone('lien', 14), t('point.copier')),
      h('button', { type: 'button', class: 'gf-btn tu-btn', dataset: { geste: 'point-imprimer' }, on: { click: () => actions.imprimerPoint() } }, icone('tableau', 14), t('point.imprimer'))),
    RUBRIQUES.map(cle => rubrique(cle, p[cle], libelles[cle], actions)));
}
