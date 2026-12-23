// Les écrans vides : la forme commune du kit (icône, titre, phrase, bouton), la même dans toutes les vues.
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { Components } from '../../kit/js/composants.js';
import { icone } from './icones.js';

const t = (cle, vars) => I18n.t(cle, vars);

export function ecranVide({ nom, titre, texte, action }) {
  const element = Components.emptyState({ icon: icone(nom, 32), title: t(titre), text: texte ? t(texte) : '', action });
  element.classList.add('tu-vide-ecran');
  return element;
}

// Aucune tâche (ou aucune qui passe les filtres) : le même écran au Tableau et à la Chronologie.
export function videTaches(app, actions, nom) {
  if (app.attenteAcces) {
    const voir = h('button', { type: 'button', class: 'gf-btn tu-btn', dataset: { geste: 'voir-acces' }, on: { click: () => app.demanderMiseEnPlace({ etape: 'acces' }) } }, t('vide.accesBouton'));
    return ecranVide({ nom: 'cadenas', titre: 'vide.acces', texte: 'vide.accesPhrase', action: voir });
  }
  if (app.taches.length > 0) {
    const effacer = h('button', { type: 'button', class: 'gf-btn tu-btn', on: { click: () => actions.effacerFiltres() } }, t('filtre.effacer'));
    return ecranVide({ nom: 'filtre', titre: 'vide.filtres', texte: 'vide.filtresPhrase', action: effacer });
  }
  const nouvelle = app.lectureSeule ? null : h('button', { type: 'button', class: 'gf-btn tu-btn', on: { click: () => actions.nouvelleTache() } }, icone('plus'), t('barre.nouvelle'));
  return ecranVide({ nom, titre: 'vide.taches', texte: app.lectureSeule ? '' : 'vide.tachesPhrase', action: nouvelle });
}
