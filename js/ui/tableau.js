// Vue Tableau : des groupes repliables, des lignes (case, titre, statut, responsables, échéance, priorité), sous-tâches repliables, ajout rapide en bas de chaque groupe.
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { icone } from './icones.js';
import { pastille, barreAvancement, repereSuivi, repereType } from './pastille.js';
import { caseTermine, celluleStatut, celluleResponsables, celluleDate, cellulePriorite } from './champs.js';
import { lignesTableau } from '../core/vue.js';
import { lierAjout } from './ajout.js';

const t = (cle, vars) => I18n.t(cle, vars);

function colonnesVisibles(app) {
  const m = app.mapping;
  return { statut: Boolean(m.statut), responsable: Boolean(m.responsable), echeance: Boolean(m.echeance || m.debut), priorite: Boolean(m.priorite), avancement: Boolean(m.avancement) };
}

// La case qui coche une tâche pour les actions groupées : discrète tant que rien n'est coché, toujours accessible au clavier. Maj + clic coche une plage.
function caseCoche(app, tache, ordre, actions) {
  const coche = app.coches.has(tache.id);
  return h('div', { class: 'tu-cell tu-col-sel', role: 'gridcell' }, h('input', { type: 'checkbox', class: 'tu-coche', checked: coche || null, 'aria-label': t('lot.cocher', { titre: tache.titre || t('champ.sansTitre') }), 'aria-disabled': app.lectureSeule ? 'true' : null, title: app.lectureSeule ? t('refus.lectureSeule') : null, dataset: { coche: String(tache.id) },
    on: { click: e => { e.stopPropagation(); if (app.lectureSeule) { e.preventDefault(); app.notifier({ cle: 'refus.lectureSeule', type: 'info' }); } else actions.cocher(tache.id, { plage: e.shiftKey, ordre }); } } }));
}

function enteteCoche(app, ordre, actions) {
  const toutes = ordre.length > 0 && ordre.every(id => app.coches.has(id));
  return h('div', { class: 'tu-th tu-col-sel', role: 'columnheader' }, h('input', { type: 'checkbox', class: 'tu-coche', checked: toutes || null, 'aria-label': t('lot.toutes'), 'aria-disabled': app.lectureSeule ? 'true' : null, title: app.lectureSeule ? t('refus.lectureSeule') : t('lot.toutes'), dataset: { geste: 'coche-toutes' },
    on: { click: e => { e.stopPropagation(); if (app.lectureSeule) { e.preventDefault(); app.notifier({ cle: 'refus.lectureSeule', type: 'info' }); } else if (toutes) app.decocher(); else app.cocherTout(ordre); } } }));
}

function entete(cols, app, ordre, actions) {
  const c = (cle, texte, classe = '', titre = null) => h('div', { class: `tu-th ${classe}`.trim(), role: 'columnheader', title: titre, 'aria-label': titre }, texte);
  return h('div', { class: 'tu-ligne tu-entete', role: 'row' },
    enteteCoche(app, ordre, actions), c('case', '', 'tu-col-case'), c('titre', t('role.titre'), 'tu-col-titre'),
    cols.statut ? c('statut', t('role.statut'), 'tu-col-statut') : null, cols.responsable ? c('responsable', t('role.responsableCourt'), 'tu-col-resp', t('role.responsable')) : null,
    cols.echeance ? c('echeance', t('role.echeance'), 'tu-col-date') : null, cols.priorite ? c('priorite', t('role.priorite'), 'tu-col-prio') : null, cols.avancement ? c('avancement', '', 'tu-col-avance') : null);
}

function titreCellule(app, ligne, actions) {
  const { tache } = ligne;
  const twist = ligne.total > 0
    ? h('button', { type: 'button', class: `tu-twist${ligne.replie ? '' : ' est-ouvert'}`, 'aria-expanded': String(!ligne.replie), 'aria-label': ligne.replie ? t('champ.deplier') : t('champ.replier'),
      on: { click: e => { e.stopPropagation(); actions.basculerRepli(tache.id); } } }, icone('droite', 12))
    : h('span', { class: 'tu-twist-vide' });
  const sous = ligne.total ? h('span', { class: 'tu-sous', title: t('champ.sousTaches', { n: ligne.total }) }, `${ligne.faites}/${ligne.total}`) : null;
  const bloquee = tache.bloqueePar.length ? h('span', { class: 'tu-bloquee', title: t('champ.bloqueePar', { noms: tache.bloqueePar.map(id => app.tache(id)?.titre ?? id).join(', ') }) }, icone('cadenas', 12), t('champ.bloquee')) : null;
  return h('div', { class: 'tu-cell tu-col-titre', role: 'gridcell', vars: { '--niveau': ligne.profondeur } },
    twist, repereType(tache), h('span', { class: `tu-titre${tache.termine ? ' est-termine' : ''}${tache.titre ? '' : ' est-vide'}` }, tache.titre || t('champ.sansTitre')), repereSuivi(app, tache.id), sous, bloquee);
}

