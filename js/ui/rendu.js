// L'écran : barre, vue active, fiche, messages (avec « Annuler »), raccourcis clavier. Chaque changement d'état redessine la vue en gardant le défilement et le champ actif ; un redessin demandé
// pendant un clic attend la fin du clic (sinon la cible disparaîtrait entre l'appui et le relâchement).
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { demanderColonnes } from './options.js';
import { listeProjets } from '../core/liste-projets.js';
import { Dialogs } from '../../kit/js/dialogs.js';
import { construireBarre, roueEtLogo } from './barre.js';
import { etiquettesFiltres } from './filtres.js';
import { vueTableau } from './tableau.js';
import { vueKanban } from './kanban.js';
import { vueChronologie } from './chronologie.js';
import { vueCalendrier } from './calendrier.js';
import { vueSynthese } from './synthese.js';
import { vueCharge } from './charge.js';
import { vueFiche } from './fiche.js';
import { barreLot } from './lot.js';
import { vueTravail, barreTravail } from './travail.js';
import { vuePortefeuille } from './portefeuille.js';
import { vueRoute } from './route.js';
import { vuePoint, texteDuPoint } from './point.js';
import { bandeauGarder, bandeauMiseEnPlace, bandeauStructure } from './bandeaux.js';
import { monterMiseEnPlace } from './miseenplace.js';
import { ouvrirMenu, fermerMenu } from './menu.js';
import { icone } from './icones.js';
import { TABLE_LIENS } from '../core/liens.js';
import { TABLE_COMMENTAIRES } from '../core/commentaires.js';
import { FILTRES_VIDES } from '../core/regroupement.js';
import { TABLE_PROJETS } from '../core/projet.js';
import { menuReglages } from './menu-reglages.js';
import { valeursParDefaut } from './ajout.js';
import { tableProposee, demanderGarde } from './accord.js';
import { GfsLink } from '../../kit/js/gfs-link.js';

export const VERSION = '0.1.32';
const t = (cle, vars) => I18n.t(cle, vars);
const VUES = { tableau: vueTableau, kanban: vueKanban, chronologie: vueChronologie, calendrier: vueCalendrier, synthese: vueSynthese, charge: vueCharge };

export function texteMessage(m) {
  const base = m.texte ?? t(m.cle, m.vars);
  return m.libelle ? t(m.cle, { libelle: m.libelle }) : base;
}

// Le grisé commun du kit (composants.css) sur tout contrôle indisponible. Les cellules d'une tâche restent des données lisibles : leur raison vient au survol et au clic.
function griser(racine) {
  racine.querySelectorAll('[aria-disabled="true"]:not(.tu-pastille):not(.tu-cellule-bouton)').forEach(el => el.classList.add('gf-greyed'));
}

// La barre dit ses mots tant qu'ils tiennent, ce qui dépend de la langue et du nom du projet : la largeur est donc mesurée. À l'étroit, les onglets se réduisent d'abord à leur icône (l'ouvert
// garde son nom), puis les boutons ; le nom de l'onglet ouvert cède en dernier (panneau de 700 px : « Tableau » oui, « Chronologie » non).
function ajusterBarre(racine) {
  const actif = racine.querySelector('.tu-onglet.est-actif');
  if (!actif) return;
  const barre = actif.closest('.tu-barre'), projet = barre.querySelector('.tu-projet-nom');
  const deborde = () => barre.scrollWidth > barre.clientWidth;
  barre.classList.remove('est-serree', 'est-compacte');
  actif.classList.add('est-nomme');
  if (deborde()) barre.classList.add('est-serree');
  if (deborde()) barre.classList.add('est-compacte');
  if (deborde() || (projet && projet.scrollWidth > projet.clientWidth)) actif.classList.remove('est-nomme');
}

// Ce qui arrive à l'écran (la fiche qu'on ouvre, un nouveau message) se signale une fois : un rendu suivant ne rejoue pas le mouvement.
function signalerArrivees(app, racine, montres) {
  if (app.selection !== null && montres.fiche === null) racine.querySelector('.tu-fiche')?.classList.add('est-nouvelle');
  if (app.message && app.message.id !== montres.message) racine.querySelector('.tu-etat')?.classList.add('est-nouvelle');
  montres.fiche = app.selection; montres.message = app.message?.id ?? null;
}

