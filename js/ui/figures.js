// Les figures du pop-up de mise en place. L'étape Accès montre une vraie capture du panneau de droite de Grist (assets/onboarding, refaite par test/grist/captures-onboarding.cjs) ; les deux
// autres sont de petits schémas dessinés avec le DOM et les jetons du kit, qui montrent ce que Tuesday va faire. La légende dit laquelle est laquelle.
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { icone } from './icones.js';
import { STATUTS_DEPART } from '../core/modele-depart.js';

const t = (cle, vars) => I18n.t(cle, vars);
const barre = (classe = '') => h('span', { class: `tu-fig-barre ${classe}` });

// Le panneau de droite de Grist, capturé dans la langue de la personne : la liste « Niveau d'accès » et la demande avec « Accepter ».
const capture = () => new URL(`../../assets/onboarding/acces-${I18n.language === 'en' ? 'en' : 'fr'}.png`, import.meta.url).href;
const figureAcces = () => h('img', { class: 'tu-fig-capture', src: capture(), alt: t('fig.acces.alt') });

// Une table de tâches : ce que Tuesday utilisera ou créera (titre, statut, échéance), trois lignes en grisé.
function figureTable() {
  const ligne = (long, statut) => h('div', { class: 'tu-fig-rangee' }, barre(long), h('span', { class: `tu-fig-pastille est-${statut}` }), barre('est-court'));
  return h('div', { class: 'tu-fig-grille' },
    h('div', { class: 'tu-fig-rangee est-tete' }, h('span', null, t('role.titre')), h('span', null, t('role.statut')), h('span', null, t('role.echeance'))),
    ligne('est-long', 'fait'), ligne('', 'cours'), ligne('est-long', 'afaire'),
    h('p', { class: 'tu-fig-note' }, t('fig.table.statuts', { n: STATUTS_DEPART.length })));
}

// La correspondance : les colonnes de la personne à gauche, leur rôle dans Tuesday à droite.
function figureColonnes() {
  const paire = (colonne, role) => h('div', { class: 'tu-fig-paire' }, h('span', { class: 'tu-fig-chip' }, colonne), icone('droite', 12), h('span', { class: 'tu-fig-chip est-role' }, role));
  return h('div', { class: 'tu-fig-liens' },
    h('div', { class: 'tu-fig-entete' }, h('span', null, t('fig.colonnes.vos')), h('span', null, t('fig.colonnes.tuesday'))),
    paire('A', t('role.titre')), paire('B', t('role.statut')), paire('C', t('role.echeance')));
}

const FIGURES = { acces: figureAcces, table: figureTable, colonnes: figureColonnes };

export function figure(etape) {
  return h('figure', { class: `tu-fig est-${etape}` }, FIGURES[etape](), h('figcaption', null, t(etape === 'acces' ? 'fig.capture' : 'fig.legende')));
}
