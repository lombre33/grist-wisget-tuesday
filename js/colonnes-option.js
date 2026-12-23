// Les colonnes facultatives (dates prévues, temps passé) côté app : savoir lesquelles la table a, les ajouter après l'accord de la personne (annulable tant qu'elles sont vides), reprendre les
// dates actuelles comme prévues. Aucun DOM : l'accord est demandé par l'interface.
import { colonnesACreer, detecterOptions, lotPrevisions, rolesDuGroupe } from './core/options.js';
import { raisonRefus } from './core/ecritures.js';

const VIDE = v => v === null || v === undefined || v === '' || v === 0;

export class ColonnesOption {
  constructor(app) { this.app = app; }

  // Le groupe (« prevu », « temps ») est-il complet dans la table ?
  complet(groupe) { return rolesDuGroupe(groupe).every(role => this.app.mapping[role]); }
  present(groupe) { return rolesDuGroupe(groupe).some(role => this.app.mapping[role]); }

  // Pour Annuler / Rétablir : 'absente', 'vide' ou 'remplie'.
  etat(table, colonne) {
    const app = this.app;
    if (!app.modele.tables[table]?.colonnes.some(c => c.id === colonne)) return 'absente';
    return table === app.source && app.rows.every(r => VIDE(r[colonne])) ? 'vide' : 'remplie';
  }

  // Ajoute à la table les colonnes manquantes des groupes demandés : une seule demande à Grist, un seul pas d'historique.
  async ajouter(groupes, langue, libelle) {
    const app = this.app;
    if (app.verrou()) return false;
    const plan = colonnesACreer(groupes, app.colonnes, app.mapping, langue);
    if (!plan.length) return true;
    app.occupe++;
    try {
      const table = app.source;
      const retours = await app.port.appliquer(plan.map(p => ['AddVisibleColumn', table, p.colId, p.info]));
      app.modele = await app.port.modele();
      const ids = plan.map((p, i) => retours?.[i]?.colId ?? p.colId);
      app.historique.pousser({ libelle, ops: plan.map((p, i) => ({ type: 'colonne', table, colonne: ids[i], info: p.info })) });
      await app.lire();
      const trouvees = detecterOptions(app.colonnes, app.mapping);
      if (!plan.every(p => trouvees[p.role])) throw new Error('colonne introuvable après création');
      app.notifier({ texte: libelle, type: 'ok', annulable: true });
      return true;
    } catch (e) {
      app.notifier({ cle: raisonRefus(e), type: 'erreur', detail: e.message });
      return false;
    } finally { app.occupe--; app.emettre(); }
  }

  // Les tâches dont le prévu changerait (une seule tâche, ou toutes).
  aReprendre(ids = null) {
    const taches = ids ? ids.map(id => this.app.tache(id)).filter(Boolean) : this.app.taches;
    return lotPrevisions(taches, this.app.mapping);
  }

  async reprendre(ids, libelle) {
    const lot = this.aReprendre(ids);
    if (!lot.length) { this.app.notifier({ cle: 'prevu.dejaAJour', type: 'info' }); return false; }
    return this.app.modifierLot(lot, libelle);
  }
}
