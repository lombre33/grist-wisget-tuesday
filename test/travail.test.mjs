// « Mon travail » : le noyau sans DOM. Ses tâches seulement, ouvertes seulement, rangées par échéance, tous projets ; les projets qui ne la reconnaissent pas sont dits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { travail, plageDe, PLAGES } from '../js/core/travail.js';

const AUJ = '2026-11-02';
const tache = (id, fin, resp, extra = {}) => ({ id, pos: id, titre: `T${id}`, fin, termine: false, responsables: resp.map(r => ({ id: r, label: `P${r}` })), ...extra });
const A = { cle: 'p1', nom: 'Alpha' };
const B = { cle: 'p2', nom: 'Bravo' };

test('les plages : retard, aujourd\'hui, six jours qui suivent, plus tard, sans date', () => {
  assert.equal(plageDe(tache(1, '2026-11-01', [1]), AUJ), 'retard');
  assert.equal(plageDe(tache(1, '2026-11-02', [1]), AUJ), 'aujourdhui');
  assert.equal(plageDe(tache(1, '2026-11-03', [1]), AUJ), 'semaine');
  assert.equal(plageDe(tache(1, '2026-11-08', [1]), AUJ), 'semaine');
  assert.equal(plageDe(tache(1, '2026-11-09', [1]), AUJ), 'plus');
  assert.equal(plageDe(tache(1, null, [1]), AUJ), 'sansDate');
  assert.deepEqual([...PLAGES], ['retard', 'aujourdhui', 'semaine', 'plus', 'sansDate']);
});

test('seules ses tâches ouvertes comptent ; les plages vides sont là, dans l\'ordre', () => {
  const r = travail([{ projet: A, moi: 1, taches: [tache(1, '2026-10-30', [1]), tache(2, '2026-10-30', [2]), tache(3, '2026-10-30', [1], { termine: true }), tache(4, null, [1, 2])] }], AUJ);
  assert.deepEqual(r.groupes.map(g => [g.plage, g.taches.map(x => x.tache.id)]), [['retard', [1]], ['aujourdhui', []], ['semaine', []], ['plus', []], ['sansDate', [4]]]);
  assert.equal(r.total, 2);
});

test('plusieurs projets : un seul classement par échéance, à égalité le projet puis l\'ordre de la table', () => {
  const r = travail([
    { projet: B, moi: 7, taches: [tache(1, '2026-11-05', [7]), tache(2, '2026-11-04', [7])] },
    { projet: A, moi: 3, taches: [tache(1, '2026-11-05', [3]), tache(2, '2026-11-20', [3])] },
  ], AUJ);
  assert.deepEqual(r.groupes[2].taches.map(x => `${x.projet.nom}${x.tache.id}`), ['Bravo2', 'Alpha1', 'Bravo1']);
  assert.deepEqual(r.groupes[3].taches.map(x => `${x.projet.nom}${x.tache.id}`), ['Alpha2']);
});

test('un projet qui ne reconnaît pas la personne est dit, ses tâches ne sont jamais devinées', () => {
  const r = travail([{ projet: A, moi: null, taches: [tache(1, '2026-10-30', [1])] }, { projet: B, moi: 2, taches: [tache(1, '2026-10-30', [2])] }], AUJ);
  assert.deepEqual(r.sansPersonne, [A]);
  assert.equal(r.total, 1);
});

test('personne dans aucun projet : un total à zéro, rien ne casse', () => {
  assert.deepEqual(travail([], AUJ).total, 0);
  assert.deepEqual(travail([{ projet: A, moi: 0, taches: [tache(1, '2026-10-30', [0])] }], AUJ).total, 1, 'l\'identifiant 0 est une vraie personne');
});
