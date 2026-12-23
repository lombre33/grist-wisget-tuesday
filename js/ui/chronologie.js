// Vue Chronologie : une barre par tâche sur une échelle de jours, jalons en losange, ligne du jour, sous-tâches sous leur tâche, glisser pour déplacer et poignées pour redimensionner.
// Les tâches sans date sont listées dessous, jamais perdues et jamais rangées sur une date fictive.
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { icone } from './icones.js';
import { videTaches } from './vide.js';
import { repereType } from './pastille.js';
import { couleurTache } from './couleurs.js';
import { echelle, barre, entetes, deplacer, redimensionner, xDe, ZOOMS } from '../core/chronologie.js';
import { lignesTableau } from '../core/vue.js';
import { aretes, enConflit } from '../core/dependances.js';
import { creerCalque, tracer } from './fleches.js';
import { ouvrirMenu } from './menu.js';

const t = (cle, vars) => I18n.t(cle, vars);

function barreTache(app, ech, ligne, actions) {
  const { tache } = ligne;
  const b = barre(tache, ech);
  const c = couleurTache(app, tache);
  const peutEcrire = !app.lectureSeule && (app.mapping.debut || app.mapping.echeance);
  const el = h('div', {
    class: `tu-barre-tache${b.jalon ? ' est-jalon' : ''}${ech.conflits?.has(tache.id) ? ' est-conflit' : ''}${tache.termine ? ' est-terminee' : ''}${tache.enRetard ? ' est-retard' : ''}${tache.incoherente ? ' est-incoherente' : ''}`, role: 'button', tabindex: '0', dataset: { id: tache.id },
    vars: { '--x': `${b.x}px`, '--l': `${b.largeur}px`, ...(c?.fond ? { '--c-fond': c.fond } : {}) }, title: tache.titre,
    on: { keydown: e => { if (e.key === 'Enter') actions.ouvrirFiche(tache.id); } },
  }, b.jalon ? null : h('span', { class: 'tu-barre-texte' }, b.largeur > 70 ? tache.titre : ''),
  tache.avancement !== null && !b.jalon ? h('span', { class: 'tu-barre-avance', vars: { '--p': `${Math.round(tache.avancement * 100)}%` } }) : null,
  peutEcrire && !b.jalon ? [h('span', { class: 'tu-poignee est-debut', dataset: { bord: 'debut' } }), h('span', { class: 'tu-poignee est-fin', dataset: { bord: 'fin' } })] : null);
  brancherGlisser(app, el, tache, ech, actions, Boolean(peutEcrire));
  return el;
}

function brancherGlisser(app, el, tache, ech, actions, ecriture) {
  el.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const bord = e.target.dataset?.bord ?? null;
    const x0 = e.clientX;
    let delta = 0;
    let bouge = false;
    const base = Number.parseFloat(el.style.getPropertyValue('--x'));
    const largeur = Number.parseFloat(el.style.getPropertyValue('--l'));
    el.setPointerCapture?.(e.pointerId);
    if (ecriture) app.enSaisie = () => true;
    const move = ev => {
      delta = Math.round((ev.clientX - x0) / ech.px);
      if (Math.abs(ev.clientX - x0) > 3) bouge = true;
      if (!ecriture || !bouge) return;
      if (!bord) el.style.setProperty('--x', `${base + delta * ech.px}px`);
      else if (bord === 'fin') el.style.setProperty('--l', `${Math.max(ech.px, largeur + delta * ech.px)}px`);
      else { el.style.setProperty('--x', `${base + delta * ech.px}px`); el.style.setProperty('--l', `${Math.max(ech.px, largeur - delta * ech.px)}px`); }
    };
    const fin = async () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', fin);
      el.removeEventListener('pointercancel', fin);
      app.enSaisie = null;
      if (!bouge) { actions.ouvrirFiche(tache.id); return; }
      if (!ecriture || delta === 0) { app.rafraichir(); return; }
      const parRole = bord ? redimensionner(tache, bord, delta) : deplacer(tache, delta);
      const ok = await app.modifier(tache.id, parRole, bord ? t('msg.redimensionnee') : t('msg.deplacee'));
      if (!ok) app.rafraichir();
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', fin);
    el.addEventListener('pointercancel', fin);
  });
}

function etiquetteLigne(app, ligne, actions) {
  const { tache } = ligne;
  return h('div', { class: `tu-ch-label${ligne.contexte ? ' est-contexte' : ''}`, vars: { '--niveau': ligne.profondeur }, on: { click: () => actions.ouvrirFiche(tache.id) } },
    repereType(tache), h('span', { class: `tu-titre${tache.termine ? ' est-termine' : ''}` }, tache.titre || t('champ.sansTitre')),
    tache.bloqueePar.length ? h('span', { class: 'tu-bloquee', title: t('champ.bloquee') }, icone('cadenas', 12)) : null);
}

