// Suivre une Référence depuis la fiche (cahier 5.7) : la ligne liée s'affiche à sa place, avec le fil d'Ariane pour revenir. En lecture seule ; aucun DOM.
import { champsDeLigne } from './core/liee.js';
import { etiquettesRefs, referencesDe } from './data/refs.js';

export class Liees {
  constructor(app) { this.app = app; this.pas = []; this.tache = null; }

  // Le fil ne vaut que pour la tâche dont il part.
  get fil() { return this.tache === this.app.selection ? this.pas : []; }
  get courante() { return this.fil.at(-1) ?? null; }

  async ouvrir(table, id) {
    const app = this.app;
    const colonnes = app.modele.tables[table]?.colonnes;
    if (!colonnes) { app.notifier({ cle: 'liee.introuvable', type: 'info' }); return false; }
    try {
      const lignes = { [table]: await app.port.lignes(table) };
      for (const r of referencesDe(app.modele, table)) lignes[r.table] ??= await app.port.lignes(r.table);
      const ligne = lignes[table].find(l => l.id === id);
      if (!ligne) { app.notifier({ cle: 'liee.introuvable', type: 'info' }); return false; }
      const refs = etiquettesRefs(app.modele, table, lignes);
      const titre = colonnes.find(c => c.type === 'Text')?.id;
      if (this.tache !== app.selection) { this.pas = []; this.tache = app.selection; }
      this.pas = [...this.pas, { table, id, nom: String((titre && ligne[titre]) || `#${id}`), ligne, refs }];
      app.emettre();
      return true;
    } catch (e) {
      app.notifier({ cle: 'liee.introuvable', type: 'info' });
      return false;
    }
  }

  // Revenir au `niveau`-ième pas (0 : la tâche).
  revenir(niveau) { this.pas = this.pas.slice(0, niveau); this.app.emettre(); }

  champs(options) {
    const c = this.courante;
    return c ? champsDeLigne(this.app.modele.tables[c.table].colonnes, c.ligne, c.refs, options) : [];
  }
}