function toast(app) {
  const m = app.message;
  if (!m) return null;
  return h('div', { class: `tu-etat est-${m.type}`, role: m.type === 'erreur' ? 'alert' : 'status', dataset: { message: m.id } },
    h('span', { class: 'tu-etat-texte' }, texteMessage(m), m.detail && m.type === 'erreur' ? h('small', null, ` (${m.detail})`) : null),
    m.relier ? h('button', { type: 'button', class: 'gf-btn gf-btn-sm tu-btn tu-etat-annuler', dataset: { geste: 'relier' }, on: { click: () => { app.message = null; app.demanderMiseEnPlace({ etape: 'colonnes', choix: 'existante', table: app.source, mapping: app.mapping }); app.emettre(); } } }, t('raison.relierBouton')) : null,
    m.annulable && app.historique.peutAnnuler ? h('button', { type: 'button', class: 'gf-btn gf-btn-sm tu-btn tu-etat-annuler', dataset: { geste: 'annuler-toast' }, on: { click: () => app.annuler() } }, t('barre.annuler')) : null,
    h('button', { type: 'button', class: 'gf-btn gf-btn-sm gf-btn-quiet tu-btn tu-btn-icone', 'aria-label': t('fiche.fermer'), on: { click: () => { app.message = null; app.emettre('message'); } } }, icone('croix', 14)));
}

function corps(app, actions) {
  const vue = VUES[app.reglages.vue] ?? vueTableau;
  return h('main', { class: 'tu-vue', dataset: { vue: app.reglages.vue } }, vue(app, actions));
}

function sauverEtat(racine) {
  const defile = {};
  racine.querySelectorAll('[data-defile]').forEach(el => { defile[el.dataset.defile] = [el.scrollLeft, el.scrollTop]; });
  const a = document.activeElement;
  const focus = a && racine.contains(a) ? { cle: a.dataset?.ajout ?? a.dataset?.focus ?? null, debut: a.selectionStart ?? null, fin: a.selectionEnd ?? null, valeur: a.dataset?.ajout ? a.value : null } : null;
  return { defile, focus };
}

function rendreEtat(racine, { defile, focus: focusAvant }, pending) {
  let focus = focusAvant;
  racine.querySelectorAll('[data-defile]').forEach(el => { const v = defile[el.dataset.defile]; if (v) { el.scrollLeft = v[0]; el.scrollTop = v[1]; } });
  const cible = pending ?? focus?.cle;
  if (!cible) return;
  const el = [...racine.querySelectorAll('[data-ajout],[data-focus]')].find(x => (x.dataset.ajout ?? x.dataset.focus) === cible);
  if (!el) return;
  // Un rendu peut arriver entre deux frappes : le texte déjà tapé dans le champ d'ajout rapide passe au nouveau champ, il ne se perd pas.
  if (focus?.valeur && el.dataset.ajout === focus.cle && !el.value) { el.value = focus.valeur; focus = { ...focus, debut: focus.valeur.length, fin: focus.valeur.length }; }
  el.focus({ preventScroll: true });
  if (!pending && focus?.debut !== null && el.setSelectionRange) { try { el.setSelectionRange(focus.debut, focus.fin); } catch (e) { /* type de champ sans sélection */ } }
}

const RECHERCHE_DES = 8; // au-delà, la liste des projets a son champ de recherche

