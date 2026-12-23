// Le journal des changements côté app (sans DOM) : actif quand `Tuesday_Comments` a la colonne `Kind` (ajoutée au seul accord de la personne). Quand il l'est, les entrées partent DANS LA MÊME demande
// que le geste, et Annuler les retire avec lui. Seuls les gestes faits dans Tuesday sont notés : une saisie directe dans Grist ne passe pas par ici.
import { TABLE_COMMENTAIRES, COLONNES_COMMENTAIRES, COLONNE_GENRE } from './core/commentaires.js';
import { changements, versLigneJournal, journalDe } from './core/journal.js';
import { personnes } from './core/taches.js';
import { jourDepuisGrist } from './core/dates.js';

export class Journal {
  constructor(app) { this.app = app; }

  get actif() { return Boolean(this.app.modele.tables[TABLE_COMMENTAIRES]?.colonnes.some(c => c.id === COLONNE_GENRE[0])); }
  de(tacheId) { return journalDe(this.app.commentaires.liste, this.app.source, tacheId); }
  // La raison d'un grisé de « Activer le journal », ou null.
  get raisonActiver() { return this.app.lectureSeule ? 'refus.lectureSeule' : null; }

  // Ajoute la colonne (et la table au besoin : l'accord est déjà donné). Rend vrai si le journal est actif.
  async activer() {
    const app = this.app;
    if (this.actif) return true;
    if (app.verrou()) return false;
    const colonne = ([id, type]) => ({ id, type, isFormula: false });
    app.occupe++;
    try {
      if (!app.modele.tables[TABLE_COMMENTAIRES]) await app.port.appliquer([['AddTable', TABLE_COMMENTAIRES, [...COLONNES_COMMENTAIRES, COLONNE_GENRE].map(colonne)]]);
      else await app.port.appliquer([['AddColumn', TABLE_COMMENTAIRES, COLONNE_GENRE[0], { type: COLONNE_GENRE[1], isFormula: false }]]);
      app.modele = await app.port.modele();
      if (!this.actif) throw new Error('colonne du journal introuvable après création');
      await app.lire();
      app.notifier({ cle: 'journal.active', type: 'ok' });
      return true;
    } catch (e) { app.notifier({ cle: 'refus.autre', type: 'erreur', detail: e.message }); return false; } finally { app.occupe--; app.emettre(); }
  }

  // Le texte lisible d'une valeur brute de Grist, pour le rôle donné.
  lire(role, brut) {
    const app = this.app;
    const col = app.colonne(role);
    if (role === 'echeance') return jourDepuisGrist(brut, col?.type) ?? '';
    if (role === 'responsable') return personnes(brut, col, app.refs).map(p => p.label).join(', ');
    return String(brut ?? '');
  }

  // Les actions à joindre à une écriture : [{ action, valeurs }] pour chaque champ suivi qui change. `preparés` : [{ id, avant, apres }].
  actionsPour(preparés) {
    if (!this.actif) return [];
    const app = this.app;
    const { nom, courriel } = app.commentaires.auteur();
    const quand = app.maintenant().getTime() / 1000;
    const sortie = [];
    for (const p of preparés) {
      for (const changement of changements({ mapping: app.mapping, avant: p.avant, apres: p.apres, lire: (role, v) => this.lire(role, v) })) {
        const valeurs = versLigneJournal({ table: app.source, ligne: p.id, auteur: nom, courriel, quand, changement });
        if (valeurs) sortie.push({ action: ['AddRecord', TABLE_COMMENTAIRES, null, valeurs], valeurs });
      }
    }
    return sortie;
  }
}
