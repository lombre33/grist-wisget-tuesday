// La barre des actions groupées : elle apparaît dès qu'une tâche du tableau est cochée. Statut, priorité, échéance et responsable changent pour toutes d'un coup (un seul Annuler), « Supprimer » demande l'accord.
// Une action dont la colonne n'est pas reliée (ou qui est en lecture seule) reste là, grisée avec sa raison.
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { icone } from './icones.js';
import { ouvrirMenu } from './menu.js';
import { grise, personnesPossibles } from './champs.js';
import { lotChamp, lotResponsable, tousOntLaPersonne } from '../core/lot.js';

const t = (cle, vars) => I18n.t(cle, vars);

function bouton(libelle, raison, clic, geste, extra = {}) {
  return h('button', { type: 'button', class: `gf-btn gf-btn-sm tu-btn${extra.danger ? ' gf-btn-danger' : ''}`, 'aria-disabled': raison ? 'true' : null, title: raison ?? libelle, dataset: { geste }, 'aria-haspopup': extra.menu ? 'menu' : null,
    on: { click: e => (raison ? clic.refuser(raison) : clic.faire(e)) } }, libelle, extra.menu ? icone('bas', 12) : null);
}

export function barreLot(app, actions) {
  if (app.reglages.vue !== 'tableau' || !app.coches.size) return null;
  const ids = [...app.coches];
  const n = ids.length;
  const libelle = t('msg.lot', { n });
  const refuser = texte => app.notifier({ texte, type: 'info' });
  const choixDe = (role, items) => (e => ouvrirMenu(e.currentTarget, items, it => app.modifierLot(lotChamp(ids, role, it.valeur), libelle), { etiquette: t(`role.${role}`) }));
  const choisir = role => app.choix(role).map(c => ({ label: c.valeur, valeur: c.valeur, pastille: c.fond ? { '--st-fond': c.fond } : null }));
  const personnes = e => ouvrirMenu(e.currentTarget, () => personnesPossibles(app).map(p => ({ label: p.label, valeur: p.id, coche: tousOntLaPersonne(app.taches, ids, p.id) })), it => {
    const { lot } = lotResponsable(app.taches, ids, it.valeur, app.colonne('responsable').type);
    app.modifierLot(lot, libelle);
  }, { gardeOuvert: true, etiquette: t('role.responsable') });
  const raisonDate = grise(app, 'echeance');
  const date = h('input', { type: 'date', class: 'tu-saisie tu-lot-date', 'aria-label': t('role.echeance'), 'aria-disabled': raisonDate ? 'true' : null, title: raisonDate ?? t('role.echeance'), dataset: { geste: 'lot-echeance' }, on: {
    change: e => { if (raisonDate) { refuser(raisonDate); e.target.value = ''; } else if (e.target.value) app.modifierLot(lotChamp(ids, 'echeance', e.target.value), libelle); } } });
  return h('div', { class: 'tu-lot', role: 'toolbar', 'aria-label': t('lot.titre'), dataset: { lot: String(n) } },
    h('span', { class: 'tu-lot-compte' }, n === 1 ? t('lot.une') : t('lot.n', { n })),
    bouton(t('role.statut'), grise(app, 'statut'), { refuser, faire: choixDe('statut', () => choisir('statut')) }, 'lot-statut', { menu: true }),
    bouton(t('role.responsable'), grise(app, 'responsable'), { refuser, faire: personnes }, 'lot-responsable', { menu: true }),
    bouton(t('role.priorite'), grise(app, 'priorite'), { refuser, faire: choixDe('priorite', () => choisir('priorite')) }, 'lot-priorite', { menu: true }),
    date,
    bouton(t('lot.supprimer'), app.lectureSeule ? t('refus.lectureSeule') : null, { refuser, faire: () => actions.supprimerLot(ids) }, 'lot-supprimer', { danger: true }),
    h('button', { type: 'button', class: 'gf-btn gf-btn-sm gf-btn-quiet tu-btn tu-btn-icone', 'aria-label': t('lot.fermer'), title: t('lot.fermer'), dataset: { geste: 'lot-fermer' }, on: { click: () => app.decocher() } }, icone('croix', 14)));
}
