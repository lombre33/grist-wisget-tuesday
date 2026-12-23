// Les commentaires des tâches, côté app (sans DOM) : lire `Tuesday_Comments`, écrire un commentaire, le retirer. La table n'est créée qu'après l'accord de la personne (le dialogue est dans l'interface) ;
// publier et retirer sont des gestes d'Annuler et Rétablir comme les autres. Aucune écriture dans la table de la tâche.
import { TABLE_COMMENTAIRES, COLONNES_COMMENTAIRES, commentaireDepuisLigne, commentairesDe, versLigneCommentaire, peutRetirer, nombreDe } from './core/commentaires.js';
import { actionSuppression } from './core/ecritures.js';
import { baseType } from './core/colonnes.js';

export class Commentaires {
  constructor(app) { this.app = app; this.liste = []; this.parId = new Map(); }

  get tableExiste() { return Boolean(this.app.modele.tables[TABLE_COMMENTAIRES]); }
  de(tacheId) { return commentairesDe(this.liste, this.app.source, tacheId); }
  nombre(tacheId) { return nombreDe(this.liste, this.app.source, tacheId); }
  ligne(id) { return this.parId.get(id); }

  // La personne qui écrit : son nom (celui de la table des personnes) et son adresse, quand l'app les connaît. Jamais inventés.
  auteur() {
    const app = this.app;
    const moi = app.moi;
    const col = app.colonne('responsable');
    let nom = '';
    if (moi !== null && moi !== undefined && col) nom = baseType(col.type) === 'Text' ? String(moi) : app.refs[col.id]?.get(moi) ?? '';
    const courriel = app.identite?.email ?? (col && typeof moi === 'number' ? app.courriels[col.id]?.get(moi) : '') ?? '';
    return { nom, courriel: courriel || '' };
  }

  // La raison d'un grisé (clé de texte) ou null.
  raison(geste, commentaire = null) {
    if (this.app.lectureSeule) return 'refus.lectureSeule';
    if (geste === 'retirer' && commentaire && !peutRetirer(commentaire, this.auteur().courriel)) return 'commentaires.pasLesVotres';
    return null;
  }

  async lire() {
    if (!this.tableExiste) { this.liste = []; this.parId = new Map(); return; }
    try {
      const rows = await this.app.port.lignes(TABLE_COMMENTAIRES);
      this.liste = rows.map(commentaireDepuisLigne).filter(Boolean);
      this.parId = new Map(rows.map(r => [r.id, r]));
    } catch (e) { this.liste = []; this.parId = new Map(); }
  }

  // Écrit le commentaire (crée la table au besoin : l'accord est déjà donné). Annuler le retire. Rend vrai si écrit.
  async publier(tacheId, corps, libelle) {
    const app = this.app;
    if (app.verrou()) return false;
    const { nom, courriel } = this.auteur();
    const valeurs = versLigneCommentaire({ table: app.source, ligne: tacheId, auteur: nom, courriel, corps, quand: app.maintenant().getTime() / 1000 });
    if (!valeurs) { app.notifier({ cle: 'commentaires.invalide', type: 'erreur' }); return false; }
    app.occupe++;
    try {
      if (!this.tableExiste) {
        await app.port.appliquer([['AddTable', TABLE_COMMENTAIRES, COLONNES_COMMENTAIRES.map(([id, type]) => ({ id, type, isFormula: false }))]]);
        app.modele = await app.port.modele();
        if (!this.tableExiste) throw new Error('table des commentaires introuvable après création');
      }
      const retours = await app.port.appliquer([['AddRecord', TABLE_COMMENTAIRES, null, valeurs]]);
      const id = Array.isArray(retours) ? retours[0] : retours;
      app.historique.pousser({ libelle, ops: [{ type: 'ajout', table: TABLE_COMMENTAIRES, id, valeurs }] });
      await app.lire();
      app.notifier({ texte: libelle, type: 'ok', annulable: true });
      return true;
    } catch (e) { app.notifier({ cle: 'refus.autre', type: 'erreur', detail: e.message }); return false; } finally { app.occupe--; app.emettre(); }
  }

  async retirer(commentaireId, libelle) {
    const app = this.app;
    const ligne = this.parId.get(commentaireId);
    const commentaire = this.liste.find(c => c.id === commentaireId);
    if (!ligne || !commentaire || app.verrou() || this.raison('retirer', commentaire)) return false;
    const { id, ...valeurs } = ligne;
    app.occupe++;
    try {
      await app.port.appliquer([actionSuppression(TABLE_COMMENTAIRES, commentaireId)]);
      app.historique.pousser({ libelle, ops: [{ type: 'suppr', table: TABLE_COMMENTAIRES, id: commentaireId, valeurs }] });
      await app.lire();
      app.notifier({ texte: libelle, type: 'ok', annulable: true });
      return true;
    } catch (e) { app.notifier({ cle: 'refus.autre', type: 'erreur', detail: e.message }); return false; } finally { app.occupe--; app.emettre(); }
  }
}