function ligneChrono(app, ech, ligne, actions) {
  const b = ligne.tache.debutEff ? barreTache(app, ech, ligne, actions) : null;
  return h('div', { class: `tu-ch-ligne${app.selection === ligne.tache.id ? ' est-selectionnee' : ''}`, dataset: { id: ligne.tache.id } }, etiquetteLigne(app, ligne, actions), h('div', { class: 'tu-ch-piste' }, b));
}

// Le coin de l'en-tête (au-dessus des titres) porte l'échelle et « Aujourd'hui » : la vue n'a plus de rangée à elle au-dessus des dates.
function coin(app, actions) {
  const zoom = h('button', { type: 'button', class: 'gf-btn gf-btn-sm tu-btn tu-ch-zoom', 'aria-haspopup': 'menu', title: t('chrono.zoom'), dataset: { geste: 'zoom' },
    on: { click: e => ouvrirMenu(e.currentTarget, ZOOMS.map(z => ({ label: t(`zoom.${z}`), valeur: z, actif: app.reglages.zoom === z })), item => app.regler({ zoom: item.valeur }), { etiquette: t('chrono.zoom') }) } },
  t(`zoom.${app.reglages.zoom}`), icone('bas', 12));
  return h('div', { class: 'tu-ch-label tu-ch-coin' }, zoom, h('button', { type: 'button', class: 'gf-btn gf-btn-sm tu-btn', dataset: { geste: 'aujourdhui' }, on: { click: () => actions.versAujourdhui() } }, t('chrono.aujourdhui')));
}

function enteteEchelle(ech, langue, app, actions) {
  const e = entetes(ech, langue);
  const cellule = (c, classe) => h('div', { class: `tu-ch-cel ${classe}${c.weekend ? ' est-weekend' : ''}`, vars: { '--x': `${c.x}px`, '--l': `${c.largeur}px` } }, c.label);
  return h('div', { class: 'tu-ch-entete' },
    coin(app, actions),
    h('div', { class: 'tu-ch-piste' }, h('div', { class: 'tu-ch-niveau' }, e.haut.map(c => cellule(c, 'est-haut'))), h('div', { class: 'tu-ch-niveau' }, e.bas.map(c => cellule(c, 'est-bas')))));
}

export function vueChronologie(app, actions) {
  const ech = { ...echelle(app.taches, app.reglages.zoom, app.aujourdhui), conflits: app.mapping.predecesseurs ? enConflit(app.taches) : null };
  const groupes = lignesTableau({ taches: app.taches, arbre: app.arbre, reglages: app.reglagesVue, choix: { statut: app.choix('statut'), priorite: app.choix('priorite'), groupe: app.choix('groupe') }, sans: { statut: t('statut.sans'), priorite: t('priorite.sans'), responsable: t('responsable.sans'), groupe: t('groupe.sans') } });
  const corps = [];
  const sansDate = [];
  for (const g of groupes) {
    const avecDate = g.lignes.filter(l => l.tache.debutEff);
    sansDate.push(...g.lignes.filter(l => !l.tache.debutEff));
    if (app.reglages.regroupement !== 'aucun' && avecDate.length) corps.push(h('div', { class: 'tu-ch-groupe' }, g.label || t('groupe.toutes')));
    corps.push(...avecDate.map(l => ligneChrono(app, ech, l, actions)));
  }
  if (sansDate.length) corps.push(h('div', { class: 'tu-ch-groupe' }, t('chrono.sansDate'), h('span', { class: 'tu-groupe-compte' }, String(sansDate.length))), ...sansDate.map(l => ligneChrono(app, ech, l, actions)));
  if (!corps.length) return h('div', { class: 'tu-chrono' }, videTaches(app, actions, 'chronologie')); // rien à placer : l'écran vide plutôt qu'une échelle blanche
  const dessus = h('div', { class: 'tu-ch-auj', vars: { '--x': `${xDe(app.aujourdhui, ech)}px` }, 'aria-hidden': 'true' });
  const fleches = app.mapping.predecesseurs ? aretes(app.taches) : [];
  const calque = fleches.length ? creerCalque() : null;
  const corpsEl = h('div', { class: 'tu-ch-corps' }, corps, dessus, calque);
  if (calque) requestAnimationFrame(() => { if (corpsEl.isConnected) tracer(calque, corpsEl, fleches); }); // les barres ont leur place une fois la page posée
  const grille = h('div', { class: 'tu-ch-grille', vars: { '--px': ech.px, '--total': `${ech.jours * ech.px}px` }, dataset: { auj: xDe(app.aujourdhui, ech) } }, enteteEchelle(ech, I18n.language, app, actions), corpsEl);
  return h('div', { class: 'tu-chrono' }, h('div', { class: 'tu-ch-defile', dataset: { defile: 'chrono' } }, grille));
}
