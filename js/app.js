// L'état de Tuesday et ses gestes : projet ouvert, tâches calculées, écritures optimistes avec retour arrière, historique. Aucun DOM ici : les vues écoutent `abonner` et appellent les méthodes.
import { GfsLink } from '../kit/js/gfs-link.js';
import { aujourdhui, ajouterJours, estValide } from './core/dates.js';
import { TABLE_LIENS } from './core/liens.js';
import { TABLE_COMMENTAIRES } from './core/commentaires.js';
import { Commentaires } from './commentaires.js';
import { Journal } from './journal.js';
import { Travail } from './travail.js';
import { portefeuille } from './core/portefeuille.js';
import { colonneType } from './core/type-ligne.js';
import { Suivi } from './suivi.js';
import { point } from './core/point.js';
import { decalerSuccesseurs, successeurs } from './core/dependances.js';
import { LiensFichiers } from './liens-fichiers.js';
import { construire, arbre as faireArbre } from './core/taches.js';
import { reconnaitre, verifier, capacites } from './core/mapping.js';
import { actionMiseAJour, actionAjout, actionSuppression, raisonRefus } from './core/ecritures.js';
import { Historique } from './core/historique.js';
import { lire as lireReglages, ecrire as ecrireReglages, cle as cleReglages } from './core/reglages.js';
import { rangFin } from './core/rang.js';
import { basculer as basculerCoche, plage as plageCoches, encore } from './core/lot.js';
import { depuisLigne, versLigne, idProjet, TABLE_PROJETS, COLONNES_PROJETS } from './core/projet.js';
import { etiquettesRefs, courrielsRefs } from './data/refs.js';
import { reconnaitre as reconnaitrePersonne, moiEffectif } from './core/identite.js';
import { baseType } from './core/colonnes.js';
import { modeleDepart } from './core/modele-depart.js';
import { apercu, recommandation, etapeDepart, adapterTache, nomTable, ID_APERCU } from './core/miseenplace.js';
import { lireChoix, ecrireChoix } from './data/stockage.js';

export class App {
  constructor(port, { document: doc = 'seul', maintenant = () => new Date(), lien = GfsLink } = {}) {
    this.lien = lien;
    this.liens = new LiensFichiers(this, lien);
    this.commentaires = new Commentaires(this);
    this.journal = new Journal(this);
    this.travail = new Travail(this);
    this.suivi = new Suivi(this);
    this.port = port; this.document = doc; this.maintenant = maintenant;
    this.abonnes = new Set(); this.historique = new Historique();
    this.modele = { tables: {} }; this.projets = []; this.projet = null; this.source = null; this.mapping = null;
    this.rows = []; this.rowsParId = new Map(); this.refs = {}; this.courriels = {}; this.identite = null; this.taches = []; this.arbre = faireArbre([]);
    this.reglages = lireReglages(''); this.selection = null; this.coches = new Set(); this.ancreCoche = null; this.ecran = 'projet'; this.pointDepuis = null; this.attenteAcces = false; this.sectionTable = null;
    this.message = null; this.occupe = 0;
    // L'outil est complet dès le premier affichage : vide, sur l'aperçu du modèle, tant que la mise en place n'est pas faite (cahier de l'onboarding, 3).
    this.confirme = false; this.initTermine = false; this.tacheEnAttente = null; this.miseEnPlace = { ouverte: false, etape: 'table' };
    this.poserApercu();
    port.abonner?.(() => this.surChangementExterieur());
  }

  abonner(fn) { this.abonnes.add(fn); return () => this.abonnes.delete(fn); }
  // `init` échoue quand Grist refuse la lecture (accès pas encore accordé) ou répond mal (mesuré dans un vrai Grist : « Access not granted ») : on le dit au lieu de rester muet.
  async demarrer() {
    try { await this.init(); } catch (e) {
      if (/access/i.test(String(e?.message))) { this.attenteAcces = true; this.demanderMiseEnPlace({ etape: 'acces' }); } else this.notifier({ texte: String(e?.message ?? e), type: 'erreur' });
      this.emettre();
    }
  }

  // Après quelques secondes sans réponse de Grist, la mise en place s'ouvre sur l'accès : il n'est peut-être pas encore accordé.
  attendreAcces(delai = 3000) {
    if (this.port.mode === 'demo') return null;
    return setTimeout(() => { if (!this.initTermine) { this.attenteAcces = true; this.demanderMiseEnPlace({ etape: 'acces' }); } }, delai);
  }

