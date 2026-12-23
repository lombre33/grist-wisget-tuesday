// Un champ de texte ou de nombre qui s'enregistre à sa validation, et au plus 2,5 s après la première touche (règle 16 de GFS) ; Échap revient à la dernière valeur écrite.
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { creerFrappe } from './frappe.js';

const t = (cle, vars) => I18n.t(cle, vars);

export function saisie(app, valeur, enregistrer, { multiligne = false, cle, etiquetteAria, type = 'text', placeholder = '' } = {}) {
  const el = h(multiligne ? 'textarea' : 'input', { class: `tu-saisie${multiligne ? ' est-multiligne' : ''}`, type: multiligne ? null : type, rows: multiligne ? '4' : null, placeholder, 'aria-label': etiquetteAria, dataset: { focus: cle }, autocomplete: 'off' });
  let derniere = String(valeur ?? ''); // la dernière valeur écrite dans le document : Échap y revient, la sortie du champ n'écrit que ce qui diffère
  // Règle 16 de GFS : le texte est écrit au plus 2,5 s après la première touche, pas seulement à la sortie du champ (les dates et autres types ne s'écrivent qu'à la sortie : une date à moitié tapée n'est pas une date).
  const frappe = creerFrappe({ lire: () => el.value, suivre: d => { app.occupe += d; }, ecrire: async v => { if (v === derniere) return; if (await enregistrer(v) !== false) derniere = v; } });
  const auFil = type === 'text' || type === 'number';
  el.addEventListener('focus', () => { app.enSaisie = () => true; });
  if (auFil) el.addEventListener('input', () => { if (!app.lectureSeule) frappe.saisir(); });
  el.addEventListener('blur', () => { app.enSaisie = null; frappe.vider(); if (app.enAttente) app.rafraichir(); });
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !multiligne) { e.preventDefault(); el.blur(); } else if (e.key === 'Escape') { e.stopPropagation(); frappe.annuler(); el.value = derniere; el.blur(); }
  });
  el.value = valeur ?? '';
  if (app.lectureSeule) { el.setAttribute('readonly', ''); el.title = t('refus.lectureSeule'); }
  return el;
}
