// La demande d'accord pour garder la mise en place dans le document : trois phrases, et le nom de la table derrière « Détails ».
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { Dialogs } from '../../kit/js/dialogs.js';
import { TABLE_PROJETS, COLONNES_PROJETS } from '../core/projet.js';
import { lireChoix, ecrireChoix } from '../data/stockage.js';

const t = (cle, vars) => I18n.t(cle, vars);

export async function demanderGarde({ tableExiste }) {
  const reponse = Dialogs.confirm({ title: t('memoire.titre'), message: t(tableExiste ? 'memoire.texteLigne' : 'memoire.texte'), confirmLabel: t('memoire.bouton'), cancelLabel: t('garder.plusTard') });
  // La fenêtre du kit n'a qu'un message en texte : le détail est posé sous lui le temps de la demande.
  const details = h('details', { class: 'tu-details' }, h('summary', null, t('memoire.details')), h('p', null, t(tableExiste ? 'memoire.detailsLigne' : 'memoire.detailsTable', { table: TABLE_PROJETS, colonnes: COLONNES_PROJETS.length })));
  document.getElementById('pp-dialog-message')?.after(details);
  try { return await reponse; } finally { details.remove(); }
}

// « Plus tard » : retenu par ce navigateur, le bandeau ne revient pas ; « Garder pour l'équipe » reste dans le menu du projet.
const cleRefus = app => `tuesday.${app.document}.plustard`.slice(0, 64);
export const gardeRemise = app => Boolean(app.bandeauFerme) || lireChoix(cleRefus(app)) === '1';
export function remettreGarde(app) {
  app.bandeauFerme = true;
  ecrireChoix(cleRefus(app), '1');
  app.emettre();
}