export function monter(racine, app) {
  let planifie = false;
  let appuye = false;
  let focusPending = null;
  const actions = {
    ouvrirFiche: id => { app.selection = id; app.emettre(); },
    fermerFiche: () => { app.selection = null; app.emettre(); },
    garderFocus: cle => { focusPending = cle; },
    basculerRepli: id => basculer(`${id}`),
    basculerGroupe: cle => basculer(`g:${cle}`),
    basculerReplie: cle => basculer(cle),
    effacerFiltres: () => app.regler({ filtres: { ...FILTRES_VIDES } }),
    versAujourdhui: () => { const g = racine.querySelector('.tu-ch-grille'); const d = racine.querySelector('.tu-ch-defile'); if (g && d) d.scrollLeft = Math.max(0, Number(g.dataset.auj) - 60); },
    nouvelleTache, supprimer, garder, menuProjet, ouvrirTacheDeTravail: (projet, id) => app.ouvrirTacheDeTravail(projet, id), ouvrirProjetDeTravail: projet => app.ouvrirProjetDeTravail(projet), fermerTravail: () => app.fermerTravail(), fermerEcran: () => app.fermerEcran(), collerTaches, activerJournal, enregistrerVue, ajouterColonnes, ajouterStatut, ouvrirTacheDuPoint: id => { app.ecran = 'projet'; app.selection = id; app.emettre(); }, copierPoint, imprimerPoint, menuReglages: ancre => menuReglagesVers(ancre), lierFichier, ouvrirLien, retirerLien, publierCommentaire, retirerCommentaire, supprimerLot, cocher: (id, o) => app.cocher(id, o),
  };
  function basculer(cle) { const r = app.reglages.replies; app.regler({ replies: r.includes(cle) ? r.filter(x => x !== cle) : [...r, cle] }); }
  async function nouvelleTache(contexte = {}, { fiche = true } = {}) {
    const valeurs = { titre: t('champ.nouvelle'), ...valeursParDefaut(app), ...contexte };
    const id = await app.ajouter(valeurs, t('msg.ajoutee'));
    if (id && fiche) { app.selection = id; focusPending = 'fiche:titre'; app.emettre(); }
  }
  async function lierFichier(tacheId) {
    const choix = await app.liens.choisir(t('liens.choisir'));
    if (!choix) return;
    if (!app.liens.tableExiste && !(await Dialogs.confirm({ title: t('liens.accordTitre'), message: t('liens.accordMessage'), tables: [tableProposee(TABLE_LIENS)], confirmLabel: t('liens.creer') }))) return;
    await app.liens.lier(tacheId, choix, t('msg.lie'));
  }
  // Publier un commentaire : la première fois, la table est créée après l'accord de la personne. Rend vrai si le commentaire est écrit.
  async function publierCommentaire(tacheId, corps) {
    if (!app.commentaires.tableExiste && !(await Dialogs.confirm({ title: t('commentaires.accordTitre'), message: t('commentaires.accordMessage'), tables: [tableProposee(TABLE_COMMENTAIRES)], confirmLabel: t('commentaires.creer') }))) return false;
    return app.commentaires.publier(tacheId, corps, t('msg.commentaire'));
  }
  function retirerCommentaire(id) { return app.commentaires.retirer(id, t('msg.commentaireRetire')); }
  async function copierPoint() {
    try { await navigator.clipboard.writeText(texteDuPoint(app)); app.notifier({ cle: 'point.copie', type: 'ok' }); } catch (e) { app.notifier({ cle: 'point.copieEchec', type: 'info' }); }
  }
  function imprimerPoint() {
    try { window.print(); } catch (e) { app.notifier({ cle: 'point.imprimerEchec', type: 'info' }); }
  }
  // Enregistrer l'affichage pour l'équipe : le projet doit d'abord être gardé, et la colonne des vues n'est créée qu'avec l'accord de la personne.
  async function enregistrerVue() {
    if (!app.projet?.id) { await garder(); if (!app.projet?.id) return; }
    const nom = await Dialogs.prompt({ title: t('vues.enregistrerTitre'), label: t('vues.nom'), value: app.vues.courante ?? '', confirmLabel: t('vues.garder') });
    if (!nom?.trim()) return;
    if (!app.vues.colonneExiste && !(await Dialogs.confirm({ title: t('vues.accordTitre'), message: t('vues.accordMessage', { table: TABLE_PROJETS }), confirmLabel: t('vues.creer') }))) return;
    await app.vues.enregistrer(nom.trim(), t('msg.vueEnregistree', { nom: nom.trim() }));
  }
  async function ajouterStatut() {
    const col = app.colonne('statut');
    const nom = await Dialogs.prompt({ title: t('statut.ajouterTitre'), label: t('statut.nom'), message: t('statut.ajouterMessage', { colonne: col.libelle, table: app.source }), confirmLabel: t('statut.ajouterBouton') });
    if (nom?.trim()) await app.ajouterStatut(nom, t('msg.statutAjoute', { nom: nom.trim() }));
  }
  async function ajouterColonnes(groupes) {
    const choix = await demanderColonnes(app, groupes);
    if (choix?.length) await app.options.ajouter(choix, I18n.language, t('msg.colonnesAjoutees'));
  }
  function boutonImprimer() { return h('button', { type: 'button', class: 'gf-btn tu-btn tu-point-actions', dataset: { geste: 'route-imprimer' }, on: { click: imprimerPoint } }, t('point.imprimer')); }
  function ouvrirLien(lien) { return app.liens.ouvrir(lien); }
  function retirerLien(id) { return app.liens.retirer(id, t('msg.delie')); }
  async function supprimer(id) {
    const tache = app.tache(id);
    const ok = await Dialogs.confirm({ title: t('fiche.supprimerTitre', { nom: tache?.titre || t('champ.sansTitre') }), message: t('fiche.supprimerMessage'), confirmLabel: t('fiche.supprimer'), danger: true });
    if (ok) await app.supprimer(id, t('msg.supprimee'));
  }
  async function supprimerLot(ids) {
    const ok = await Dialogs.confirm({ title: t('lot.supprimerTitre', { n: ids.length }), message: t('lot.supprimerMessage'), confirmLabel: t('fiche.supprimer'), danger: true });
    if (ok) await app.supprimerLot(ids, t('msg.lotSupprime', { n: ids.length }));
  }
  // Un tableur collé : l'aperçu dit combien de tâches naissent (et ce qui est laissé de côté), puis une seule demande.
  async function collerTaches(collage, contexte = {}) {
    const lignes = collage.lignes.map(l => ({ titre: l.titre, ...(l.statut && app.mapping.statut ? { statut: l.statut } : {}), ...(l.echeance && app.mapping.echeance ? { echeance: l.echeance } : {}) }));
    const ecartees = collage.ignorees + collage.lignes.filter(l => (l.statut && !app.mapping.statut) || (l.echeance && !app.mapping.echeance)).length;
    const apercu = lignes.slice(0, 5).map(l => `• ${l.titre}`).join('\n') + (lignes.length > 5 ? `\n${t('synth.etAutres', { n: lignes.length - 5 })}` : '');
    const message = [apercu, ecartees ? t('collage.ecarte', { n: ecartees }) : '', collage.tronque ? t('collage.tronque', { n: lignes.length }) : ''].filter(Boolean).join('\n\n');
    if (await Dialogs.confirm({ title: t('collage.titre', { n: lignes.length }), message, confirmLabel: t('collage.ajouter', { n: lignes.length }) })) await app.ajouterLot(lignes, t('msg.collees', { n: lignes.length }), contexte);
  }
  async function activerJournal() {
    const cree = !app.modele.tables[TABLE_COMMENTAIRES];
    const message = cree ? t('journal.accordCreation') : t('journal.accordColonne', { table: TABLE_COMMENTAIRES });
    if (await Dialogs.confirm({ title: t('journal.accordTitre'), message, tables: cree ? [tableProposee(TABLE_COMMENTAIRES)] : null, confirmLabel: t('journal.activer') })) await app.journal.activer();
  }
  async function garder() {
    const nom = await Dialogs.prompt({ title: t('garder.titre'), label: t('garder.nom'), value: app.nomProjet, confirmLabel: t('demarrage.suivant') });
    if (!nom?.trim()) return;
    if (await demanderGarde({ tableExiste: Boolean(app.modele.tables[TABLE_PROJETS]) })) await app.enregistrerProjet(nom.trim());
  }
  function menuProjet(ancre) {
    const raisonTravail = app.raisonTravail;
    const items = [
      { label: t('travail.menu'), valeur: ['travail'], grise: Boolean(raisonTravail), raison: raisonTravail ? t(raisonTravail) : null },
      { label: t('portefeuille.menu'), valeur: ['portefeuille'], grise: Boolean(raisonTravail), raison: raisonTravail ? t(raisonTravail) : null },
      { label: t('point.menu'), valeur: ['point'], grise: Boolean(app.raisonPoint), raison: app.raisonPoint ? t(app.raisonPoint) : null },
      { label: t('route.menu'), valeur: ['route'], grise: Boolean(app.raisonRoute), raison: app.raisonRoute ? t(app.raisonRoute) : null },
      { separateur: true },
      ...(app.projets.length ? [{ titre: t('projet.projets'), fixe: true }, ...listeProjets(app.projets).map(x => (x.projet ? { label: x.projet.nom || x.projet.source, valeur: ['projet', x.projet], actif: x.projet === app.projet || x.projet.id === app.projet?.id, cherche: x.cherche } : x))] : []),
      ...(app.projet ? [] : [{ label: t('garder.bouton'), valeur: ['garder'], grise: !app.pret || app.lectureSeule, raison: app.lectureSeule ? t('refus.lectureSeule') : app.pret ? null : t('mep.bandeau') }]),
      { label: t('page.fixer'), valeur: ['fixer'], coche: Boolean(app.projet?.id) && app.projetFixe === app.projet.id, grise: Boolean(app.raisonFixer), raison: app.raisonFixer ? t(app.raisonFixer) : null },
      { label: t('projet.autreTable'), valeur: ['tables'] },
      { label: t('projet.depuisModele'), valeur: ['modele'], grise: app.lectureSeule, raison: app.lectureSeule ? t('refus.lectureSeule') : null },
    ];
    ouvrirMenu(ancre, items, async it => {
      const [type, v] = it.valeur;
      if (type === 'projet') await app.ouvrirProjet(v);
      else if (type === 'garder') await garder();
      else if (type === 'fixer') await app.fixerProjetSurPage();
      else if (type === 'tables') app.demanderMiseEnPlace({ etape: 'table' });
      else if (type === 'modele') app.demanderMiseEnPlace({ etape: 'table', choix: 'creer', modele: 'comites', exemples: true });
      else if (type === 'travail') await app.ouvrirTravail();
      else if (type === 'portefeuille') await app.ouvrirPortefeuille();
      else if (type === 'point') app.ouvrirPoint();
      else if (type === 'route') app.ouvrirRoute();
    }, { large: true, etiquette: t('barre.projet'), chercher: app.projets.length > RECHERCHE_DES ? t('projet.chercher') : null });
  }
  const menuReglagesVers = ancre => menuReglages(ancre, app, VERSION);

  const montres = { fiche: null, message: null };
  function rendre() {
    planifie = false;
    const etat = sauverEtat(racine);
    const enfants = app.ecran === 'travail' ? [barreTravail(app, actions, roueEtLogo(actions)), h('main', { class: 'tu-vue', dataset: { vue: 'travail' } }, vueTravail(app, actions)), toast(app)]
      : app.ecran === 'portefeuille' ? [barreTravail(app, actions, roueEtLogo(actions), { titre: t('portefeuille.titre'), pictogramme: 'synthese' }), h('main', { class: 'tu-vue', dataset: { vue: 'portefeuille' } }, vuePortefeuille(app, actions)), toast(app)]
      : app.ecran === 'route' ? [barreTravail(app, actions, [boutonImprimer(), ...roueEtLogo(actions)], { titre: t('route.titre'), pictogramme: 'jalon' }), h('main', { class: 'tu-vue', dataset: { vue: 'route' } }, vueRoute(app)), toast(app)]
      : app.ecran === 'point' ? [barreTravail(app, actions, roueEtLogo(actions), { titre: t('point.titre'), pictogramme: 'synthese' }), h('main', { class: 'tu-vue', dataset: { vue: 'point' } }, vuePoint(app, actions)), toast(app)] : [construireBarre(app, actions), etiquettesFiltres(app), barreLot(app, actions), bandeauMiseEnPlace(app), bandeauStructure(app), bandeauGarder(app, actions), corps(app, actions), vueFiche(app, actions), toast(app)];
    app.nomDefaut = t('mep.nomDefaut'); // le nom proposé pour une table neuve, dans la langue du moment
    app.rendant = true; // les champs retirés d'ici n'ont pas été quittés par la personne (leur `blur` n'est pas une sortie : ui/ajout.js)
    racine.replaceChildren(...enfants.filter(Boolean));
    griser(racine);
    signalerArrivees(app, racine, montres);
    racine.dataset.vue = app.reglages.vue;
    racine.classList.toggle('a-fiche', app.selection !== null && Boolean(app.tache(app.selection)));
    const pending = focusPending; focusPending = null;
    poserBarre(racine, GfsLink.bar());
    ajusterBarre(racine);
    rendreEtat(racine, etat, pending);
    app.rendant = false;
    if (app.reglages.vue === 'chronologie' && app.chronoVu !== app.reglages.zoom) { app.chronoVu = app.reglages.zoom; actions.versAujourdhui(); }
    else if (app.reglages.vue !== 'chronologie') app.chronoVu = null;
    if (pending === 'fiche:titre' || pending?.startsWith('titre:')) racine.querySelector(`[data-focus="${pending}"]`)?.select?.();
  }
  window.addEventListener('resize', () => { poserBarre(racine, GfsLink.bar()); ajusterBarre(racine); });
  function planifier() {
    if (planifie) return;
    planifie = true;
    requestAnimationFrame(() => { if (appuye) { planifie = false; planifier.apres = true; return; } rendre(); });
  }
  racine.addEventListener('pointerdown', () => { appuye = true; });
  const relacher = () => { if (!appuye) return; appuye = false; setTimeout(() => { if (planifier.apres) { planifier.apres = false; planifier(); } }, 0); };
  document.addEventListener('pointerup', relacher);
  document.addEventListener('pointercancel', relacher);
  document.addEventListener('keydown', e => clavier(e, app, actions, racine));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') app.suivi.sauver(); });
  window.addEventListener('pagehide', () => app.suivi.sauver());
  app.abonner(quoi => { if (quoi === 'message') { planifier(); armerToast(app); } else planifier(); });
  I18n.onChange(() => planifier());
  monterMiseEnPlace(app, { texteMessage });
  GfsLink.onBar(() => planifier());
  rendre();
  return { rendre, actions };
}

