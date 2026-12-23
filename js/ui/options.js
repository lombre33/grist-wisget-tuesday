// Les colonnes facultatives à l'écran : la section « Suivi » de la fiche (dates prévues, temps passé), la fenêtre d'accord qui dit ce qui sera ajouté à la table, et le repère de l'écart au prévu.
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { ModalBase } from '../../kit/js/modal-base.js';
import { GROUPES_OPTION, colonnesACreer } from '../core/options.js';
import { celluleDate, grise } from './champs.js';
import { saisie } from './saisie.js';

const t = (cle, vars) => I18n.t(cle, vars);

// « +5 j » : la tâche finit plus tard que prévu. Le signe et le mot portent le sens, jamais la seule couleur.
export function repereGlisse(tache) {
  if (!tache.glisse) return null;
  const texte = t(tache.glisse > 0 ? 'prevu.plus' : 'prevu.moins', { n: Math.abs(tache.glisse) });
  const aide = t(tache.glisse > 0 ? 'prevu.plusAide' : 'prevu.moinsAide', { n: Math.abs(tache.glisse) });
  return h('span', { class: `tu-glisse${tache.glisse > 0 ? ' est-plus' : ''}`, title: aide, 'aria-label': aide, dataset: { glisse: String(tache.glisse) } }, texte);
}

const champ = (libelle, contenu, cle) => h('div', { class: 'tu-champ', dataset: { role: cle } }, h('span', { class: 'tu-champ-libelle' }, libelle), h('div', { class: 'tu-champ-valeur' }, contenu));

function tempsPasse(app, tache) {
  const raison = grise(app, 'tempsPasse');
  if (raison) return h('span', { class: 'tu-lecture', title: raison }, tache.tempsPasse ?? '—');
  return saisie(app, tache.tempsPasse ?? '', v => app.modifier(tache.id, { tempsPasse: v === '' ? null : Number(String(v).replace(',', '.')) }, t('msg.temps')), { type: 'number', cle: 'fiche:temps', etiquetteAria: t('role.tempsPasse') });
}

function boutonAjouter(app, groupes, actions) {
  const raison = app.lectureSeule ? t('refus.lectureSeule') : null;
  return h('button', { type: 'button', class: 'gf-btn gf-btn-sm tu-btn', 'aria-disabled': raison ? 'true' : null, title: raison ?? t('options.aide'), dataset: { geste: 'colonnes-suivi' },
    on: { click: () => (raison ? app.notifier({ texte: raison, type: 'info' }) : actions.ajouterColonnes(groupes)) } }, t(groupes.length > 1 ? 'options.ajouter' : `options.ajouter.${groupes[0]}`));
}

export function sectionSuivi(app, tache, actions) {
  const m = app.mapping;
  const manquants = GROUPES_OPTION.filter(g => !app.options.complet(g));
  const reprendre = app.options.present('prevu') && !app.lectureSeule && app.options.aReprendre([tache.id]).length
    ? h('button', { type: 'button', class: 'gf-btn gf-btn-sm tu-btn', title: t('prevu.reprendreAide'), dataset: { geste: 'reprendre-prevu' }, on: { click: () => app.options.reprendre([tache.id], t('msg.prevuRepris')) } }, t('prevu.reprendre'))
    : null;
  return h('section', { class: 'tu-fiche-section tu-previsions' }, h('h3', { class: 'gf-section-title' }, t('suivi.titre')),
    m.debutPrevu ? champ(t('role.debutPrevu'), celluleDate(app, tache, 'debutPrevu'), 'debutPrevu') : null,
    m.echeancePrevue ? champ(t('role.echeancePrevue'), [celluleDate(app, tache, 'echeancePrevue'), repereGlisse(tache)], 'echeancePrevue') : null,
    m.tempsPasse ? champ(t('role.tempsPasse'), tempsPasse(app, tache), 'tempsPasse') : null,
    reprendre || manquants.length ? h('div', { class: 'tu-previsions-actions' }, reprendre, manquants.length ? boutonAjouter(app, manquants, actions) : null) : null);
}

let fenetre = null;
// L'accord avant d'ajouter des colonnes à la table de la personne : une case par groupe, la liste exacte de ce qui sera créé, et rien n'est écrit sans le bouton principal.
export function demanderColonnes(app, groupes) {
  if (!fenetre) fenetre = ModalBase.create({ id: 'tu-options', titleId: 'tu-options-titre', size: 'sm' });
  const win = fenetre;
  return new Promise(resolve => {
    const coches = new Set(groupes);
    const liste = h('p', { class: 'tu-options-liste', 'aria-live': 'polite' });
    const annuler = h('button', { type: 'button', class: 'gf-btn tu-btn', dataset: { geste: 'colonnes-annuler' } }, t('options.annuler'));
    const ok = h('button', { type: 'button', class: 'gf-btn gf-btn-primary tu-btn', dataset: { geste: 'colonnes-ok' } }, t('options.confirmer'));
    const maj = () => {
      const plan = colonnesACreer([...coches], app.colonnes, app.mapping, I18n.language);
      liste.textContent = plan.length ? t('options.liste', { table: app.source, colonnes: plan.map(p => p.info.label).join(', ') }) : t('options.rien');
      ok.setAttribute('aria-disabled', plan.length ? 'false' : 'true');
    };
    const cases = groupes.map(g => h('label', { class: 'tu-options-choix' },
      h('input', { type: 'checkbox', checked: true, dataset: { groupe: g }, on: { change: e => { if (e.target.checked) coches.add(g); else coches.delete(g); maj(); } } }),
      h('span', null, h('strong', null, t(`options.${g}`)), h('span', { class: 'tu-options-aide' }, t(`options.${g}Aide`)))));
    const finir = valeur => { win.onEscape = () => win.hide(); win.hide(); resolve(valeur); };
    win.title.textContent = t('options.titre');
    win.body.replaceChildren(...cases, liste);
    win.actions.replaceChildren(h('span', { class: 'pp-modal-spacer' }), annuler, ok);
    annuler.addEventListener('click', () => finir(null));
    ok.addEventListener('click', () => { if (ok.getAttribute('aria-disabled') !== 'true') finir([...coches]); });
    win.onEscape = () => finir(null);
    maj();
    win.show();
  });
}