  // Rend vrai quand plus aucune écriture n'est en cours, faux si elles n'ont pas fini au bout de `delai` (la réponse à `fermer` de GFS ne dit jamais « oui » avant d'avoir fini d'écrire).
  async attendreEcritures(delai = 8000) {
    const fin = Date.now() + delai;
    while (this.occupe > 0 && Date.now() < fin) await new Promise(resolve => setTimeout(resolve, 20));
    return this.occupe === 0;
  }

  emettre(quoi = 'etat') { for (const fn of [...this.abonnes]) fn(quoi); }
  get lectureSeule() { return Boolean(this.port.lectureSeule); }
  get estApercu() { return this.source === ID_APERCU; }
  // Prêt à écrire : une table est reliée ET la personne l'a confirmée. Lire reste libre ; écrire demande la mise en place.
  get pret() { return !this.estApercu && this.confirme; }
  get colonnes() { return this.estApercu ? this.apercu.colonnes : (this.modele.tables[this.source]?.colonnes ?? []); }
  colonne(role) { return this.mapping?.[role] ? this.colonnes.find(c => c.id === this.mapping[role]) ?? null : null; }
  choix(role) { return this.colonne(role)?.choix ?? []; }
  get capacites() { return capacites(this.mapping); }
  get aujourdhui() { return aujourdhui(this.maintenant()); }

  // ---------- démarrage ----------
  // L'outil s'ouvre toujours. Projet enregistré ou déjà confirmé par cette personne : il s'ouvre dessus. Sinon, table reconnue : il l'ouvre en lecture (essai), les écritures demandent la mise en
  // place. Sinon : l'aperçu vide. Dans les deux derniers cas, la mise en place s'ouvre au lancement.
  async init() {
    this.modele = await this.port.modele();
    this.sectionTable = await this.port.tableSection();
    this.projets = await this.lireProjets();
    const memo = this.tableMemorisee();
    const enregistre = this.projets.find(p => p.source === this.sectionTable) ?? this.projets[0];
    if (enregistre && this.modele.tables[enregistre.source]) await this.ouvrirProjet(enregistre);
    else if (memo) await this.ouvrir(memo.table, memo.mapping, null);
    else await this.ouvrirEssai();
    this.initTermine = true; this.attenteAcces = false;
    if (!this.pret) this.demanderMiseEnPlace(this.miseEnPlace.ouverte && this.miseEnPlace.etape === 'acces' ? { etape: 'table' } : {});
    else if (this.miseEnPlace.ouverte && this.miseEnPlace.etape === 'acces') this.fermerMiseEnPlace();
    else this.emettre();
  }

  async ouvrirEssai() {
    const possibles = this.tablesPossibles();
    const cible = possibles.find(t => t.id === this.sectionTable && t.score > 0) ?? possibles.find(t => t.score > 0);
    if (!cible) return;
    const colonnes = this.modele.tables[cible.id].colonnes;
    const { mapping } = reconnaitre(colonnes, cible.id);
    if (verifier(mapping, colonnes, cible.id).ok) await this.ouvrir(cible.id, mapping, null, { confirme: false });
  }

  poserApercu() {
    this.apercu = apercu(this.aujourdhui);
    this.source = ID_APERCU; this.mapping = this.apercu.mapping; this.projet = null; this.confirme = false;
    this.rows = []; this.rowsParId = new Map(); this.refs = {}; this.recalculer();
  }

  tablesPossibles() {
    return Object.values(this.modele.tables).filter(t => !t.id.startsWith('Tuesday_') && t.colonnes.length)
      .map(t => ({ id: t.id, colonnes: t.colonnes.length, score: reconnaitre(t.colonnes, t.id).mapping.titre ? 1 + (reconnaitre(t.colonnes, t.id).mapping.statut ? 2 : 0) + (t.id === this.sectionTable ? 4 : 0) : 0 }))
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  }

  async lireProjets() {
    if (!this.modele.tables[TABLE_PROJETS]) return [];
    try { return (await this.port.lignes(TABLE_PROJETS)).map(depuisLigne).filter(Boolean); } catch (e) { return []; }
  }

  cleMemo(table) { return `tuesday.${this.document}.src.${table}`.slice(0, 64); }
  mappingMemorise(table) {
    try { const v = JSON.parse(lireChoix(this.cleMemo(table)) ?? 'null'); return v && v.titre ? v : null; } catch (e) { return null; }
  }

