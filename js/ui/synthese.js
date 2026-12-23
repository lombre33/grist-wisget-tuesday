// Vue Synthèse : des comptes de tâches, lisibles d'un coup d'œil (en retard, cette semaine, par statut, par personne), et les listes à traiter. Rien n'est calculé ici au-delà de comptes ; un clic ouvre la fiche
// ou règle un filtre. Les filtres de la barre s'appliquent : la synthèse d'une personne, d'une priorité…
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { avatar, avatars } from './pastille.js';
import { synthese, SANS } from '../core/synthese.js';
import { selection } from '../core/vue.js';
import { etiquette } from '../core/dates.js';

const t = (cle, vars) => I18n.t(cle, vars);

const tuile = (cle, valeur, sous, { alerte = false, clic = null } = {}) => h(clic ? 'button' : 'div', {
  type: clic ? 'button' : null, class: `tu-tuile${alerte && valeur ? ' est-alerte' : ''}`, dataset: { tuile: cle }, on: clic ? { click: clic } : {},
}, h('span', { class: 'tu-tuile-valeur' }, String(valeur)), h('span', { class: 'tu-tuile-nom' }, t(`synth.${cle}`)), sous ? h('span', { class: 'tu-tuile-sous' }, sous) : null);

function barreStatuts(app, s) {
  const total = s.parStatut.reduce((n, x) => n + x.n, 0);
  const choix = app.choix('statut');
  const nom = v => (v === SANS ? t('statut.sans') : v);
  return h('section', { class: 'tu-synth-bloc', dataset: { bloc: 'statuts' } }, h('h3', { class: 'gf-section-title' }, t('synth.parStatut')),
    h('div', { class: 'tu-synth-pile', role: 'img', 'aria-label': s.parStatut.map(x => `${nom(x.valeur)} ${x.n}`).join(', ') },
      s.parStatut.map(x => { const c = choix.find(k => k.valeur === x.valeur); return h('span', { class: `tu-synth-seg${c?.fond ? '' : ' est-neutre'}`, vars: { '--n': String(x.n), ...(c?.fond ? { '--c-fond': c.fond } : {}) }, title: `${nom(x.valeur)} : ${x.n}` }); })),
    h('ul', { class: 'tu-synth-legende' }, s.parStatut.map(x => { const c = choix.find(k => k.valeur === x.valeur);
      return h('li', { dataset: { statut: x.valeur } }, h('span', { class: `tu-synth-pastille${c?.fond ? '' : ' est-neutre'}`, vars: c?.fond ? { '--c-fond': c.fond } : {} }), h('span', { class: 'tu-synth-libelle' }, nom(x.valeur)), h('b', null, String(x.n))); })),
    total ? null : h('p', { class: 'tu-vide' }, t('synth.vide')));
}

function parPersonne(s) {
  const max = Math.max(1, ...s.parResponsable.map(r => r.total));
  return h('section', { class: 'tu-synth-bloc', dataset: { bloc: 'personnes' } }, h('h3', { class: 'gf-section-title' }, t('synth.parPersonne')),
    s.parResponsable.length ? h('ul', { class: 'tu-synth-lignes' }, s.parResponsable.map(r => h('li', { class: 'tu-synth-ligne', dataset: { personne: String(r.id) } },
      h('span', { class: 'tu-synth-qui' }, r.id === SANS ? null : avatar(r.label), h('span', { class: 'tu-synth-libelle' }, r.id === SANS ? t('responsable.sans') : r.label)),
      h('span', { class: 'tu-synth-jauge', vars: { '--l': String(r.total), '--max': String(max) }, role: 'img', 'aria-label': t('synth.faitesSur', { faites: r.faites, total: r.total }) },
        h('span', { class: 'tu-synth-fait', vars: { '--n': String(r.faites), '--l': String(r.total) } })),
      h('span', { class: 'tu-synth-nombres' }, t('synth.faitesSur', { faites: r.faites, total: r.total }), r.enRetard ? h('span', { class: 'tu-synth-retard' }, t('synth.nEnRetard', { n: r.enRetard })) : null)))) : h('p', { class: 'tu-vide' }, t('synth.vide')));
}

