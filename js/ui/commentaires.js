// La section « Commentaires » de la fiche : le fil de la tâche (qui, quand, quoi), un champ pour répondre. Un commentaire s'écrit à « Publier » ou Ctrl + Entrée (comme l'ajout rapide : jamais un texte à moitié tapé),
// se retire s'il est de soi (grisé avec sa raison sinon) ; en lecture seule, tout se lit et l'écriture est grisée.
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { avatar } from './pastille.js';
import { icone } from './icones.js';
import { LONGUEUR_MAX } from '../core/commentaires.js';

const t = (cle, vars) => I18n.t(cle, vars);

const quand = secondes => (secondes === null ? '' : new Intl.DateTimeFormat(I18n.language, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(secondes * 1000)));

function commentaire(app, actions, c) {
  const raison = app.commentaires.raison('retirer', c);
  return h('li', { class: 'tu-commentaire', dataset: { commentaire: String(c.id) } },
    h('div', { class: 'tu-commentaire-tete' }, avatar(c.auteur || '?'), h('b', { class: 'tu-commentaire-auteur' }, c.auteur || t('commentaires.anonyme')), h('time', { class: 'tu-commentaire-date' }, quand(c.quand)),
      h('button', { type: 'button', class: 'gf-btn gf-btn-sm gf-btn-quiet tu-btn tu-btn-icone', 'aria-label': t('commentaires.retirer'), 'aria-disabled': raison ? 'true' : null, title: raison ? t(raison) : t('commentaires.retirer'), dataset: { geste: 'commentaire-retirer' },
        on: { click: () => (raison ? app.notifier({ texte: t(raison), type: 'info' }) : actions.retirerCommentaire(c.id)) } }, icone('corbeille', 14))),
    h('p', { class: 'tu-commentaire-corps' }, c.corps));
}

function champ(app, actions, tache) {
  const raison = app.commentaires.raison('publier');
  const zone = h('textarea', { class: 'tu-saisie est-multiligne', rows: '2', maxlength: String(LONGUEUR_MAX), placeholder: t('commentaires.placeholder'), 'aria-label': t('commentaires.placeholder'), dataset: { ajout: `commentaire:${tache.id}` } });
  if (raison) { zone.setAttribute('readonly', ''); zone.title = t(raison); }
  const publier = async () => {
    if (raison) return app.notifier({ texte: t(raison), type: 'info' });
    if (!zone.value.trim()) return null;
    if (await actions.publierCommentaire(tache.id, zone.value)) zone.value = '';
    return null;
  };
  zone.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); publier(); } });
  const bouton = h('button', { type: 'button', class: 'gf-btn gf-btn-sm tu-btn', 'aria-disabled': raison ? 'true' : null, title: raison ? t(raison) : t('commentaires.publierAide'), dataset: { geste: 'commentaire-publier' }, on: { click: publier } }, t('commentaires.publier'));
  return h('div', { class: 'tu-commentaire-champ' }, zone, bouton);
}

export function sectionCommentaires(app, actions, tache) {
  const liste = app.commentaires.de(tache.id);
  return h('section', { class: 'tu-fiche-section', dataset: { section: 'commentaires' } }, h('h3', { class: 'gf-section-title' }, t('commentaires.titre'), h('span', { class: 'tu-groupe-compte' }, String(liste.length))),
    liste.length ? h('ul', { class: 'tu-commentaires' }, liste.map(c => commentaire(app, actions, c))) : h('p', { class: 'tu-vide' }, t('commentaires.vide')),
    champ(app, actions, tache));
}
