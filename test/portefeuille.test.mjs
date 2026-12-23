import test from 'node:test';
import assert from 'node:assert/strict';
import { resumeProjet, portefeuille } from '../js/core/portefeuille.js';

const tache = (id, o = {}) => ({ id, pos: id, titre: `T${id}`, termine: false, fin: null, bloqueePar: [], ...o });
const AUJ = '2026-03-10';

test('portefeuille : un résumé ne fait que compter ; le retard et la prochaine échéance partent d\'aujourd\'hui', () => {
  const r = resumeProjet([
    tache(1, { fin: '2026-03-09' }), tache(2, { fin: '2026-03-10', bloqueePar: [1] }), tache(3, { fin: '2026-03-20' }),
    tache(4), tache(5, { termine: true, fin: '2026-03-01', bloqueePar: [1] }),
  ], AUJ);
  assert.deepEqual({ ...r, prochaine: r.prochaine.id }, { total: 5, ouvertes: 4, faites: 1, enRetard: 1, bloquees: 1, prochaine: 2 });
});

test('portefeuille : sans échéance à venir, il n\'y a pas de prochaine ; à échéance égale, l\'ordre de la table tranche', () => {
  assert.equal(resumeProjet([tache(1, { fin: '2026-03-01' }), tache(2)], AUJ).prochaine, null);
  assert.equal(resumeProjet([tache(7, { fin: '2026-03-12' }), tache(3, { fin: '2026-03-12' })], AUJ).prochaine.id, 3);
  assert.equal(resumeProjet([], AUJ).total, 0);
});

test('portefeuille : les projets gardent leur ordre (aucun classement) et les totaux s\'additionnent', () => {
  const p = portefeuille([
    { projet: { cle: 'a', nom: 'Calme' }, taches: [tache(1)] },
    { projet: { cle: 'b', nom: 'En retard' }, taches: [tache(1, { fin: '2026-01-01' }), tache(2, { fin: '2026-01-02' })] },
  ], AUJ);
  assert.deepEqual(p.projets.map(x => x.projet.nom), ['Calme', 'En retard']);
  assert.deepEqual([p.ouvertes, p.enRetard], [3, 2]);
});
