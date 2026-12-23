// Les écrans de lecture de l'app : « Mon travail », le Portefeuille, le Point d'équipe et la Feuille de route. Ils ne montrent que ce qui est lu : rien ne s'écrit ici, aucun DOM.
// Ces membres sont posés sur App (app.js) : `this` est l'application.
import { ajouterJours, estValide } from './core/dates.js';
import { portefeuille } from './core/portefeuille.js';
import { point } from './core/point.js';
import { feuilleDeRoute } from './core/route.js';

export const ECRANS = {
  // ---------- « Mon travail » : mes tâches ouvertes dans tous les projets (lecture seule) ----------
  get raisonTravail() { return this.travail.disponible ? null : 'travail.aucunProjet'; },
  async ouvrirTravail() { return this.ouvrirLecture('travail'); },
  // Le portefeuille lit les mêmes projets que « Mon travail ».
  get portefeuille() { return portefeuille(this.travail.entrees, this.aujourdhui); },
  async ouvrirPortefeuille() { return this.ouvrirLecture('portefeuille'); },
  async ouvrirLecture(ecran) {
    const raison = this.raisonTravail;
    if (raison) { this.notifier({ cle: raison, type: 'info' }); return false; }
    this.selection = null; this.coches = new Set(); this.ancreCoche = null;
    this.ecran = ecran;
    await this.travail.lire();
    this.emettre();
    return true;
  },
  async ouvrirProjetDeTravail(projet) { await this.ouvrirProjet(projet.ref); },
  // ---------- le point d'équipe : une page en lecture, à montrer ou à imprimer ----------
  get raisonPoint() { return this.estApercu || !this.taches.length ? 'point.aucuneTache' : null; },
  get depuisPoint() { return this.pointDepuis ?? ajouterJours(this.aujourdhui, -7); },
  get lePoint() { return point(this.taches, this.aujourdhui, { depuis: this.depuisPoint }); },
  ouvrirPoint() {
    const raison = this.raisonPoint;
    if (raison) { this.notifier({ cle: raison, type: 'info' }); return false; }
    this.selection = null; this.coches = new Set(); this.ancreCoche = null; this.ecran = 'point';
    this.emettre();
    return true;
  },
  // ---------- la feuille de route : phases et jalons du projet ouvert, en lecture ----------
  get raisonRoute() { return this.raisonPoint ?? (this.mapping?.debut || this.mapping?.echeance ? null : 'raison.dates'); },
  get laRoute() { return feuilleDeRoute(this.taches); },
  ouvrirRoute() {
    const raison = this.raisonRoute;
    if (raison) { this.notifier({ cle: raison, type: 'info' }); return false; }
    this.selection = null; this.coches = new Set(); this.ancreCoche = null; this.ecran = 'route';
    this.emettre();
    return true;
  },
  poserDepuisPoint(iso) { this.pointDepuis = estValide(iso) ? iso : null; this.emettre(); },
  fermerEcran() { if (this.ecran === 'projet') return; this.ecran = 'projet'; this.emettre(); },
  fermerTravail() { if (this.ecran !== 'travail') return; this.ecran = 'projet'; this.emettre(); },
  // Une tâche de « Mon travail » : le projet s'ouvre sur sa fiche.
  async ouvrirTacheDeTravail(projet, id) {
    if ((projet.ref.id ?? null) !== (this.projet?.id ?? null) || projet.ref.source !== this.source) await this.ouvrirProjet(projet.ref);
    this.ecran = 'projet'; this.selection = id;
    this.emettre();
  },
};
