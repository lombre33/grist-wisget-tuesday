// La feuille de route : une page sobre à montrer ou à imprimer, les phases avec leurs dates et leurs jalons. Rien ne s'y modifie.
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { icone } from './icones.js';
import { etiquette } from '../core/dates.js';

const t = (cle, vars) => I18n.t(cle, vars);
const jour = iso => etiquette(iso, I18n.language);

function jalon(x, aujourdhui) {
  const retard = !x.termine && x.fin && x.fin < aujourdhui;
  const etat = x.termine ? t('route.atteint') : retard ? t('statut.retard') : '';
  return h('li', { class: `tu-route-jalon${x.termine ? ' est-atteint' : ''}${retard ? ' est-retard' : ''}`, dataset: { id: String(x.id) } },
    icone(x.termine ? 'coche' : 'jalon', 12), h('b', null, jour(x.finEff)), h('span', { class: 'tu-route-titre' }, x.titre || t('champ.sansTitre')), etat ? h('span', { class: 'tu-route-etat' }, etat) : null);
}

function phase(p, aujourdhui, seule) {
  const nom = p.nom || t(seule ? 'route.projet' : 'route.sansGroupe');
  const dates = !p.debut ? t('route.sansDate') : p.debut === p.fin ? jour(p.debut) : `${jour(p.debut)} → ${jour(p.fin)}`;
  return h('section', { class: 'tu-synth-bloc tu-route-phase', dataset: { phase: p.nom } },
    h('h3', { class: 'gf-section-title' }, h('span', { class: 'tu-route-nom' }, nom), h('span', { class: 'tu-route-dates' }, dates), h('span', { class: 'tu-groupe-compte', title: t('route.faites') }, `${p.faites}/${p.total}`)),
    p.jalons.length ? h('ul', { class: 'tu-route-liste' }, p.jalons.map(x => jalon(x, aujourdhui))) : h('p', { class: 'tu-vide' }, t('route.aucunJalon')));
}

export function vueRoute(app) {
  const phases = app.laRoute;
  const seule = phases.length === 1;
  return h('div', { class: 'tu-synth tu-route', dataset: { defile: 'route' } },
    h('p', { class: 'tu-travail-resume' }, app.projet?.nom || app.source), phases.map(p => phase(p, app.aujourdhui, seule)));
}