  // La table que la personne a déjà confirmée, pour que la mise en place ne revienne pas : celle de la vue si elle en a une, sinon la dernière confirmée pour ce document (la vue ne dit pas toujours
  // sa table : la mise en place revenait alors à chaque ouverture). Rien n'est rouvert si la table n'existe plus.
  tableMemorisee() {
    const dernier = (() => { try { const v = JSON.parse(lireChoix(this.cleDerniere()) ?? 'null'); return v && typeof v.table === 'string' ? v.table : null; } catch (e) { return null; } })();
    for (const table of [this.sectionTable, dernier]) {
      const mapping = table && this.modele.tables[table] ? this.mappingMemorise(table) : null;
      if (mapping) return { table, mapping };
    }
    return null;
  }

  cleDerniere() { return `tuesday.${this.document}.derniere`.slice(0, 64); }

  // Garde le choix confirmé ; si le navigateur ne le garde pas (stockage refusé dans le cadre), la personne le sait au lieu de revoir la fenêtre sans comprendre.
  memoriser(table, mapping, { avertir = true } = {}) {
    const json = JSON.stringify(mapping);
    const gardeTable = ecrireChoix(this.cleMemo(table), json) && lireChoix(this.cleMemo(table)) === json;
    const gardeDerniere = ecrireChoix(this.cleDerniere(), JSON.stringify({ table })) && lireChoix(this.cleDerniere()) !== null;
    this.stockageRefuse = avertir && !(gardeTable && gardeDerniere);
    if (this.stockageRefuse) this.notifier({ cle: 'msg.stockageRefuse', type: 'info' });
  }

  async ouvrirProjet(projet) { await this.ouvrir(projet.source, projet.mapping, projet); }

  // `confirme: false` : l'essai, en lecture seulement (rien n'est mémorisé, les écritures demandent la mise en place).
  async ouvrir(tableId, mapping, projet, { confirme = true } = {}) {
    const colonnes = this.modele.tables[tableId]?.colonnes ?? [];
    const v = verifier(mapping, colonnes, tableId);
    if (!v.ok) { this.demanderMiseEnPlace({ etape: 'colonnes', choix: 'existante', table: tableId, mapping: { ...reconnaitre(colonnes, tableId).mapping, ...mapping }, erreurs: v.erreurs }); return; }
    this.suivi.sauver();
    this.source = tableId; this.mapping = mapping; this.projet = projet; this.historique = new Historique(); this.selection = null; this.coches = new Set(); this.ancreCoche = null; this.confirme = confirme;
    if (confirme) this.memoriser(tableId, mapping, { avertir: !projet });
    this.reglages = lireReglages(lireChoix(this.cleReglages()) ?? projet?.reglages ?? '');
    await this.lire();
    this.suivi.charger();
    this.ecran = 'projet';
    this.emettre();
  }

  cleReglages() { return cleReglages(this.document, idProjet(this.projet, this.source)); }

  // ---------- lecture ----------
  async lire() {
    const rows = await this.port.lignes(this.source);
    const liees = {};
    for (const c of this.colonnes) if (c.table && c.table !== this.source && !liees[c.table]) liees[c.table] = await this.port.lignes(c.table);
    liees[this.source] = rows;
    this.rows = rows; this.rowsParId = new Map(rows.map(r => [r.id, r]));
    this.refs = etiquettesRefs(this.modele, this.source, liees);
    this.courriels = courrielsRefs(this.modele, this.source, liees);
    this.mapping = { ...this.mapping, type: colonneType(this.colonnes, { ...this.mapping, type: null }) }; // détecté à chaque lecture, jamais enregistré
    await this.liens.lire();
    await this.commentaires.lire();
    this.recalculer();
    this.suivi.calculer();
  }

  recalculer() {
    this.taches = construire(this.rows, { mapping: this.mapping, colonnes: this.colonnes, refs: this.refs, aujourdhui: this.aujourdhui });
    this.arbre = faireArbre(this.taches);
    if (this.coches?.size) this.coches = encore(this.coches, this.taches);
  }

  // ---------- tâches cochées (actions groupées du tableau) ; rien n'est écrit tant qu'aucune action n'est choisie ----------
  // `ordre` : les identifiants dans l'ordre montré (Maj + clic coche la plage depuis la dernière tâche cochée).
  cocher(id, { plage = false, ordre = [] } = {}) {
    this.coches = plage ? new Set([...this.coches, ...plageCoches(ordre, this.ancreCoche, id)]) : basculerCoche(this.coches, id);
    this.ancreCoche = id;
    this.emettre();
  }
  cocherTout(ids) { this.coches = new Set(ids); this.ancreCoche = null; this.emettre(); }
  decocher() { this.coches = new Set(); this.ancreCoche = null; this.emettre(); }

