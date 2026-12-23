// Les bandeaux fins sous la barre : « Terminer la mise en place » tant que l'outil n'est pas relié, puis « Garder pour l'équipe ». Jamais bloquants, jamais masqués par un minuteur.
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { icone } from './icones.js';
import { gardeRemise, remettreGarde } from './accord.js';

const t = (cle, vars) => I18n.t(cle, vars);

// Après avoir fermé le pop-up sans le faire : un rappel discret, et le seul chemin pour le rouvrir sans écrire.
export function bandeauMiseEnPlace(app) {
  if (app.pret || app.lectureSeule || !app.initTermine || app.miseEnPlace.ouverte) return null;
  return h('div', { class: 'tu-bandeau', role: 'status', dataset: { bandeau: 'mise-en-place' } }, icone('info', 14), h('span', { class: 'tu-bandeau-texte' }, app.port.mode === 'demo' ? `${t('demo.titre')} · ${t('demo.explique')}` : t('mep.bandeau')),
    h('button', { type: 'button', class: 'gf-btn tu-btn', dataset: { geste: 'mise-en-place' }, on: { click: () => app.demanderMiseEnPlace() } }, t('mep.bandeau.bouton')));
}

export function bandeauGarder(app, actions) {
  if (!app.pret || app.projet || app.lectureSeule || gardeRemise(app)) return null;
  return h('div', { class: 'tu-bandeau', role: 'status' }, icone('info', 14), h('span', { class: 'tu-bandeau-texte' }, app.port.mode === 'demo' ? `${t('demo.titre')} · ${t('demo.explique')}` : t('garder.texte')),
    h('button', { type: 'button', class: 'gf-btn tu-btn', dataset: { geste: 'garder' }, on: { click: () => actions.garder() } }, t('garder.bouton')),
    h('button', { type: 'button', class: 'gf-btn gf-btn-quiet tu-btn', on: { click: () => remettreGarde(app) } }, t('garder.plusTard')));
}

// Une colonne ou la table renommée ou supprimée dans Grist : on le dit, avec le geste qui répare.
export function bandeauStructure(app) {
  const s = app.structure;
  const bande = (texte, geste, libelle, clic) => h('div', { class: 'tu-bandeau', role: 'status', dataset: { bandeau: geste } }, icone('info', 14), h('span', { class: 'tu-bandeau-texte' }, texte),
    h('button', { type: 'button', class: 'gf-btn tu-btn', 'aria-disabled': app.lectureSeule ? 'true' : null, title: app.lectureSeule ? t('refus.lectureSeule') : null, dataset: { geste }, on: { click: () => (app.lectureSeule ? app.notifier({ cle: 'refus.lectureSeule', type: 'info' }) : clic()) } }, libelle));
  const perdues = s.perdues.filter(role => !app.mapping[role]);
  if (perdues.length) return bande(t('structure.perdue', { roles: perdues.map(r => t(`role.${r}`)).join(', ') }), 'relier', t('structure.relier'), () => app.demanderMiseEnPlace({ etape: 'colonnes', choix: 'existante', table: app.source, mapping: { ...app.mapping } }));
  if (s.aEnregistrer.length) return bande(t('structure.renommee'), 'maj-projet', t('structure.majProjet'), () => s.enregistrer(t('msg.projetMaj')));
  return null;
}
