// Vue Charge : qui a combien de tâches ouvertes, semaine par semaine. Un compte de tâches (jamais d'heures : Tuesday ne calcule pas), la teinte suit le compte le plus élevé affiché. Un clic sur une case liste ses tâches.
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { icone } from './icones.js';
import { ecranVide } from './vide.js';
import { avatar } from './pastille.js';
import { ouvrirMenu } from './menu.js';
import { charge, SANS } from '../core/synthese.js';
import { selection } from '../core/vue.js';
import { etiquette, semaineIso } from '../core/dates.js';

const t = (cle, vars) => I18n.t(cle, vars);
export const SEMAINES = 6;

function liste(app, actions, ancre, taches, titre) {
  ouvrirMenu(ancre, [{ titre }, ...taches.map(x => ({ label: x.titre || t('champ.sansTitre'), valeur: x.id }))], it => actions.ouvrirFiche(it.valeur), { large: true, etiquette: titre });
}

function caseCharge(app, actions, ligne, colonne, taches, max) {
  const nom = ligne.id === SANS ? t('responsable.sans') : ligne.label;
  if (!taches.length) return h('span', { class: 'tu-charge-case est-vide' });
  return h('button', { type: 'button', class: 'tu-charge-case', dataset: { n: String(taches.length) }, vars: { '--chaleur': `${Math.round((taches.length / max) * 70) + 12}%` },
    'aria-label': t('charge.caseAria', { n: taches.length, nom, debut: etiquette(colonne.debut, I18n.language) }), on: { click: e => liste(app, actions, e.currentTarget, taches, `${nom} · ${etiquette(colonne.debut, I18n.language)}`) } }, String(taches.length));
}

export function vueCharge(app, actions) {
  const sel = selection(app.taches, app.arbre, app.reglages);
  const decalage = app.chargeDecalage ?? 0;
  const c = charge(app.taches.filter(x => sel.passants.has(x.id)), app.arbre, app.aujourdhui, { decalage, semaines: SEMAINES });
  const aller = n => { app.chargeDecalage = n === 0 ? 0 : decalage + n; app.emettre(); };
  const max = Math.max(1, c.max);
  const tete = h('div', { class: 'tu-charge-tete' },
    h('button', { type: 'button', class: 'gf-btn tu-btn tu-btn-icone', 'aria-label': t('charge.avant'), title: t('charge.avant'), dataset: { geste: 'charge-avant' }, on: { click: () => aller(-SEMAINES) } }, icone('gauche')),
    h('button', { type: 'button', class: 'gf-btn tu-btn tu-btn-icone', 'aria-label': t('charge.apres'), title: t('charge.apres'), dataset: { geste: 'charge-apres' }, on: { click: () => aller(SEMAINES) } }, icone('droite')),
    h('button', { type: 'button', class: 'gf-btn tu-btn', 'aria-disabled': decalage === 0 ? 'true' : null, dataset: { geste: 'charge-aujourdhui' }, on: { click: () => aller(0) } }, t('charge.aujourdhui')),
    h('span', { class: 'tu-charge-note' }, t('charge.note')));
  const grille = h('div', { class: 'tu-charge-grille', role: 'table', vars: { '--semaines': String(SEMAINES) } },
    h('div', { class: 'tu-charge-ligne est-entete', role: 'row' }, h('span', { class: 'tu-charge-qui', role: 'columnheader' }),
      c.colonnes.map(col => h('span', { class: `tu-charge-sem${col.debut <= app.aujourdhui && app.aujourdhui <= col.fin ? ' est-courante' : ''}`, role: 'columnheader', dataset: { debut: col.debut } },
        h('b', null, t('charge.semaine', { n: semaineIso(col.debut).semaine })), h('small', null, etiquette(col.debut, I18n.language)))),
      h('span', { class: 'tu-charge-sans', role: 'columnheader' }, t('charge.sansDate'))),
    c.lignes.map(l => h('div', { class: 'tu-charge-ligne', role: 'row', dataset: { personne: String(l.id) } },
      h('span', { class: 'tu-charge-qui', role: 'rowheader' }, l.id === SANS ? null : avatar(l.label), h('span', { class: 'tu-synth-libelle' }, l.id === SANS ? t('responsable.sans') : l.label)),
      c.colonnes.map((col, i) => caseCharge(app, actions, l, col, l.cases[i], max)),
      l.sansDate.length ? h('button', { type: 'button', class: 'tu-charge-case est-sans', dataset: { n: String(l.sansDate.length) }, on: { click: e => liste(app, actions, e.currentTarget, l.sansDate, `${l.id === SANS ? t('responsable.sans') : l.label} · ${t('charge.sansDate')}`) } }, String(l.sansDate.length)) : h('span', { class: 'tu-charge-case est-vide' }))));
  return h('div', { class: 'tu-charge', dataset: { defile: 'charge' } }, tete, c.lignes.length ? grille : ecranVide({ nom: 'charge', titre: 'charge.vide', texte: 'charge.videPhrase' }));
}
