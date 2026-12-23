// Le point d'équipe : ce qu'on montre au point du jeudi, d'après les tâches du projet ouvert. Des listes et des comptes (aucun pourcentage, aucune durée), rien d'écrit.
// Grist ne garde pas la date à laquelle une tâche est terminée : « terminé depuis le … » veut dire « terminée, avec une échéance tombée depuis cette date ».
import { ajouterJours } from './dates.js';

export const JOURS_A_VENIR = 14;
const parEcheance = (a, b) => (a.fin ?? '').localeCompare(b.fin ?? '') || a.pos - b.pos;

export function point(taches, aujourdhui, { depuis = ajouterJours(aujourdhui, -7), jours = JOURS_A_VENIR } = {}) {
  const ouvertes = taches.filter(t => !t.termine);
  const limite = ajouterJours(aujourdhui, jours - 1);
  const termine = taches.filter(t => t.termine && t.fin && t.fin >= depuis && t.fin <= aujourdhui).sort(parEcheance);
  return {
    depuis, jours,
    chiffres: { total: taches.length, faites: taches.length - ouvertes.length, ouvertes: ouvertes.length, enRetard: ouvertes.filter(t => t.fin && t.fin < aujourdhui).length },
    enRetard: ouvertes.filter(t => t.fin && t.fin < aujourdhui).sort(parEcheance),
    termine,
    aVenir: ouvertes.filter(t => t.fin && t.fin >= aujourdhui && t.fin <= limite).sort(parEcheance),
    bloquees: ouvertes.filter(t => t.bloqueePar.length).sort(parEcheance),
    sansResponsable: ouvertes.filter(t => !t.responsables.length).sort(parEcheance),
  };
}

// Le même point en texte (Markdown), à coller dans un courriel ou un compte rendu. `libelles` : les titres des rubriques, déjà traduits ; `ligne(tache)` : le texte d'une tâche.
export function enTexte(p, { titre, libelles, ligne }) {
  const bloc = (cle, taches) => [`## ${libelles[cle]} (${taches.length})`, ...(taches.length ? taches.map(t => `- ${ligne(t)}`) : [`- ${libelles.rien}`]), ''];
  return [`# ${titre}`, '', libelles.chiffres, '', ...bloc('enRetard', p.enRetard), ...bloc('termine', p.termine), ...bloc('aVenir', p.aVenir), ...bloc('bloquees', p.bloquees), ...bloc('sansResponsable', p.sansResponsable)].join('\n').trimEnd() + '\n';
}
