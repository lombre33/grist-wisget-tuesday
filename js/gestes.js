// D'autres gestes d'écriture de l'application, rangés à part. Ces membres sont posés sur App (app.js) : `this` est l'application.
import { raisonRefus } from './core/ecritures.js';
import { valeursCopie } from './core/copie.js';
import { avecNouveauChoix } from './core/statuts.js';
import { CLE_PROJET_PAGE } from './core/projet.js';

const META = '_grist_Tables_column';

export const GESTES = {
  // Le nom sous lequel on montre (et garde) le projet : le sien, sinon celui qu'on a tapé en créant la table, sinon l'identifiant de la table.
  get nomProjet() { return this.projet?.nom || this.libelles?.[this.source] || this.source; },

  // « Cette page s'ouvre sur ce projet » : un réglage de la vue, posé ou retiré sur ce seul geste.
  get raisonFixer() { return this.lectureSeule ? 'refus.lectureSeule' : this.projet?.id ? null : 'page.gardezDAbord'; },
  async fixerProjetSurPage() {
    const raison = this.raisonFixer;
    if (raison) { this.notifier({ cle: raison, type: 'info' }); return false; }
    const valeur = this.projetFixe === this.projet.id ? null : this.projet.id;
    try {
      await this.port.ecrireOption(CLE_PROJET_PAGE, valeur);
      this.projetFixe = valeur;
      this.notifier({ cle: valeur ? 'page.fixee' : 'page.liberee', type: 'ok' });
      return true;
    } catch (e) {
      this.notifier({ cle: raisonRefus(e), type: 'erreur', detail: e.message });
      return false;
    }
  },

  // Un statut de plus dans la colonne (demandé à la personne avant) : la colonne devient la colonne du kanban. Annulable.
  async ajouterStatut(nom, libelle) {
    if (this.verrou()) return false;
    const col = this.colonne('statut');
    if (!col || col.formule) return false;
    const avant = col.options;
    const r = avecNouveauChoix(avant, nom);
    if (r.raison) { this.notifier({ cle: `statut.${r.raison}`, type: 'info' }); return false; }
    this.occupe++;
    try {
      await this.port.appliquer([['UpdateRecord', META, col.ref, { widgetOptions: r.apres }]]);
      this.modele = await this.port.modele();
      this.historique.pousser({ libelle, ops: [{ type: 'maj', table: META, id: col.ref, avant: { widgetOptions: avant }, apres: { widgetOptions: r.apres } }] });
      await this.lire();
      this.notifier({ texte: libelle, type: 'ok', annulable: true });
      return true;
    } catch (e) {
      this.notifier({ cle: raisonRefus(e), type: 'erreur', detail: e.message });
      return false;
    } finally { this.occupe--; this.emettre(); }
  },

  // La ligne interne d'une colonne, telle qu'Annuler la relit.
  optionsDeColonne(ref) {
    const col = this.colonnes.find(c => c.ref === ref);
    return col ? { id: ref, widgetOptions: col.options } : null;
  },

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
