import { test } from 'node:test';
import assert from 'node:assert/strict';
import { construire } from '../js/core/taches.js';
import { reconnaitre } from '../js/core/mapping.js';
import { basculer, plage, encore, lotChamp, lotResponsable, tousOntLaPersonne } from '../js/core/lot.js';
import { colonnes } from './fixtures.mjs';

const { mapping } = reconnaitre(colonnes, 'Taches');
const refs = { Responsable: new Map([[1, 'Bernard'], [2, 'Dupont']]), Parent: new Map(), Predecesseurs: new Map() };
const faire = rows => construire(rows, { mapping, colonnes, refs, aujourdhui: '2026-11-04' });
const l = (id, extra = {}) => ({ id, Titre: `T${id}`, Statut: 'À faire', ...extra });

test('basculer : ajoute puis retire, sans toucher à l\'ensemble d\'origine', () => {
  const a = new Set([1]);
  const b = basculer(a, 2);
  assert.deepEqual([...b], [1, 2]);
  assert.deepEqual([...a], [1]);
  assert.deepEqual([...basculer(b, 1)], [2]);
});

test('plage : de l\'ancre à la cible dans l\'ordre montré, dans les deux sens ; sans ancre, la cible ; cible invisible, rien', () => {
  const ordre = [5, 3, 8, 1, 9];
  assert.deepEqual(plage(ordre, 3, 1), [3, 8, 1]);
  assert.deepEqual(plage(ordre, 1, 3), [3, 8, 1]);
  assert.deepEqual(plage(ordre, 8, 8), [8]);
  assert.deepEqual(plage(ordre, null, 8), [8]);
  assert.deepEqual(plage(ordre, 42, 8), [8]);
  assert.deepEqual(plage(ordre, 3, 42), []);
});

test('encore : une tâche disparue n\'est plus cochée', () => {
  const t = faire([l(1), l(2)]);
  assert.deepEqual([...encore(new Set([1, 2, 3]), t)], [1, 2]);
});

test('lotChamp : une entrée par tâche, le même rôle et la même valeur', () => {
  assert.deepEqual(lotChamp([1, 2], 'statut', 'En cours'), [{ id: 1, parRole: { statut: 'En cours' } }, { id: 2, parRole: { statut: 'En cours' } }]);
});

test('responsable (liste de références) : ajouté à celles qui ne l\'ont pas, sans doublon, les autres responsables gardés', () => {
  const t = faire([l(1, { Responsable: ['L', 1] }), l(2), l(3, { Responsable: ['L', 2] })]);
  const { lot, retire } = lotResponsable(t, [1, 2, 3], 2, 'RefList:Equipe');
  assert.equal(retire, false);
  assert.deepEqual(lot.map(x => [x.id, x.parRole.responsable]), [[1, [1, 2]], [2, [2]], [3, [2]]]);
});

test('responsable (liste) : si toutes l\'ont déjà, il est retiré à toutes, les autres restent', () => {
  const t = faire([l(1, { Responsable: ['L', 1, 2] }), l(2, { Responsable: ['L', 2] })]);
  assert.equal(tousOntLaPersonne(t, [1, 2], 2), true);
  assert.equal(tousOntLaPersonne(t, [1], 1), true);
  assert.equal(tousOntLaPersonne(t, [1, 2], 1), false);
  const { lot, retire } = lotResponsable(t, [1, 2], 2, 'RefList:Equipe');
  assert.equal(retire, true);
  assert.deepEqual(lot.map(x => x.parRole.responsable), [[1], []]);
});

test('responsable (référence simple) : il remplace, ou vide quand toutes l\'ont déjà', () => {
  const t = faire([l(1), l(2)]);
  assert.deepEqual(lotResponsable(t, [1, 2], 2, 'Ref:Equipe').lot.map(x => x.parRole.responsable), [2, 2]);
  const u = faire([l(1, { Responsable: 2 })]);
  assert.deepEqual(lotResponsable(u, [1], 2, 'Ref:Equipe').lot.map(x => x.parRole.responsable), [0]);
});

test('responsable (texte) : les noms séparés par des virgules', () => {
  const colTexte = colonnes.map(c => (c.id === 'Responsable' ? { ...c, type: 'Text' } : c));
  const t = construire([l(1, { Responsable: 'Léa' }), l(2)], { mapping, colonnes: colTexte, refs, aujourdhui: '2026-11-04' });
  assert.deepEqual(lotResponsable(t, [1, 2], 'Paul', 'Text').lot.map(x => x.parRole.responsable), ['Léa, Paul', 'Paul']);
  assert.deepEqual(lotResponsable(t, [1], 'Léa', 'Text').lot.map(x => x.parRole.responsable), ['']);
});

test('un lot sans tâche cochée ne change rien', () => {
  const t = faire([l(1)]);
  assert.deepEqual(lotResponsable(t, [], 1, 'RefList:Equipe'), { lot: [], retire: false });
  assert.equal(tousOntLaPersonne(t, [], 1), false);
});
