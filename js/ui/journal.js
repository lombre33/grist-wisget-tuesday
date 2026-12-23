// La section « Journal » de la fiche : qui a changé le statut, le responsable ou l'échéance, quand, avant et après. Avant l'accord, un bouton l'active (après un dialogue qui dit ce qui est ajouté au
// document). Une entrée ne se retire pas depuis Tuesday : c'est la trace.
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { etiquette } from '../core/dates.js';

const t = (cle, vars) => I18n.t(cle, vars);
export const MONTRES = 20;

const instant = secondes => (secondes === null ? '' : new Intl.DateTimeFormat(I18n.language, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(secondes * 1000)));
const valeur = (role, v) => (!v ? '—' : role === 'echeance' ? etiquette(v, I18n.language) : v);

function entree(e) {
  const { role, de, vers } = e.changement;
  return h('li', { class: 'tu-journal-entree', dataset: { journal: String(e.id), role } },
    h('span', { class: 'tu-journal-qui' }, `${e.auteur || t('journal.quelquun')} · ${instant(e.quand)}`),
    h('span', { class: 'tu-journal-quoi' }, `${t(`role.${role}`)} : ${valeur(role, de)} → ${valeur(role, vers)}`));
}

function proposer(app, actions) {
  const raison = app.journal.raisonActiver;
  return [h('p', { class: 'tu-vide' }, t('journal.inactif')),
    h('button', { type: 'button', class: 'gf-btn gf-btn-sm tu-btn', 'aria-disabled': raison ? 'true' : null, title: raison ? t(raison) : t('journal.activerAide'), dataset: { geste: 'journal-activer' }, on: { click: () => (raison ? app.notifier({ cle: raison, type: 'info' }) : actions.activerJournal()) } }, t('journal.activer'))];
}

export function sectionJournal(app, actions, tache) {
  const entrees = app.journal.actif ? app.journal.de(tache.id) : [];
  return h('section', { class: 'tu-fiche-section', dataset: { section: 'journal' } },
    h('h3', { class: 'gf-section-title' }, t('journal.titre'), app.journal.actif ? h('span', { class: 'tu-groupe-compte' }, String(entrees.length)) : null),
    ...(!app.journal.actif ? proposer(app, actions) : [entrees.length ? h('ul', { class: 'tu-journal' }, entrees.slice(0, MONTRES).map(entree)) : h('p', { class: 'tu-vide' }, t('journal.vide')),
      entrees.length > MONTRES ? h('p', { class: 'tu-vide' }, t('journal.plusAnciennes', { n: entrees.length - MONTRES })) : null]));
}