function ligneTache(app, ligne, cols, actions, ordre) {
  const { tache } = ligne;
  return h('div', {
    class: `tu-ligne${app.selection === tache.id ? ' est-selectionnee' : ''}${ligne.contexte ? ' est-contexte' : ''}${ligne.profondeur ? ' est-sous' : ''}${app.coches.has(tache.id) ? ' est-cochee' : ''}`, role: 'row', tabindex: '0', dataset: { id: tache.id },
    on: { click: () => actions.ouvrirFiche(tache.id), keydown: e => { if (e.key === 'Enter' && e.target === e.currentTarget) actions.ouvrirFiche(tache.id); } },
  },
  caseCoche(app, tache, ordre, actions),
  h('div', { class: 'tu-cell tu-col-case', role: 'gridcell' }, caseTermine(app, tache)),
  titreCellule(app, ligne, actions),
  cols.statut ? h('div', { class: 'tu-cell tu-col-statut', role: 'gridcell' }, celluleStatut(app, tache)) : null,
  cols.responsable ? h('div', { class: 'tu-cell tu-col-resp', role: 'gridcell' }, celluleResponsables(app, tache)) : null,
  cols.echeance ? h('div', { class: 'tu-cell tu-col-date', role: 'gridcell' }, celluleDate(app, tache, app.mapping.echeance ? 'echeance' : 'debut')) : null,
  cols.priorite ? h('div', { class: 'tu-cell tu-col-prio', role: 'gridcell' }, cellulePriorite(app, tache)) : null,
  cols.avancement ? h('div', { class: 'tu-cell tu-col-avance', role: 'gridcell' }, barreAvancement(tache.avancement)) : null);
}

// Le contexte qu'une tâche ajoutée dans ce groupe reçoit : le statut, la priorité, le responsable ou le groupe de la section.
function contexteGroupe(app, groupe) {
  const par = app.reglages.regroupement;
  if (groupe.sans || par === 'aucun' || groupe.cle === undefined) return {};
  if (par === 'statut' || par === 'priorite' || (par === 'groupe' && app.colonne('groupe') && app.colonne('groupe').type === 'Choice')) return { [par]: groupe.cle };
  if (par === 'responsable') return { responsable: app.colonne('responsable')?.type.startsWith('RefList') ? [groupe.cle] : groupe.cle };
  return {};
}

function ajoutRapide(app, groupe, actions) {
  const cle = `ajout:${groupe.cle ?? ''}`;
  const champ = h('input', { class: 'tu-ajout-champ', type: 'text', placeholder: t('champ.ajouter'), 'aria-label': t('champ.ajouter'), autocomplete: 'off', dataset: { ajout: cle } });
  lierAjout(champ, { app, actions, cle, valeurs: () => contexteGroupe(app, groupe) });
  return h('div', { class: 'tu-ligne tu-ligne-ajout', role: 'row' }, h('div', { class: 'tu-cell tu-col-sel', role: 'gridcell' }), h('div', { class: 'tu-cell tu-col-case', role: 'gridcell' }, icone('plus', 14)), h('div', { class: 'tu-cell tu-col-titre', role: 'gridcell' }, champ));
}

function enteteGroupe(app, groupe, actions) {
  const ferme = app.reglages.replies.includes(`g:${groupe.cle}`);
  const neutre = groupe.sans || !groupe.label;
  return h('button', { type: 'button', class: 'tu-groupe-entete', 'aria-expanded': String(!ferme), on: { click: () => actions.basculerGroupe(groupe.cle) } },
    h('span', { class: `tu-twist${ferme ? '' : ' est-ouvert'}` }, icone('droite', 12)),
    neutre ? h('span', { class: 'tu-groupe-nom' }, groupe.label || t('groupe.toutes')) : pastille(groupe.label, { fond: groupe.fond, couleur: groupe.texte, inconnu: groupe.inconnu }),
    h('span', { class: 'tu-groupe-compte' }, String(groupe.nombre)));
}

function vide(app, actions) {
  const filtre = app.taches.length > 0;
  return h('div', { class: 'tu-vide-ecran' }, h('p', null, filtre ? t('vide.filtres') : t('vide.taches')),
    filtre ? h('button', { type: 'button', class: 'tu-btn', on: { click: () => actions.effacerFiltres() } }, t('filtre.effacer')) : h('button', { type: 'button', class: 'tu-btn tu-btn-principal', on: { click: () => actions.nouvelleTache() } }, icone('plus'), t('barre.nouvelle')));
}

export function vueTableau(app, actions) {
  const cols = colonnesVisibles(app);
  const groupes = lignesTableau({ taches: app.taches, arbre: app.arbre, reglages: app.reglagesVue, choix: { statut: app.choix('statut'), priorite: app.choix('priorite'), groupe: app.choix('groupe') }, sans: { statut: t('statut.sans'), priorite: t('priorite.sans'), responsable: t('responsable.sans'), groupe: t('groupe.sans') } });
  const total = groupes.reduce((n, g) => n + g.lignes.length, 0);
  const corps = [];
  const ordre = groupes.flatMap(g => (app.reglages.replies.includes(`g:${g.cle}`) ? [] : g.lignes.map(l => l.tache.id)));
  const entete1 = entete(cols, app, ordre, actions);
  for (const g of groupes) {
    const ferme = app.reglages.replies.includes(`g:${g.cle}`);
    if (app.reglages.regroupement !== 'aucun') corps.push(enteteGroupe(app, g, actions));
    if (!ferme) { corps.push(...g.lignes.map(l => ligneTache(app, l, cols, actions, ordre))); if (!app.lectureSeule) corps.push(ajoutRapide(app, g, actions)); }
  }
  if (!groupes.length && !app.lectureSeule) corps.push(ajoutRapide(app, { cle: '' }, actions));
  return h('div', { class: `tu-tableau${app.coches.size ? ' a-lot' : ''}`, dataset: { defile: 'tableau' }, role: 'grid', 'aria-label': t('vue.tableau'), 'aria-rowcount': String(total) }, entete1, total === 0 ? vide(app, actions) : null, corps);
}
