// D'autres gestes d'écriture de l'application, rangés à part. Ces membres sont posés sur App (app.js) : `this` est l'application.
import { raisonRefus } from './core/ecritures.js';
import { valeursCopie } from './core/copie.js';

export const GESTES = {
  // Une copie de la tâche juste après elle : une seule ligne ajoutée, un seul Annuler. Les sous-tâches ne sont pas copiées.
  async dupliquer(id, suffixe, libelle) {
    if (this.verrou()) return null;
    const ligne = this.rowsParId.get(id);
    if (!ligne) return null;
    const valeurs = valeursCopie(ligne, this.colonnes, this.mapping, this.taches, suffixe);
    this.occupe++;
    try {
      const retours = await this.port.appliquer([['AddRecord', this.source, null, valeurs]]);
      const copie = Array.isArray(retours) ? retours[0] : retours;
      this.historique.pousser({ libelle, ops: [{ type: 'ajout', table: this.source, id: copie, valeurs }] });
      await this.lire();
      this.suivi.reconnaitre([copie]);
      this.selection = copie;
      this.notifier({ texte: libelle, type: 'ok', annulable: true });
      return copie;
    } catch (e) {
      this.notifier({ cle: raisonRefus(e), type: 'erreur', detail: e.message });
      return null;
    } finally { this.occupe--; this.emettre(); }
  },
};