  // Supprime les tâches cochées d'un coup : une demande à Grist, un seul pas d'historique (Annuler les rend toutes).
  async supprimerLot(ids, libelle) {
    if (this.verrou()) return false;
    const lignes = ids.map(id => this.rowsParId.get(id)).filter(Boolean);
    if (!lignes.length) return false;
    const ops = lignes.map(ligne => ({ type: 'suppr', table: this.source, id: ligne.id, valeurs: Object.fromEntries(this.colonnes.filter(c => !c.formule && c.id in ligne).map(c => [c.id, ligne[c.id]])) }));
    this.occupe++;
    try {
      await this.port.appliquer(lignes.map(l => actionSuppression(this.source, l.id)));
      this.historique.pousser({ libelle, ops });
      if (lignes.some(l => l.id === this.selection)) this.selection = null;
      this.coches = new Set();
      await this.lire();
      this.notifier({ texte: libelle, type: 'ok', annulable: true });
      return true;
    } catch (e) {
      this.notifier({ cle: raisonRefus(e), type: 'erreur', detail: e.message });
      return false;
    } finally { this.occupe--; this.emettre(); }
  }

  // L'adresse que GFS donne (ou null) ; la changer refait les vues qui en dépendent (« Mes tâches »).
  poserIdentite(identite) {
    const email = identite?.email ?? null;
    if (email === (this.identite?.email ?? null)) return;
    this.identite = email ? { email } : null;
    this.emettre();
  }

  // Prend l'adresse que le lien de GFS donne maintenant, puis celle qui arrive plus tard ; rend de quoi s'arrêter. Seule, le lien rend toujours null.
  suivreIdentite() {
    this.poserIdentite(this.lien.identity());
    return this.lien.onIdentity(identite => this.poserIdentite(identite));
  }

  // Le responsable que l'adresse reconnaît, ou null.
  get moiReconnu() {
    const col = this.colonne('responsable');
    if (!col || !this.identite) return null;
    const libelles = baseType(col.type) === 'Text' ? this.taches.flatMap(x => x.responsables) : [];
    return reconnaitrePersonne({ email: this.identite.email, parId: this.courriels[col.id], libelles });
  }

  // La personne qui est là : l'adresse d'abord, « Je suis… » ensuite.
  get moi() { return moiEffectif({ reconnue: this.moiReconnu, choisie: this.reglages.moi }); }

  // Les réglages tels que les vues les lisent : `moi` est la personne qui est là.
  get reglagesVue() { return { ...this.reglages, moi: this.moi }; }

  tache(id) { return this.arbre.parId.get(id) ?? null; }
  lireLigne(table, id) { return table === this.source ? this.rowsParId.get(id) : table === TABLE_LIENS ? this.liens.ligne(id) : table === TABLE_COMMENTAIRES ? this.commentaires.ligne(id) : this.port.lire?.(table, id); }

  async surChangementExterieur() {
    if (this.occupe || this.estApercu) return;
    if (this.ecran === 'travail' || this.ecran === 'portefeuille') { await this.travail.lire(); this.emettre(); return; }
    if (this.ecran === 'point') { await this.lire(); this.emettre(); return; }
    if (this.ecran !== 'projet') return;
    if (this.enSaisie?.()) { this.enAttente = true; return; }
    await this.lire();
    this.emettre();
  }

