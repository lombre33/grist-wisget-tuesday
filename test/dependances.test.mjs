import { test } from 'node:test';
import assert from 'node:assert/strict';
import { construire } from '../js/core/taches.js';
import { reconnaitre } from '../js/core/mapping.js';
import { aretes, successeurs, candidats, enConflit } from '../js/core/dependances.js';
import { colonnes } from './fixtures.mjs';

const { mapping } = reconnaitre(colonnes, 'Taches');
const jour = iso => Date.UTC(...iso.split('-').map((x, i) => (i === 1 ? Number(x) - 1 : Number(x)))) / 1000;
const faire = rows => construire(rows, { mapping, colonnes, refs: { Responsable: new Map(), Parent: new Map(), Predecesseurs: new Map() }, aujourdhui: '2026-11-04' });
const l = (id, extra = {}) => ({ id, Titre: `T${id}`, Statut: 'À faire', ...extra });

test('une flèche par prédécesseur qui existe ; un identifiant inconnu ne fait pas de flèche', () => {
  const t = faire([l(1), l(2, { Predecesseurs: ['L', 1, 99] }), l(3, { Predecesseurs: ['L', 1, 2] })]);
  assert.deepEqual(aretes(t).map(a => [a.de, a.vers]), [[1, 2], [1, 3], [2, 3]]);
});

test('conflit : le prédécesseur ouvert finit le jour où la suivante commence, ou après', () => {
  const t = faire([
    l(1, { Debut: jour('2026-11-02'), Echeance: jour('2026-11-05') }),
    l(2, { Debut: jour('2026-11-05'), Echeance: jour('2026-11-06'), Predecesseurs: ['L', 1] }), // commence le jour de la fin : conflit
    l(3, { Debut: jour('2026-11-06'), Echeance: jour('2026-11-07'), Predecesseurs: ['L', 1] }), // le lendemain : sans conflit
  ]);
  assert.deepEqual(aretes(t).map(a => a.conflit), [true, false]);
  assert.deepEqual([...enConflit(t)], [2]);
});

test('conflit : un prédécesseur terminé ou sans date ne fait pas de conflit', () => {
  const t = faire([
    l(1, { Statut: 'Terminé', Debut: jour('2026-11-02'), Echeance: jour('2026-11-09') }),
    l(2, { Debut: jour('2026-11-05'), Predecesseurs: ['L', 1] }),
    l(3, {}),
    l(4, { Debut: jour('2026-11-05'), Predecesseurs: ['L', 3] }),
  ]);
  assert.deepEqual(aretes(t).map(a => a.conflit), [false, false]);
});

test('successeurs : de près ou de loin, sans boucle infinie si le document a déjà un cycle', () => {
  const t = faire([l(1), l(2, { Predecesseurs: ['L', 1] }), l(3, { Predecesseurs: ['L', 2] }), l(4), l(5, { Predecesseurs: ['L', 6] }), l(6, { Predecesseurs: ['L', 5] })]);
  assert.deepEqual([...successeurs(t, 1)].sort(), [2, 3]);
  assert.deepEqual([...successeurs(t, 5)].sort(), [5, 6]);
});

test('candidats : ni la tâche ni ses successeurs ; ceux déjà choisis restent proposés', () => {
  const t = faire([l(1), l(2, { Predecesseurs: ['L', 1] }), l(3, { Predecesseurs: ['L', 2] }), l(4)]);
  assert.deepEqual(candidats(t, 1).map(x => x.id), [4]);
  assert.deepEqual(candidats(t, 2).map(x => x.id), [1, 4]);
  assert.deepEqual(candidats(t, 3).map(x => x.id), [1, 2, 4]);
});

test('candidats : une boucle déjà dans le document laisse décocher', () => {
  const t = faire([l(5, { Predecesseurs: ['L', 6] }), l(6, { Predecesseurs: ['L', 5] })]);
  assert.deepEqual(candidats(t, 5).map(x => x.id), [6]);
});