// Ce que la barre de GFS recouvre : `zone`, en pixels de notre cadre (elle est centrée sur son bord, et ne le couvre pas en entier). En haut ou en bas, tout est poussé ; sur un côté, seuls les
// blocs que la zone recouvre en hauteur s'écartent, de ce qu'elle mord sur eux.
export function poserBarre(racine, bar) {
  const zone = bar?.zone;
  racine.style.setProperty('--bar-h', `${zone && bar.bord === 'haut' ? zone.y + zone.hauteur : 0}px`);
  racine.style.setProperty('--bar-b', `${zone && bar.bord === 'bas' ? Math.max(0, window.innerHeight - zone.y) : 0}px`);
  const blocs = [...racine.children];
  for (const el of blocs) el.style.marginLeft = el.style.marginRight = '';
  if (!zone || (bar.bord !== 'gauche' && bar.bord !== 'droite')) return;
  const cote = bar.bord === 'gauche' ? 'marginLeft' : 'marginRight';
  for (const el of blocs) {
    const r = el.getBoundingClientRect();
    if (!r.width || r.bottom <= zone.y || r.top >= zone.y + zone.hauteur) continue;
    const mord = bar.bord === 'gauche' ? zone.x + zone.largeur - r.left : r.right - zone.x;
    if (mord > 0) el.style[cote] = `${parseFloat(getComputedStyle(el)[cote]) + mord}px`;
  }
}

