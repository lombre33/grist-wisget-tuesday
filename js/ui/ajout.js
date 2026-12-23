// Les champs d'ajout (tableau, kanban, sous-tâche de la fiche) : Entrée ajoute la tâche et vide le champ ; en plus (règle 16 de GFS), un titre tapé est écrit tout seul au plus 2,5 s après la première touche :
// la tâche naît alors dès ce moment, et la suite de la frappe la renomme au lieu d'en créer une autre. L'état « tâche née mais champ pas fini » vit dans l'app (`ajoutsProvisoires`, par clé de champ) parce que
// la page est redessinée après chaque écriture et le champ refait avec elle.
import { I18n } from '../../kit/js/i18n.js';
import { creerFrappe } from './frappe.js';
import { lignesDepuisCollage } from '../core/collage.js';

const t = (cle, vars) => I18n.t(cle, vars);

export const provisoires = app => (app.ajoutsProvisoires ??= new Map());

// Le titre provisoire déjà écrit pour ce champ, ou null : ce que `fermer` ne doit pas redemander.
// Une tâche neuve prend le premier statut, quel que soit le chemin ; le contexte (colonne, groupe) l'emporte.
export const valeursParDefaut = app => (app.mapping?.statut ? { statut: app.premierStatut() } : {});
export const titreEcrit = (app, champ) => provisoires(app).get(champ.dataset.ajout)?.titre ?? null;

export function lierAjout(champ, { app, actions, cle, valeurs, minuteur, arreter }) {
  const ecrire = async brut => {
    const titre = brut.trim();
    const etat = provisoires(app).get(cle);
    if (!titre || !app.pret || app.lectureSeule) return;
    if (etat) { if (etat.titre !== titre && await app.modifier(etat.id, { titre }, t('msg.titre'))) etat.titre = titre; return; }
    const id = await app.ajouter({ titre, ...valeursParDefaut(app), ...valeurs() }, t('msg.ajoutee'));
    if (id) provisoires(app).set(cle, { id, titre });
  };
  const frappe = creerFrappe({ lire: () => champ.value, ecrire, suivre: d => { app.occupe += d; }, minuteur, arreter });
  champ.addEventListener('input', () => { if (app.pret && !app.lectureSeule) frappe.saisir(); });
  champ.addEventListener('focus', () => { app.enSaisie = () => true; });
  champ.addEventListener('blur', () => {
    app.enSaisie = null;
    const sortie = champ.isConnected && !app.rendant; // un champ retiré par un nouveau rendu n'est pas une sortie de la personne (le navigateur lui envoie quand même `blur`) : le titre provisoire reste celui du champ refait
    frappe.vider().then(() => { if (sortie) provisoires(app).delete(cle); });
    if (app.enAttente) app.rafraichir();
  });
  // Des lignes collées d'un tableur : une tâche par ligne, après un aperçu (une demande, un Annuler).
  champ.addEventListener('paste', e => {
    if (!app.pret || app.lectureSeule) return;
    const collage = lignesDepuisCollage(e.clipboardData?.getData('text/plain') ?? '', { statuts: app.choix('statut').map(c => c.valeur) });
    if (!collage.lignes.length) return;
    e.preventDefault();
    frappe.annuler();
    actions.collerTaches(collage, valeurs());
  });
  champ.addEventListener('keydown', async e => {
    if (e.key !== 'Enter' || !champ.value.trim()) return;
    const titre = champ.value;
    champ.value = '';
    frappe.annuler();
    actions.garderFocus(cle);
    await frappe.apres(async () => {
      if (!app.pret) { await app.ajouter({ titre: titre.trim(), ...valeursParDefaut(app), ...valeurs() }, t('msg.ajoutee')); return; } // avant la mise en place : la tâche attend (tacheEnAttente)
      await ecrire(titre);
      provisoires(app).delete(cle);
    });
  });
  return frappe;
}
