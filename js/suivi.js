// « Depuis ma dernière visite » côté app : l'instantané du projet est gardé dans le navigateur (jamais dans Grist), à la sortie ; à l'ouverture il sert de point de comparaison. Ce que la personne écrit
// elle-même n'est pas « nouveau » pour elle. Première visite : tout est vu.
import { instantane, comparer, coder, decoder } from './core/suivi.js';
import { lireChoix, ecrireChoix } from './data/stockage.js';
import { idProjet } from './core/projet.js';

export class Suivi {
  constructor(app) { this.app = app; this.base = null; this.cle = null; this.nouvelles = new Set(); this.modifiees = new Set(); }

  cleDe(app) { return `tuesday.${app.document}.vu.${idProjet(app.projet, app.source)}`.slice(0, 64); }
  nombre = id => this.app.commentaires.nombre(id);

  // Une fois les tâches lues à l'ouverture d'un projet : on charge ce que la personne avait vu (ou on pose le premier instantané).
  charger() {
    const app = this.app;
    if (app.estApercu || !app.pret) { this.base = null; this.cle = null; this.calculer(); return; }
    this.cle = this.cleDe(app);
    this.base = decoder(lireChoix(this.cle));
    if (!this.base) { this.base = instantane(app.taches, this.nombre); this.sauver(); }
    this.calculer();
  }

  calculer() { ({ nouvelles: this.nouvelles, modifiees: this.modifiees } = comparer(this.base, this.app.taches, this.nombre)); }
  marque(id) { return this.nouvelles.has(id) ? 'nouvelle' : this.modifiees.has(id) ? 'modifiee' : null; }
  get total() { return this.nouvelles.size + this.modifiees.size; }
  get liste() { return this.app.taches.filter(t => this.marque(t.id)); }

  // Ce que la personne vient d'écrire elle-même : ce n'est pas une nouveauté pour elle.
  reconnaitre(ids) {
    if (!this.base) return;
    const maintenant = instantane(this.app.taches.filter(t => ids.includes(t.id)), this.nombre) ?? {};
    Object.assign(this.base, maintenant);
    this.calculer();
  }

  toutVu() { if (!this.cle) return; this.base = instantane(this.app.taches, this.nombre); this.sauver(); this.calculer(); this.app.emettre(); }

  // À la sortie (ou au changement de projet) : ce que la personne a sous les yeux devient ce qu'elle a vu. Le repère de la séance en cours ne bouge pas.
  sauver() {
    if (!this.cle) return;
    const vu = instantane(this.app.taches, this.nombre);
    if (vu) ecrireChoix(this.cle, coder(vu));
  }
}