let minuteur = null;
function armerToast(app) {
  clearTimeout(minuteur);
  const m = app.message;
  if (!m) return;
  minuteur = setTimeout(() => { if (app.message?.id === m.id) { app.message = null; app.emettre('message'); } }, m.type === 'erreur' ? 12000 : 6000);
}

function clavier(e, app, actions, racine) {
  const actif = document.activeElement;
  const champ = (/^(INPUT|TEXTAREA|SELECT)$/.test(actif?.tagName ?? '') && !/^(checkbox|radio)$/.test(actif?.type ?? '')) || actif?.isContentEditable; // une case à cocher n'est pas un champ de saisie : les raccourcis (Échap, Ctrl + Z…) y marchent
  const mod = e.ctrlKey || e.metaKey;
  if (mod && !champ && (e.key === 'z' || e.key === 'Z') && !e.shiftKey) { e.preventDefault(); app.annuler(); }
  else if (mod && !champ && (e.key === 'y' || e.key === 'Y' || ((e.key === 'z' || e.key === 'Z') && e.shiftKey))) { e.preventDefault(); app.retablir(); }
  else if (!mod && !champ && e.key === 'n') { e.preventDefault(); actions.nouvelleTache(); }
  else if (!mod && !champ && e.key === '/') { e.preventDefault(); racine.querySelector('.tu-recherche-champ')?.focus(); }
  else if (e.key === 'Escape' && !champ && app.ecran !== 'projet') { fermerMenu(); app.fermerEcran(); }
  else if (e.key === 'Escape' && !champ && app.coches?.size && app.reglages.vue === 'tableau') { fermerMenu(); app.decocher(); }
  else if (e.key === 'Escape' && !champ && app.selection !== null) { fermerMenu(); actions.fermerFiche(); }
}
