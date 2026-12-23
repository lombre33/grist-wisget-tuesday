// Suivre côté app ce qui change dans la structure du document : un renommage est suivi tout seul (le projet enregistré se met à jour sur un geste), une colonne supprimée est dite par un
// bandeau avec le bouton pour la relier. La table supprimée ou le titre perdu rouvrent la mise en place. Aucun DOM.
import { suivreStructure } from './core/structure.js';
import { TABLE_PROJETS, colonneDuRole } from './core/projet.js';
import { Historique } from './core/historique.js';
import { raisonRefus } from './core/ecritures.js';

export class Structure {
  constructor(app) { this.app = app; this.oublier(); }

  // Ce qui reste à dire pour le projet ouvert : rôles dont la colonne a disparu, et rôles à enregistrer à nouveau.
  oublier() { this.perdues = []; this.aEnregistrer = []; }

  async suivre() {
    const app = this.app;
    if (app.estApercu) return;
    const apres = await app.port.modele();
    const avant = app.modele;
    const r = suivreStructure(avant, apres, app.source, app.mapping);
    app.modele = apres;
    if (r.tablePerdue) { app.poserApercu(); app.demanderMiseEnPlace({ etape: 'table' }); app.notifier({ cle: 'structure.tablePerdue', type: 'erreur' }); return; }
    if (!r.tableRenommee && !r.renommees.length && !r.perdues.length) return;
    app.source = r.source; app.mapping = r.mapping;
    app.historique = new Historique(); // les anciens pas nomment des colonnes qui n'existent plus
    if (app.projet) app.projet = { ...app.projet, source: r.source, mapping: r.mapping };
    if (app.confirme) app.memoriser(r.source, r.mapping, { avertir: false });
    this.perdues = [...new Set([...this.perdues, ...r.perdues.map(p => p.role)])];
    if (app.projet?.id) this.aEnregistrer = [...new Set([...this.aEnregistrer, ...r.renommees.map(x => x.role), ...(r.tableRenommee ? ['table'] : [])])];
    if (r.perdues.some(p => p.role === 'titre')) { app.confirme = false; app.demanderMiseEnPlace({ etape: 'colonnes', choix: 'existante', table: r.source }); }
  }

  // Écrit les nouveaux noms dans la ligne du projet (sur un geste).
  async enregistrer(libelle) {
    const app = this.app;
    if (app.verrou() || !app.projet?.id || !this.aEnregistrer.length) return false;
    const valeurs = Object.fromEntries(this.aEnregistrer.map(role => (role === 'table' ? ['Source', app.source] : [colonneDuRole(role), app.mapping[role] ?? ''])));
    app.occupe++;
    try {
      await app.port.appliquer([['UpdateRecord', TABLE_PROJETS, app.projet.id, valeurs]]);
      app.projets = await app.lireProjets();
      this.aEnregistrer = [];
      app.notifier({ texte: libelle, type: 'ok' });
      return true;
    } catch (e) {
      app.notifier({ cle: raisonRefus(e), type: 'erreur', detail: e.message });
      return false;
    } finally { app.occupe--; app.emettre(); }
  }
}
