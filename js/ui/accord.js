// La demande d'accord pour garder la mise en place dans le document : trois phrases, et le nom de la table derrière « Détails ».
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { Dialogs } from '../../kit/js/dialogs.js';
import { TABLE_PROJETS } from '../core/projet.js';
import { lireChoix, ecrireChoix } from '../data/stockage.js';

const t = (cle, vars) => I18n.t(cle, vars);

// Une table qu'une fenêtre propose de créer, pour la liste à puces du kit : son nom exact et son rôle (la même phrase que dans gfs.json, `tables.roles`).
export const tableProposee = nom => ({ name: nom, role: t(`tables.role.${nom}`) });

export async function demanderGarde({ tableExiste }) {
  const reponse = Dialogs.confirm({ title: t('memoire.titre'), message: t(tableExiste ? 'memoire.texteLigne' : 'memoire.texte'), tables: tableExiste ? null : [tableProposee(TABLE_PROJETS)], confirmLabel: t('memoire.bouton'), cancelLabel: t('garder.plusTard') });
  if (!tableExiste) return reponse;
  // La table est là : une ligne de plus. La fenêtre du kit n'a qu'un message en texte, le détail est posé sous lui le temps de la demande.
  const details = h('details', { class: 'tu-details' }, h('summary', null, t('memoire.details')), h('p', null, t('memoire.detailsLigne', { table: TABLE_PROJETS })));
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