  // ---------- « Mon travail » : mes tâches ouvertes dans tous les projets (lecture seule) ----------
  get raisonTravail() { return this.travail.disponible ? null : 'travail.aucunProjet'; }
  async ouvrirTravail() { return this.ouvrirLecture('travail'); }
  // Le portefeuille lit les mêmes projets que « Mon travail ».
  get portefeuille() { return portefeuille(this.travail.entrees, this.aujourdhui); }
  async ouvrirPortefeuille() { return this.ouvrirLecture('portefeuille'); }
  async ouvrirLecture(ecran) {
    const raison = this.raisonTravail;
    if (raison) { this.notifier({ cle: raison, type: 'info' }); return false; }
    this.selection = null; this.coches = new Set(); this.ancreCoche = null;
    this.ecran = ecran;
    await this.travail.lire();
    this.emettre();
    return true;
  }
  async ouvrirProjetDeTravail(projet) { await this.ouvrirProjet(projet.ref); }
  // ---------- le point d'équipe : une page en lecture, à montrer ou à imprimer ----------
  get raisonPoint() { return this.estApercu || !this.taches.length ? 'point.aucuneTache' : null; }
  get depuisPoint() { return this.pointDepuis ?? ajouterJours(this.aujourdhui, -7); }
  get lePoint() { return point(this.taches, this.aujourdhui, { depuis: this.depuisPoint }); }
  ouvrirPoint() {
    const raison = this.raisonPoint;
    if (raison) { this.notifier({ cle: raison, type: 'info' }); return false; }
    this.selection = null; this.coches = new Set(); this.ancreCoche = null; this.ecran = 'point';
    this.emettre();
    return true;
  }
  poserDepuisPoint(iso) { this.pointDepuis = estValide(iso) ? iso : null; this.emettre(); }
  fermerEcran() { if (this.ecran === 'projet') return; this.ecran = 'projet'; this.emettre(); }
  fermerTravail() { if (this.ecran !== 'travail') return; this.ecran = 'projet'; this.emettre(); }
  // Une tâche de « Mon travail » : le projet s'ouvre sur sa fiche.
  async ouvrirTacheDeTravail(projet, id) {
    if ((projet.ref.id ?? null) !== (this.projet?.id ?? null) || projet.ref.source !== this.source) await this.ouvrirProjet(projet.ref);
    this.ecran = 'projet'; this.selection = id;
    this.emettre();
  }

  // « Voir dans Grist » : le curseur de Grist va sur la ligne de la tâche. L'API des widgets ne le permet que dans la table de la vue : sinon le geste est grisé, avec sa raison.
  get raisonVoirDansGrist() {
    if (typeof this.port.allerA !== 'function') return 'voir.indisponible';
    if (this.sectionTable && this.sectionTable !== this.source) return 'voir.autreTable';
    return null;
  }
  async voirDansGrist(id) {
    const raison = this.raisonVoirDansGrist;
    if (raison) { this.notifier({ cle: raison, type: 'info' }); return false; }
    const ok = await this.port.allerA(this.source, id);
    if (!ok) this.notifier({ cle: 'voir.echec', type: 'info' });
    return ok;
  }
  async rafraichir() { this.enAttente = false; await this.lire(); this.emettre(); }

  // ---------- réglages d'affichage (par projet, jamais dans le document sans geste) ----------
  regler(partiel) {
    this.reglages = { ...this.reglages, ...partiel };
    if (!this.estApercu) ecrireChoix(this.cleReglages(), ecrireReglages(this.reglages));
    this.emettre();
  }

  // ---------- écritures ----------
  notifier(message) { this.message = { ...message, id: (this.message?.id ?? 0) + 1 }; this.emettre('message'); }

  // Un geste d'écriture est refusé en lecture seule (avec sa raison) ; avant la mise en place, il l'ouvre au lieu d'échouer (la tâche tapée est gardée par `ajouter`).
  verrou(raison = 'lectureSeule') {
    if (this.verrouLecture(raison)) return true;
    if (!this.pret) { this.demanderMiseEnPlace(); return true; }
    return false;
  }

  // Seulement la lecture seule : créer la table de la mise en place ou enregistrer le projet n'ont pas à attendre la mise en place, ils en font partie.
  verrouLecture(raison = 'lectureSeule') {
    if (!this.lectureSeule) return false;
    this.notifier({ cle: `refus.${raison}`, type: 'erreur' });
    return true;
  }

  colsDe(parRole) {
    const sortie = {};
    for (const [role, valeur] of Object.entries(parRole)) {
      if (!this.mapping[role]) throw new Error(`rôle non relié : ${role}`);
      sortie[this.mapping[role]] = valeur;
    }
    return sortie;
  }

