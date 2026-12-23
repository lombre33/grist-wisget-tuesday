// Les vues de l'équipe côté app (sans DOM) : lues dans la ligne du projet (`Tuesday_Projects.Views`), écrites avec l'accord déjà donné pour la colonne, annulables.
// Avant d'écrire, la ligne est relue : ce qu'une autre personne vient d'ajouter n'est pas écrasé.
import { TABLE_PROJETS } from './core/projet.js';
import { raisonRefus } from './core/ecritures.js';
import { COLONNE_VUES, MAX_VUES, lireVues, ecrireVues, ajouterVue, retirerVue, extraire, vueCourante } from './core/vues-partagees.js';

export class VuesPartagees {
  constructor(app) { this.app = app; this.rangee = null; }

  get colonneExiste() { return Boolean(this.app.modele.tables[TABLE_PROJETS]?.colonnes.some(c => c.id === COLONNE_VUES[0])); }
  get liste() { return lireVues(this.rangee?.[COLONNE_VUES[0]]); }
  get courante() { return vueCourante(this.liste, this.app.reglages); }
  ligne(id) { return this.rangee?.id === id ? this.rangee : null; }

  async lire() {
    const id = this.app.projet?.id;
    if (!id || !this.app.modele.tables[TABLE_PROJETS]) { this.rangee = null; return; }
    try { this.rangee = (await this.app.port.lignes(TABLE_PROJETS)).find(r => r.id === id) ?? null; } catch (e) { this.rangee = null; }
  }

  appliquer(nom) {
    const vue = this.liste.find(v => v.nom === nom);
    if (vue) this.app.regler(extraire(vue.reglages));
  }

  // Garde l'affichage actuel sous ce nom. La colonne est créée ici : l'accord est demandé avant, par l'interface.
  async enregistrer(nom, libelle) {
    if (!nom?.trim()) return false;
    return this.ecrire(vues => ajouterVue(vues, nom, this.app.reglages), libelle);
  }

  async retirer(nom, libelle) { return this.ecrire(vues => retirerVue(vues, nom), libelle); }

  async ecrire(changer, libelle) {
    const app = this.app;
    if (app.verrou() || !app.projet?.id) return false;
    app.occupe++;
    try {
      if (!this.colonneExiste) {
        await app.port.appliquer([['AddColumn', TABLE_PROJETS, COLONNE_VUES[0], { type: COLONNE_VUES[1], isFormula: false }]]);
        app.modele = await app.port.modele();
        if (!this.colonneExiste) throw new Error('colonne des vues introuvable après création');
      }
      await this.lire();
      if (!this.rangee) throw new Error('projet introuvable');
      const avant = this.rangee[COLONNE_VUES[0]] ?? '';
      const vues = changer(lireVues(avant));
      if (vues.length > MAX_VUES) { app.notifier({ cle: 'vues.trop', type: 'info' }); return false; }
      const apres = ecrireVues(vues);
      await app.port.appliquer([['UpdateRecord', TABLE_PROJETS, this.rangee.id, { [COLONNE_VUES[0]]: apres }]]);
      app.historique.pousser({ libelle, ops: [{ type: 'maj', table: TABLE_PROJETS, id: this.rangee.id, avant: { [COLONNE_VUES[0]]: avant }, apres: { [COLONNE_VUES[0]]: apres } }] });
      await this.lire();
      app.notifier({ texte: libelle, type: 'ok', annulable: true });
      return true;
    } catch (e) {
      app.notifier({ cle: raisonRefus(e), type: 'erreur', detail: e.message });
      return false;
    } finally { app.occupe--; app.emettre(); }
  }
}
