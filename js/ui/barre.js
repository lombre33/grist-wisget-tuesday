// La barre du haut : projet, vues, recherche, filtres, affichage, annuler / rétablir, nouvelle tâche, puis la roue des Réglages et le logo. Au plus sept contrôles de travail visibles ; ce qui manque est grisé avec sa raison, jamais masqué.
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { icone } from './icones.js';
import { ouvrirMenu, fermerMenu } from './menu.js';
import { raisonGrise } from '../core/mapping.js';
import { filtresActifs } from '../core/regroupement.js';
import { VUES, REGROUPEMENTS, TRIS, COLORIER, CHAMPS } from '../core/reglages.js';
import { menuFiltres } from './filtres.js';

const t = (cle, vars) => I18n.t(cle, vars);

function onglets(app) {
  return h('div', { class: 'gf-tabs tu-vues', role: 'tablist', 'aria-label': t('barre.vues') }, VUES.map(vue => {
    const raison = raisonGrise(vue, app.mapping);
    const actif = app.reglages.vue === vue;
    return h('button', {
      type: 'button', role: 'tab', class: `gf-tab tu-onglet${actif ? ' est-actif' : ''}`, 'aria-selected': String(actif), 'aria-disabled': raison ? 'true' : null,
      title: raison ? t(raison) : t(`vue.${vue}`), dataset: { vue },
      on: { click: () => (raison ? app.notifier({ cle: raison, type: 'info', relier: !app.lectureSeule }) : app.regler({ vue })) },
    }, icone(vue), h('span', { class: 'tu-onglet-texte' }, t(`vue.${vue}`)));
  }));
}

function boutonProjet(app, actions) {
  const nom = app.estApercu ? t('mep.apercu') : app.projet?.nom || app.source;
  return h('button', { type: 'button', class: 'gf-btn gf-btn-quiet tu-btn tu-projet', 'aria-haspopup': 'menu', title: t('barre.projet'), on: { click: e => actions.menuProjet(e.currentTarget) } },
    h('span', { class: 'tu-projet-nom' }, nom), icone('bas', 14));
}

function boutonFiltres(app) {
  const n = ['statuts', 'responsables', 'priorites', 'types'].reduce((s, k) => s + app.reglages.filtres[k].length, 0) + (app.reglages.filtres.retard ? 1 : 0) + (app.reglages.filtres.mesTaches ? 1 : 0);
  return h('button', { type: 'button', class: `gf-btn gf-btn-quiet tu-btn${n ? ' est-actif' : ''}`, 'aria-haspopup': 'menu', title: t('barre.filtres'), on: { click: e => menuFiltres(e.currentTarget, app) } },
    icone('filtre'), h('span', { class: 'tu-btn-texte' }, t('barre.filtres')), n ? h('span', { class: 'tu-compte' }, String(n)) : null);
}

// Un choix dont le rôle n'est pas relié reste dans le menu, grisé avec sa raison (charte : grisé, jamais masqué).
function itemsAffichage(app) {
  const r = app.reglages;
  const role = (cle, v) => (v === 'aucun' || v === 'manuel' ? true : cle === 'tri' && v === 'echeance' ? Boolean(app.mapping.echeance || app.mapping.debut) : Boolean(app.mapping[v]));
  // Trois réglages repliés, chacun avec sa valeur du moment : le menu tient dans le panneau.
  const groupe = (titre, liste, cle) => ({ cle, label: titre, aide: t(`${cle}.${r[cle]}`), enfants: liste.map(v => {
    const ok = role(cle, v);
    return { label: t(`${cle}.${v}`), valeur: [cle, v], actif: r[cle] === v, coche: r[cle] === v, grise: !ok, raison: ok ? null : t('raison.relier', { role: t(`role.${v === 'echeance' ? 'echeance' : v}`) }) };
  }) });
  return [...itemsVues(app), groupe(t('affichage.regrouper'), REGROUPEMENTS, 'regroupement'), groupe(t('affichage.trier'), TRIS, 'tri'), groupe(t('affichage.colorier'), COLORIER, 'colorier'), champsAffiches(app)];
}

// Les champs montrés dans le tableau et sur les cartes ; un champ non relié reste là, grisé avec sa raison.
function champsAffiches(app) {
  const vus = CHAMPS.filter(c => !app.reglages.masques.includes(c)).length;
  return { cle: 'champs', label: t('affichage.champs'), aide: `${vus}/${CHAMPS.length}`, enfants: CHAMPS.map(c => {
    const role = c === 'echeance' && !app.mapping.echeance ? 'debut' : c;
    const relie = Boolean(app.mapping[role]);
    return { label: t(`role.${c}`), valeur: ['champ', c], coche: relie && !app.reglages.masques.includes(c), grise: !relie, raison: relie ? null : t('raison.relier', { role: t(`role.${c}`) }) };
  }) };
}

