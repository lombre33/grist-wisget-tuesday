// « Mon travail » : mes tâches ouvertes dans tous les projets, par échéance (en retard, aujourd'hui, cette semaine, plus tard, sans date). Un clic ouvre le projet sur la fiche de la tâche.
// Rien n'est écrit ici ; un projet qui ne me reconnaît pas est dit, avec de quoi l'ouvrir pour régler « Je suis… ».
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { icone } from './icones.js';
import { pastille } from './pastille.js';
import { etiquette } from '../core/dates.js';

const t = (cle, vars) => I18n.t(cle, vars);

function ligne(entree, plage) {
  const { projet, tache } = entree;
  return h('li', null, h('button', { type: 'button', class: 'tu-travail-tache', dataset: { projet: projet.cle, id: String(tache.id) }, on: { click: () => entree.ouvrir() } },
    h('span', { class: 'tu-travail-titre' }, tache.titre || t('champ.sansTitre')),
    h('span', { class: 'tu-travail-projet' }, projet.nom),
    tache.statut ? pastille(tache.statut) : null,
    tache.fin ? h('span', { class: `tu-travail-date${plage === 'retard' ? ' est-retard' : ''}` }, etiquette(tache.fin, I18n.language)) : null));
}

function groupe(g, actions) {
  return h('section', { class: 'tu-synth-bloc tu-travail-groupe', dataset: { plage: g.plage } },
    h('h3', { class: 'gf-section-title' }, t(`travail.${g.plage}`), h('span', { class: 'tu-groupe-compte' }, String(g.taches.length))),
    h('ul', { class: 'tu-travail-liste' }, g.taches.map(x => ligne({ ...x, ouvrir: () => actions.ouvrirTacheDeTravail(x.projet, x.tache.id) }, g.plage))));
}

function sansPersonne(projets, actions) {
  return h('section', { class: 'tu-synth-bloc tu-travail-sans', dataset: { bloc: 'sans-personne' } },
    h('h3', { class: 'gf-section-title' }, t('travail.sansPersonneTitre')), h('p', { class: 'tu-vide' }, t('travail.sansPersonne')),
    h('ul', { class: 'tu-travail-liste' }, projets.map(p => h('li', null, h('button', { type: 'button', class: 'gf-btn gf-btn-sm tu-btn', dataset: { projet: p.cle, geste: 'travail-ouvrir-projet' }, on: { click: () => actions.ouvrirProjetDeTravail(p) } }, icone('droite', 14), p.nom)))));
}

export function vueTravail(app, actions) {
  const r = app.travail.resultat;
  const groupes = r.groupes.filter(g => g.taches.length);
  return h('div', { class: 'tu-synth tu-travail', dataset: { defile: 'travail' } },
    h('p', { class: 'tu-travail-resume', dataset: { total: String(r.total) } }, r.total ? t('travail.resume', { n: r.total }) : app.travail.lu ? t('travail.rien') : t('travail.lecture')),
    groupes.map(g => groupe(g, actions)),
    r.sansPersonne.length ? sansPersonne(r.sansPersonne, actions) : null);
}

export function barreTravail(app, actions, droite, { titre = t('travail.titre'), pictogramme = 'personne' } = {}) {
  return h('header', { class: 'tu-barre tu-barre-travail' },
    h('button', { type: 'button', class: 'gf-btn gf-btn-quiet tu-btn', dataset: { geste: 'travail-retour' }, title: t('travail.retourTitre'), on: { click: () => actions.fermerEcran() } }, icone('gauche', 14), h('span', { class: 'tu-btn-texte' }, t('travail.retour'))),
    h('h2', { class: 'tu-travail-nom' }, icone(pictogramme, 16), titre), h('span', { class: 'tu-espace' }), ...droite);
}