  // lot : [{ id, parRole }] ; un seul pas d'historique, une seule demande à Grist.
  async modifierLot(lot, libelle) {
    if (this.verrou()) return false;
    const preparés = [];
    try {
      for (const { id, parRole, brut } of lot) {
        const ligne = this.rowsParId.get(id);
        const cols = brut ? parRole : this.colsDe(parRole);
        const action = actionMiseAJour(this.source, id, cols, this.colonnes, ligne);
        const avant = Object.fromEntries(Object.keys(cols).map(c => [c, ligne[c]]));
        preparés.push({ id, ligne, action, avant, apres: action[3] });
      }
    } catch (e) { this.notifier({ cle: raisonRefus(e), type: 'erreur', detail: e.message }); return false; }
    const journal = this.journal.actionsPour(preparés); // avant de poser les valeurs : les noms des personnes d'avant se lisent encore
    for (const p of preparés) Object.assign(p.ligne, p.apres);
    this.recalculer(); this.emettre();
    this.occupe++;
    try {
      const retours = await this.port.appliquer([...preparés.map(p => p.action), ...journal.map(j => j.action)]);
      this.suivi.reconnaitre(preparés.map(p => p.id));
      const notes = journal.map((j, i) => ({ type: 'ajout', table: TABLE_COMMENTAIRES, id: retours[preparés.length + i], valeurs: j.valeurs }));
      this.historique.pousser({ libelle, ops: [...preparés.map(p => ({ type: 'maj', table: this.source, id: p.id, avant: p.avant, apres: p.apres })), ...notes] });
      if (notes.length) { await this.commentaires.lire(); }
      this.notifier({ texte: libelle, type: 'ok', annulable: true });
      return true;
    } catch (e) {
      for (const p of preparés) Object.assign(p.ligne, p.avant);
      this.recalculer();
      this.notifier({ cle: raisonRefus(e), type: 'erreur', detail: e.message });
      return false;
    } finally { this.occupe--; this.emettre(); }
  }

  // ---------- décaler les suivantes d'une tâche : un seul geste, une seule demande, un seul Annuler ----------
  suivantesADecaler(id) { return this.mapping?.predecesseurs && (this.mapping.debut || this.mapping.echeance) ? decalerSuccesseurs(this.taches, id) : []; }
  // La raison d'un grisé (clé de texte) ou null.
  raisonDecaler(id) {
    if (this.lectureSeule) return 'refus.lectureSeule';
    if (!this.mapping?.debut && !this.mapping?.echeance) return 'dep.sansDates';
    if (!successeurs(this.taches, id).size) return 'dep.aucuneSuivante';
    return this.suivantesADecaler(id).length ? null : 'dep.dejaEnOrdre';
  }
  async decalerSuivantes(id, libelle) {
    const raison = this.raisonDecaler(id);
    if (raison) { this.notifier({ cle: raison, type: 'info' }); return false; }
    const lot = this.suivantesADecaler(id).map(c => ({ id: c.id, parRole: { ...(c.debut && this.mapping.debut ? { debut: c.debut } : {}), ...(c.fin && this.mapping.echeance ? { echeance: c.fin } : {}) } })).filter(x => Object.keys(x.parRole).length);
    return lot.length ? this.modifierLot(lot, libelle) : false;
  }

  modifier(id, parRole, libelle) { return this.modifierLot([{ id, parRole }], libelle); }
  // Une colonne non reliée à un rôle (« Autres champs » de la fiche) : les clés sont des identifiants de colonnes.
  modifierColonne(id, parColonne, libelle) { return this.modifierLot([{ id, parRole: parColonne, brut: true }], libelle); }

  async ajouter(parRole, libelle) {
    if (!this.pret && !this.lectureSeule) this.tacheEnAttente = { parRole, libelle };
    if (this.verrou()) return null;
    const valeurs = { ...parRole };
    if (this.mapping.ordre && valeurs.ordre === undefined) valeurs.ordre = rangFin(this.taches);
    let action;
    try { action = actionAjout(this.source, this.colsDe(valeurs), this.colonnes); } catch (e) { this.notifier({ cle: raisonRefus(e), type: 'erreur', detail: e.message }); return null; }
    this.occupe++;
    try {
      const retours = await this.port.appliquer([action]);
      const id = Array.isArray(retours) ? retours[0] : retours;
      this.historique.pousser({ libelle, ops: [{ type: 'ajout', table: this.source, id, valeurs: action[3] }] });
      await this.lire();
      this.suivi.reconnaitre([id]);
      this.notifier(this.rowsParId.has(id) ? { texte: libelle, type: 'ok', annulable: true } : { cle: 'msg.masquee', type: 'info' });
      return id;
    } catch (e) {
      this.notifier({ cle: raisonRefus(e), type: 'erreur', detail: e.message });
      return null;
    } finally { this.occupe--; this.emettre(); }
  }