// Les vues enregistrées par l'équipe, en tête du menu : un clic applique ses réglages ; on enregistre l'affichage en cours, ou on retire la vue qu'il montre.
function itemsVues(app) {
  const raison = app.lectureSeule ? t('refus.lectureSeule') : null;
  const courante = app.vues.courante;
  return [{ titre: t('vues.titre') }, ...app.vues.liste.map(v => ({ label: v.nom, valeur: ['partagee', v.nom], coche: v.nom === courante })),
    { label: t('vues.enregistrer'), valeur: ['enregistrer'], grise: Boolean(raison), raison },
    ...(courante ? [{ label: t('vues.retirer', { nom: courante }), valeur: ['retirer', courante], grise: Boolean(raison), raison, danger: true }] : []),
    { separateur: true }];
}

function choisirAffichage(app, actions, [type, valeur]) {
  if (type === 'champ') app.regler({ masques: app.reglages.masques.includes(valeur) ? app.reglages.masques.filter(c => c !== valeur) : [...app.reglages.masques, valeur] });
  else if (type === 'partagee') app.vues.appliquer(valeur);
  else if (type === 'enregistrer') { fermerMenu(); actions.enregistrerVue(); } else if (type === 'retirer') { fermerMenu(); app.vues.retirer(valeur, t('msg.vueRetiree', { nom: valeur })); } else app.regler({ [type]: valeur });
}

function boutonAffichage(app, actions) {
  return h('button', { type: 'button', class: 'gf-btn gf-btn-quiet tu-btn', 'aria-haspopup': 'menu', title: t('barre.affichage'), on: { click: e => ouvrirMenu(e.currentTarget, () => itemsAffichage(app), it => it.valeur && choisirAffichage(app, actions, it.valeur), { gardeOuvert: true, etiquette: t('barre.affichage') }) } },
    icone('reglages'), h('span', { class: 'tu-btn-texte' }, t('barre.affichage')));
}

function annulerRetablir(app) {
  const bouton = (nom, ok, titre, fn) => h('button', { type: 'button', class: 'gf-btn gf-btn-quiet tu-btn tu-btn-icone', 'aria-disabled': ok ? null : 'true', title: titre, 'aria-label': titre, dataset: { geste: nom }, on: { click: () => (ok ? fn() : null) } }, icone(nom));
  return h('div', { class: 'tu-annuler' },
    bouton('annuler', app.historique.peutAnnuler, `${t('barre.annuler')} (Ctrl+Z)${app.historique.libelleAnnuler ? ` : ${app.historique.libelleAnnuler}` : ''}`, () => app.annuler()),
    bouton('retablir', app.historique.peutRetablir, `${t('barre.retablir')} (Ctrl+Y)`, () => app.retablir()));
}

function recherche(app) {
  const champ = h('input', { class: 'tu-recherche-champ', type: 'search', value: app.reglages.filtres.recherche, placeholder: t('barre.rechercher'), 'aria-label': t('barre.rechercher'), autocomplete: 'off', spellcheck: 'false',
    on: { input: e => app.regler({ filtres: { ...app.reglages.filtres, recherche: e.target.value } }) } });
  champ.value = app.reglages.filtres.recherche;
  return h('label', { class: `tu-recherche${app.reglages.filtres.recherche ? ' est-remplie' : ''}` }, icone('recherche'), champ);
}

const LOGO = new URL('../../img/grist-factory-logo.jpg?v=1', import.meta.url).href;

// En haut à droite, la roue des Réglages puis le logo de Grist Factory, discret (charte : rond de 20 px, opacité .85) ; le logo n'est pas un bouton.
export function roueEtLogo(actions) {
  return [
    h('button', { type: 'button', class: 'gf-btn gf-btn-quiet tu-btn tu-btn-icone tu-roue', 'aria-haspopup': 'menu', 'aria-label': t('reglages.titre'), title: t('reglages.titre'), dataset: { geste: 'reglages' }, on: { click: e => actions.menuReglages(e.currentTarget) } }, icone('roue')),
    h('img', { class: 'tu-logo', src: LOGO, alt: t('reglages.logo'), width: 20, height: 20 }),
  ];
}

export function construireBarre(app, actions) {
  const ecriture = app.lectureSeule;
  return h('header', { class: 'tu-barre' },
    boutonProjet(app, actions), onglets(app), h('span', { class: 'tu-espace' }),
    recherche(app), boutonFiltres(app), boutonAffichage(app, actions), annulerRetablir(app),
    h('button', { type: 'button', class: 'gf-btn gf-btn-primary tu-btn tu-btn-principal', 'aria-disabled': ecriture ? 'true' : null, title: ecriture ? t('refus.lectureSeule') : t('barre.nouvelle'), dataset: { geste: 'nouvelle' }, on: { click: () => actions.nouvelleTache() } },
      icone('plus'), h('span', { class: 'tu-btn-texte' }, t('barre.nouvelle'))),
    ...roueEtLogo(actions));
}

export const barreFiltresActifs = app => filtresActifs(app.reglages.filtres);
