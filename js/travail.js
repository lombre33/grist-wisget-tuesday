// « Mon travail » côté app (sans DOM) : lit chaque projet enregistré (ses lignes, ses références, ses adresses), reconnaît la personne dans chacun, et rend le classement du noyau.
// Lecture seule : rien n'est écrit ici. La personne est reconnue par son adresse (GFS), sinon par « Je suis… » réglé dans ce projet ; jamais devinée.
import { construire } from './core/taches.js';
import { reconnaitre as reconnaitrePersonne, moiEffectif } from './core/identite.js';
import { lire as lireReglages, cle as cleReglages } from './core/reglages.js';
import { idProjet } from './core/projet.js';
import { baseType } from './core/colonnes.js';
import { etiquettesRefs, courrielsRefs } from './data/refs.js';
import { lireChoix } from './data/stockage.js';
import { travail } from './core/travail.js';

export class Travail {
  constructor(app) { this.app = app; this.entrees = []; this.illisibles = []; this.lu = false; }

  // Les projets à lire : ceux qui sont enregistrés ; à défaut, la table ouverte et confirmée (la personne y est « chez elle » même sans projet enregistré).
  projets() {
    const app = this.app;
    const liste = app.projets.filter(p => app.modele.tables[p.source]).map(p => ({ cle: idProjet(p, p.source), nom: p.nom || p.source, projet: p }));
    if (!liste.length && app.pret && app.source && app.modele.tables[app.source]) liste.push({ cle: idProjet(null, app.source), nom: app.projet?.nom || app.source, projet: app.projet ?? { id: null, nom: app.source, source: app.source, mapping: app.mapping, reglages: '' } });
    return liste;
  }

  get disponible() { return this.projets().length > 0; }

  async lire() {
    const entrees = [];
    // Les projets dont la table a disparu du document sont dits, comme ceux dont la lecture échoue : une table illisible ne vide pas le reste.
    const illisibles = this.app.projets.filter(p => !this.app.modele.tables[p.source]).map(p => p.nom || p.source);
    for (const p of this.projets()) {
      try { entrees.push(await this.entree(p)); } catch (e) { illisibles.push(p.nom); }
    }
    this.entrees = entrees; this.illisibles = illisibles; this.lu = true;
  }

  async entree({ cle, nom, projet }) {
    const app = this.app;
    const colonnes = app.modele.tables[projet.source].colonnes;
    const rows = await app.port.lignes(projet.source);
    const liees = { [projet.source]: rows };
    for (const c of colonnes) if (c.table && !liees[c.table]) liees[c.table] = await app.port.lignes(c.table);
    const refs = etiquettesRefs(app.modele, projet.source, liees);
    const courriels = courrielsRefs(app.modele, projet.source, liees);
    const taches = construire(rows, { mapping: projet.mapping, colonnes, refs, aujourdhui: app.aujourdhui });
    const col = projet.mapping.responsable ? colonnes.find(c => c.id === projet.mapping.responsable) : null;
    const libelles = col && baseType(col.type) === 'Text' ? taches.flatMap(x => x.responsables) : [];
    const reconnue = col && app.identite ? reconnaitrePersonne({ email: app.identite.email, parId: courriels[col.id], libelles }) : null;
    const reglages = lireReglages(lireChoix(cleReglages(app.document, cle)) ?? projet.reglages ?? '');
    return { projet: { cle, nom, ref: projet }, taches, moi: col ? moiEffectif({ reconnue, choisie: reglages.moi }) : null };
  }

  get resultat() { return travail(this.entrees, this.app.aujourdhui); }
}
