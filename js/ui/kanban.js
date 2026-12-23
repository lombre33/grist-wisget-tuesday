// Vue Kanban : une colonne par statut (ordre et couleurs de Grist), cartes pauvres, glisser-déposer (changer de statut, réordonner si une colonne Ordre est reliée), ajout rapide par colonne.
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { icone } from './icones.js';
import { pastille, avatars, puce, repereSuivi, repereType } from './pastille.js';
import { couleurTache } from './couleurs.js';
import { colonnesKanban, couloirsKanban } from '../core/vue.js';
import { changementCouloir } from '../core/couloirs.js';
import { planDeplacement } from '../core/rang.js';
import { etiquette } from '../core/dates.js';
import { lierAjout } from './ajout.js';
import { menuStatut, grise } from './champs.js';

const t = (cle, vars) => I18n.t(cle, vars);
let enCours = null; // la carte glissée : { id, couloir }

function carte(app, tache, actions, couloir = null) {
  const c = couleurTache(app, tache);
  const parent = tache.parentId ? app.tache(tache.parentId) : null;
  const enfants = app.arbre.enfants.get(tache.id)?.length ?? 0;
  const prio = app.mapping.priorite && tache.priorite ? h('span', { class: `tu-prio est-rang-${Math.min(3, Math.max(0, app.choix('priorite').findIndex(x => x.valeur === tache.priorite)))}` }, h('span', { class: 'tu-prio-point', 'aria-hidden': 'true' }), tache.priorite) : null;
  const vu = cle => !app.reglages.masques.includes(cle);
  const meta = [
    tache.fin && vu('echeance') ? h('span', { class: `tu-carte-date${tache.enRetard ? ' est-retard' : ''}` }, etiquette(tache.fin, I18n.language), tache.enRetard ? ` · ${t('statut.retard')}` : '') : null,
    repereType(tache, { texte: true }), vu('priorite') ? prio : null, enfants ? h('span', { class: 'tu-sous' }, `${app.arbre.enfants.get(tache.id).filter(x => x.termine).length}/${enfants}`) : null,
    tache.bloqueePar.length ? h('span', { class: 'tu-bloquee', title: t('champ.bloquee') }, icone('cadenas', 12)) : null,
    ...(vu('etiquettes') ? tache.etiquettes.slice(0, 2).map(puce) : [])];
  return h('article', {
    class: `tu-carte${app.selection === tache.id ? ' est-selectionnee' : ''}${tache.termine ? ' est-terminee' : ''}`, draggable: app.lectureSeule ? null : 'true', tabindex: '0', dataset: { id: tache.id },
    vars: c?.fond ? { '--c-fond': c.fond } : {},
    on: {
      click: () => actions.ouvrirFiche(tache.id),
      keydown: e => { if (e.key === 'Enter') actions.ouvrirFiche(tache.id); },
      dragstart: e => { enCours = { id: tache.id, couloir }; e.dataTransfer?.setData('text/plain', String(tache.id)); if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'; e.currentTarget.classList.add('est-glissee'); },
      dragend: e => { enCours = null; e.currentTarget.classList.remove('est-glissee'); document.querySelectorAll('.est-cible').forEach(x => x.classList.remove('est-cible')); },
    },
  },
  parent ? h('div', { class: 'tu-carte-parent' }, icone('sous', 12), parent.titre || t('champ.sansTitre')) : null,
  h('div', { class: 'tu-carte-haut' }, h('div', { class: 'tu-carte-titre' }, tache.titre || t('champ.sansTitre'), repereSuivi(app, tache.id)), tache.responsables.length && vu('responsable') ? h('span', { class: 'tu-carte-resp' }, avatars(tache.responsables, 2)) : null),
  meta.some(Boolean) ? h('div', { class: 'tu-carte-meta' }, meta) : null,
  boutonDeplacer(app, tache));
}

// Changer de colonne sans glisser (WCAG 2.5.7) : le même menu que la pastille de statut, au clic et au clavier.
function boutonDeplacer(app, tache) {
  if (app.lectureSeule) return null;
  const nom = t('champ.deplacer', { titre: tache.titre || t('champ.sansTitre') });
  return h('button', { type: 'button', class: 'gf-btn gf-btn-sm tu-btn tu-btn-icone tu-carte-deplacer', 'aria-haspopup': 'menu', 'aria-label': nom, title: nom, dataset: { geste: 'deplacer' },
    on: { click: e => { e.stopPropagation(); menuStatut(app, app.tache(tache.id), e.currentTarget); }, keydown: e => e.stopPropagation() } }, icone('deplacer', 14));
}

function indiceDepose(corps, y) {
  const cartes = [...corps.querySelectorAll('.tu-carte:not(.est-glissee)')];
  const i = cartes.findIndex(c => y < c.getBoundingClientRect().top + c.offsetHeight / 2);
  return i < 0 ? cartes.length : i;
}

async function deposer(app, colonne, corps, e, couloir) {
  e.preventDefault();
  const id = enCours?.id ?? Number(e.dataTransfer?.getData('text/plain'));
  const depuis = enCours?.couloir;
  enCours = null;
  const tache = app.tache(id);
  if (!tache) return;
  const index = indiceDepose(corps, e.clientY);
  const autres = colonne.taches.filter(x => x.id !== id);
  const lot = [];
  const par = app.reglages.regroupement;
  const autreCouloir = couloir && depuis ? changementCouloir(tache, par, depuis, couloir, app.colonne(par), app.refs[app.mapping[par]]) : null;
  const memeColonne = (tache.statut || '') === (colonne.cle || '') && !autreCouloir;
  const reordonne = app.mapping.ordre && app.reglages.tri === 'manuel';
  const parRole = { ...((tache.statut || '') !== (colonne.cle || '') ? { statut: colonne.cle } : {}), ...autreCouloir };
  if (Object.keys(parRole).length) lot.push({ id, parRole });
  if (reordonne) for (const m of planDeplacement(autres, id, index)) { const ex = lot.find(l => l.id === m.id); if (ex) ex.parRole.ordre = m.ordre; else lot.push({ id: m.id, parRole: { ordre: m.ordre } }); }
  else if (memeColonne) return app.notifier({ cle: app.mapping.ordre ? 'raison.triManuel' : 'raison.ordre', type: 'info' });
  if (lot.length) await app.modifierLot(lot, memeColonne ? t('msg.reordonnee') : t('msg.deplacee'));
}

// Le champ d'un couloir qu'une tâche neuve y reçoit.
function contexteCouloir(app, couloir) {
  if (!couloir) return {};
  const par = app.reglages.regroupement;
  return changementCouloir({ responsables: [] }, par, { cle: null }, couloir, app.colonne(par), app.refs[app.mapping[par]]) ?? {};
}

function ajoutColonne(app, colonne, actions, couloir) {
  if (app.lectureSeule) return null;
  const cle = couloir ? `ajout:${couloir.cle}:${colonne.cle}` : `ajout:${colonne.cle}`;
  const champ = h('input', { class: 'tu-ajout-champ tu-ajout-colonne', type: 'text', placeholder: t('champ.ajouter'), 'aria-label': t('champ.ajouter'), autocomplete: 'off', dataset: { ajout: cle } });
  lierAjout(champ, { app, actions, cle, valeurs: () => ({ statut: colonne.sans ? '' : colonne.cle, ...contexteCouloir(app, couloir) }) });
  return champ;
}

function colonne(app, col, actions, couloir = null) {
  const ferme = app.reglages.replies.includes(`k:${col.cle}`);
  const corps = h('div', { class: 'tu-colonne-corps', dataset: { defile: couloir ? `col:${couloir.cle}:${col.cle}` : `col:${col.cle}` } }, col.taches.map(x => carte(app, x, actions, couloir)));
  const el = h('section', { class: `tu-colonne${ferme ? ' est-repliee' : ''}`, dataset: { statut: col.cle }, 'aria-label': col.label,
    on: {
      dragover: e => { if (!enCours) return; e.preventDefault(); el.classList.add('est-cible'); },
      dragleave: e => { if (!el.contains(e.relatedTarget)) el.classList.remove('est-cible'); },
      drop: e => { el.classList.remove('est-cible'); deposer(app, col, corps, e, couloir); },
    } },
  h('header', { class: 'tu-colonne-tete' },
    h('button', { type: 'button', class: 'tu-colonne-repli', 'aria-expanded': String(!ferme), title: ferme ? t('champ.deplier') : t('champ.replier'), on: { click: () => actions.basculerReplie(`k:${col.cle}`) } },
      col.sans ? h('span', { class: 'tu-groupe-nom' }, col.label) : pastille(col.label, { fond: col.fond, couleur: col.texte, inconnu: col.inconnu })),
    h('span', { class: 'tu-groupe-compte' }, String(col.taches.length))),
  ferme ? null : corps, ferme ? null : ajoutColonne(app, col, actions, couloir));
  return el;
}

function boutonStatut(app, actions) {
  const raison = grise(app, 'statut');
  return h('div', { class: 'tu-colonne tu-colonne-plus' },
    h('button', { type: 'button', class: 'gf-btn gf-btn-sm tu-btn', 'aria-disabled': raison ? 'true' : null, title: raison ?? t('statut.ajouterAide'), dataset: { geste: 'ajouter-statut' }, on: { click: () => (raison ? app.notifier({ texte: raison, type: 'info' }) : actions.ajouterStatut()) } }, icone('plus'), t('champ.statut')));
}

function couloir(app, c, actions) {
  const cle = `c:${app.reglages.regroupement}:${c.cle}`;
  const ferme = app.reglages.replies.includes(cle);
  return h('section', { class: 'tu-couloir', dataset: { couloir: String(c.cle) }, 'aria-label': c.label },
    h('button', { type: 'button', class: 'tu-groupe-entete', 'aria-expanded': String(!ferme), on: { click: () => actions.basculerReplie(cle) } },
      h('span', { class: `tu-twist${ferme ? '' : ' est-ouvert'}` }, icone('droite', 12)),
      c.sans || !c.fond ? h('span', { class: 'tu-groupe-nom' }, c.label) : pastille(c.label, { fond: c.fond, couleur: c.texte }),
      h('span', { class: 'tu-groupe-compte' }, String(c.nombre))),
    ferme ? null : h('div', { class: 'tu-couloir-colonnes', dataset: { defile: `couloir:${c.cle}` } }, c.colonnes.map(col => colonne(app, col, actions, c))));
}

export function vueKanban(app, actions) {
  const donnees = { taches: app.taches, reglages: app.reglagesVue, choix: { statut: app.choix('statut'), priorite: app.choix('priorite'), groupe: app.choix('groupe') } };
  const couloirs = app.mapping[app.reglages.regroupement] ? couloirsKanban({ ...donnees, sans: { statut: t('statut.sans'), priorite: t('priorite.sans'), responsable: t('responsable.sans'), groupe: t('groupe.sans') } }) : null;
  const enveloppe = { dataset: { defile: 'kanban' }, role: 'group', 'aria-label': t('vue.kanban') };
  if (couloirs) return h('div', { class: 'tu-kanban a-couloirs', ...enveloppe }, couloirs.map(c => couloir(app, c, actions)), boutonStatut(app, actions));
  const cols = colonnesKanban({ ...donnees, sans: t('statut.sans') });
  return h('div', { class: 'tu-kanban', ...enveloppe }, cols.map(c => colonne(app, c, actions)), boutonStatut(app, actions));
}
