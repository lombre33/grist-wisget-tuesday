// Le portefeuille : tous les projets enregistrés d'un coup d'œil (tâches ouvertes, terminées, en retard, bloquées, prochaine échéance). Un clic ouvre le projet. Rien n'est écrit.
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { etiquette } from '../core/dates.js';

const t = (cle, vars) => I18n.t(cle, vars);
const COLONNES = ['projet', 'ouvertes', 'faites', 'retard', 'bloquees', 'prochaine'];

const nombre = (colonne, n, alerte) => h('td', { class: `tu-porte-nombre${alerte && n ? ' est-retard' : ''}`, dataset: { colonne } }, String(n));

function ligne(p, actions) {
  return h('tr', { dataset: { projet: p.projet.cle } },
    h('th', { scope: 'row' }, h('button', { type: 'button', class: 'tu-porte-nom', on: { click: () => actions.ouvrirProjetDeTravail(p.projet) } }, p.projet.nom)),
    nombre('ouvertes', p.ouvertes), nombre('faites', p.faites), nombre('retard', p.enRetard, true), nombre('bloquees', p.bloquees),
    h('td', { class: 'tu-porte-prochaine', dataset: { colonne: 'prochaine' } }, p.prochaine ? [h('b', null, etiquette(p.prochaine.fin, I18n.language)), ` ${p.prochaine.titre || t('champ.sansTitre')}`] : '—'));
}

function tableau(projets, actions) {
  return h('section', { class: 'tu-synth-bloc tu-porte-bloc' }, h('table', { class: 'tu-porte-table' },
    h('thead', null, h('tr', null, COLONNES.map(c => h('th', { scope: 'col', dataset: { colonne: c } }, t(`portefeuille.${c}`))))),
    h('tbody', null, projets.map(p => ligne(p, actions)))));
}

export function vuePortefeuille(app, actions) {
  const r = app.portefeuille;
  const illisibles = app.travail.illisibles;
  return h('div', { class: 'tu-synth tu-travail tu-porte', dataset: { defile: 'portefeuille' } },
    h('p', { class: 'tu-travail-resume', dataset: { total: String(r.projets.length) } }, app.travail.lu ? t('portefeuille.resume', { n: r.projets.length, ouvertes: r.ouvertes, retard: r.enRetard }) : t('travail.lecture')),
    r.projets.length ? tableau(r.projets, actions) : null,
    illisibles.length ? h('p', { class: 'tu-vide', dataset: { bloc: 'illisibles' } }, t('portefeuille.illisibles', { liste: illisibles.join(', ') })) : null);
}