  // Plusieurs tâches d'un coup (collage d'un tableur) : une seule demande à Grist, un seul pas d'historique (Annuler les retire toutes). `liste` : [parRole] ; `commun` : ce qu'elles partagent (le contexte du groupe).
  async ajouterLot(liste, libelle, commun = {}) {
    if (this.verrou() || !liste.length) return null;
    let actions;
    let rang = this.mapping.ordre ? rangFin(this.taches) : null;
    try {
      actions = liste.map(parRole => {
        const valeurs = { ...commun, ...parRole };
        if (this.mapping.ordre && valeurs.ordre === undefined) { valeurs.ordre = rang; rang += 1024; }
        return actionAjout(this.source, this.colsDe(valeurs), this.colonnes);
      });
    } catch (e) { this.notifier({ cle: raisonRefus(e), type: 'erreur', detail: e.message }); return null; }
    this.occupe++;
    try {
      const retours = await this.port.appliquer(actions);
      const ids = retours.map(r => (Array.isArray(r) ? r[0] : r));
      this.historique.pousser({ libelle, ops: ids.map((id, i) => ({ type: 'ajout', table: this.source, id, valeurs: actions[i][3] })) });
      await this.lire();
      this.suivi.reconnaitre(ids);
      this.notifier({ texte: libelle, type: 'ok', annulable: true });
      return ids;
    } catch (e) {
      this.notifier({ cle: raisonRefus(e), type: 'erreur', detail: e.message });
      return null;
    } finally { this.occupe--; this.emettre(); }
  }

  async supprimer(id, libelle) {
    if (this.verrou()) return false;
    const ligne = this.rowsParId.get(id);
    if (!ligne) return false;
    const valeurs = Object.fromEntries(this.colonnes.filter(c => !c.formule && c.id in ligne).map(c => [c.id, ligne[c.id]]));
    this.occupe++;
    try {
      await this.port.appliquer([actionSuppression(this.source, id)]);
      this.historique.pousser({ libelle, ops: [{ type: 'suppr', table: this.source, id, valeurs }] });
      if (this.selection === id) this.selection = null;
      await this.lire();
      this.notifier({ texte: libelle, type: 'ok', annulable: true });
      return true;
    } catch (e) {
      this.notifier({ cle: raisonRefus(e), type: 'erreur', detail: e.message });
      return false;
    } finally { this.occupe--; this.emettre(); }
  }

  async rejouer(sens) {
    if (this.verrou()) return false;
    const r = this.historique.preparer(sens, (t, id) => this.lireLigne(t, id));
    if (!r.ok) {
      if (r.raison === 'conflit') { this.historique.abandonner(sens); this.notifier({ cle: 'msg.conflit', type: 'erreur' }); }
      return false;
    }
    this.occupe++;
    try {
      await this.port.appliquer(r.actions);
      this.historique.valider(sens);
      await this.lire();
      this.suivi.reconnaitre((r.pas.ops ?? []).map(o => o.id));
      this.notifier({ cle: sens === 'annuler' ? 'msg.annule' : 'msg.retabli', libelle: r.pas.libelle, type: 'ok', annulable: false });
      return true;
    } catch (e) {
      this.notifier({ cle: raisonRefus(e), type: 'erreur', detail: e.message });
      return false;
    } finally { this.occupe--; this.emettre(); }
  }

  annuler() { return this.rejouer('annuler'); }
  retablir() { return this.rejouer('retablir'); }

  // ---------- enregistrer le projet pour l'équipe (après accord de la personne) ----------
  async enregistrerProjet(nom) {
    if (!this.pret || this.verrouLecture('droit')) return false;
    this.occupe++;
    try {
      if (!this.modele.tables[TABLE_PROJETS]) {
        await this.port.appliquer([['AddTable', TABLE_PROJETS, COLONNES_PROJETS.map(([id, type]) => ({ id, type, isFormula: false }))]]);
        this.modele = await this.port.modele();
        if (!this.modele.tables[TABLE_PROJETS]) throw new Error('table des projets introuvable après création');
      }
      const ligne = versLigne({ nom, source: this.source, mapping: this.mapping, reglages: ecrireReglages(this.reglages) });
      const retours = await this.port.appliquer([['AddRecord', TABLE_PROJETS, null, ligne]]);
      this.projets = await this.lireProjets();
      this.projet = this.projets.find(p => p.id === (Array.isArray(retours) ? retours[0] : retours)) ?? this.projets.at(-1) ?? null;
      this.notifier({ cle: 'msg.enregistre', type: 'ok' });
      return true;
    } catch (e) {
      this.notifier({ cle: raisonRefus(e), type: 'erreur', detail: e.message });
      return false;
    } finally { this.occupe--; this.emettre(); }
  }