function liste(app, actions, cle, taches) {
  return h('section', { class: 'tu-synth-bloc', dataset: { bloc: cle } }, h('h3', { class: 'gf-section-title' }, t(`synth.${cle}`), h('span', { class: 'tu-groupe-compte' }, String(taches.length))),
    taches.length ? h('ul', { class: 'tu-synth-taches' }, taches.slice(0, 8).map(x => h('li', null, h('button', { type: 'button', class: `tu-synth-tache${x.id === app.selection ? ' est-selectionnee' : ''}`, dataset: { id: String(x.id) }, on: { click: () => actions.ouvrirFiche(x.id) } },
      h('span', { class: 'tu-synth-libelle' }, x.titre || t('champ.sansTitre')), h('span', { class: `tu-synth-date${cle === 'enRetardListe' ? ' est-retard' : ''}` }, etiquette(x.fin, I18n.language)), avatars(x.responsables, 2))))) : h('p', { class: 'tu-vide' }, t(`synth.${cle}Vide`)),
    taches.length > 8 ? h('p', { class: 'tu-vide' }, t('synth.etAutres', { n: taches.length - 8 })) : null);
}

// Depuis la dernière visite : les tâches nouvelles ou changées, un clic ouvre la fiche, « Tout marquer comme vu » éteint le repère (dans ce navigateur seulement).
function depuisVisite(app, actions) {
  const taches = app.suivi.liste;
  return h('section', { class: 'tu-synth-bloc', dataset: { bloc: 'depuis-visite' } },
    h('h3', { class: 'gf-section-title' }, t('suivi.titre'), h('span', { class: 'tu-groupe-compte' }, String(taches.length)),
      h('button', { type: 'button', class: 'gf-btn gf-btn-sm tu-btn tu-suivi-vu', 'aria-disabled': taches.length ? null : 'true', title: taches.length ? t('suivi.toutVuAide') : t('suivi.rien'), dataset: { geste: 'suivi-tout-vu' }, on: { click: () => (taches.length ? app.suivi.toutVu() : null) } }, t('suivi.toutVu'))),
    taches.length ? h('ul', { class: 'tu-synth-taches' }, taches.slice(0, 8).map(x => h('li', null, h('button', { type: 'button', class: 'tu-synth-tache', dataset: { id: String(x.id) }, on: { click: () => actions.ouvrirFiche(x.id) } },
      h('span', { class: 'tu-synth-libelle' }, x.titre || t('champ.sansTitre')), h('span', { class: `tu-suivi est-${app.suivi.marque(x.id)}` }, t(`suivi.${app.suivi.marque(x.id)}`)))))) : h('p', { class: 'tu-vide' }, app.suivi.cle ? t('suivi.rien') : t('suivi.pasEncore')),
    taches.length > 8 ? h('p', { class: 'tu-vide' }, t('synth.etAutres', { n: taches.length - 8 })) : null);
}

export function vueSynthese(app, actions) {
  const sel = selection(app.taches, app.arbre, app.reglages);
  const s = synthese(app.taches.filter(x => sel.passants.has(x.id)), app.aujourdhui, app.choix('statut').map(c => c.valeur));
  const voirRetard = () => app.regler({ vue: 'tableau', filtres: { ...app.reglages.filtres, retard: true } });
  return h('div', { class: 'tu-synth', dataset: { defile: 'synthese' } },
    h('div', { class: 'tu-tuiles' },
      tuile('faites', s.faites, t('synth.faitesSur', { faites: s.faites, total: s.total })),
      tuile('enRetard', s.enRetard, null, { alerte: true, clic: s.enRetard ? voirRetard : null }),
      tuile('cetteSemaine', s.cetteSemaine, null),
      tuile('sansResponsable', s.sansResponsable, null),
      tuile('sansDate', s.sansDate, null)),
    depuisVisite(app, actions), barreStatuts(app, s), parPersonne(s), liste(app, actions, 'enRetardListe', s.enRetardListe), liste(app, actions, 'aVenir', s.aVenir));
}