  // ---------- modèle de départ (facultatif, après accord : une table de la personne, pas une table Tuesday_) ----------
  async creerModele(nom, { exemples = false } = {}) {
    if (this.verrouLecture('droit')) return false;
    this.occupe++;
    try {
      const m = modeleDepart(this.aujourdhui);
      const retours = await this.port.appliquer([['AddTable', nom, m.colonnes]]);
      const reel = retours?.[0]?.table_id ?? nom;
      if (exemples) await this.port.appliquer([['BulkAddRecord', reel, m.lignes.map((_, i) => i + 1), Object.fromEntries(m.colonnes.map(c => [c.id, m.lignes.map(l => l[c.id] ?? null)]))]]);
      this.modele = await this.port.modele();
      if (!this.modele.tables[reel]) throw new Error('table du modèle introuvable après création');
      await this.ouvrir(reel, reconnaitre(this.modele.tables[reel].colonnes, reel).mapping, null);
      return this.pret;
    } catch (e) {
      this.notifier({ cle: raisonRefus(e), type: 'erreur', detail: e.message });
      return false;
    } finally { this.occupe--; this.emettre(); }
  }

  // ---------- la mise en place : le pop-up de premier lancement ----------
  // L'état du pop-up est ici, sans DOM : { ouverte, etape, choix: 'existante' | 'creer', table, nom, exemples, mapping, ambigus, erreurs }.
  demanderMiseEnPlace(options = {}) {
    if (this.lectureSeule) return false;
    if (this.miseEnPlace.ouverte && !options.etape) return true; // déjà ouverte : on ne remet pas à zéro ce que la personne a choisi
    const reco = recommandation(this.tablesPossibles());
    const avant = this.miseEnPlace;
    const table = options.table ?? avant.table ?? reco.table;
    const colonnes = this.modele.tables[table]?.colonnes ?? [];
    const propose = table && colonnes.length ? reconnaitre(colonnes, table) : { mapping: {}, ambigus: {} };
    this.miseEnPlace = {
      ouverte: true, etape: options.etape ?? etapeDepart({ attenteAcces: this.attenteAcces }), choix: options.choix ?? reco.choix, table,
      nom: avant.nom ?? nomTable('', Object.keys(this.modele.tables)), exemples: avant.exemples ?? false,
      mapping: options.mapping ?? propose.mapping, ambigus: options.mapping ? {} : propose.ambigus, erreurs: options.erreurs ?? [],
    };
    this.emettre('mep');
    return true;
  }

  majMiseEnPlace(partiel) { this.miseEnPlace = { ...this.miseEnPlace, ...partiel }; this.emettre('mep'); }
  fermerMiseEnPlace() { this.majMiseEnPlace({ ouverte: false }); }
  choisirTableMiseEnPlace(table) {
    const colonnes = this.modele.tables[table]?.colonnes ?? [];
    const propose = reconnaitre(colonnes, table);
    this.majMiseEnPlace({ table, choix: 'existante', mapping: propose.mapping, ambigus: propose.ambigus, erreurs: [] });
  }
  roleMiseEnPlace(role, colId) { this.majMiseEnPlace({ mapping: { ...this.miseEnPlace.mapping, [role]: colId }, erreurs: [] }); }

  // Le geste qui termine : crée la table (après l'accord que le bouton nomme) ou relie la table choisie, puis rejoue la tâche tapée en attendant.
  async terminerMiseEnPlace() {
    const m = this.miseEnPlace;
    if (m.choix === 'creer') await this.creerModele(nomTable(m.nom, Object.keys(this.modele.tables)), { exemples: m.exemples });
    else {
      const v = verifier(m.mapping, this.modele.tables[m.table]?.colonnes ?? [], m.table);
      if (!v.ok) { this.majMiseEnPlace({ erreurs: v.erreurs }); return false; }
      await this.ouvrir(m.table, { ...m.mapping }, null);
    }
    if (!this.pret) return false;
    this.fermerMiseEnPlace();
    const attente = this.tacheEnAttente;
    this.tacheEnAttente = null;
    if (attente) await this.ajouter(adapterTache(attente.parRole, this.mapping, this.choix('statut')), attente.libelle);
    else if (this.stockageRefuse) this.notifier({ cle: 'msg.stockageRefuse', type: 'info' });
    else this.notifier({ cle: 'mep.pret', type: 'ok' });
    return true;
  }

  // ---------- aides pour les vues ----------
  estTermineChoix() { return this.choix('statut').find(c => /^(termin|fini|fait|done|complet|clos|closed|livr)/.test(c.valeur.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()))?.valeur ?? null; }
  premierStatut() { return this.choix('statut').find(c => c.valeur !== this.estTermineChoix())?.valeur ?? this.choix('statut')[0]?.valeur ?? ''; }
}
