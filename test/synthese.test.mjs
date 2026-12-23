import { test } from 'node:test';
import assert from 'node:assert/strict';
import { construire, arbre } from '../js/core/taches.js';
import { reconnaitre } from '../js/core/mapping.js';
import { synthese, charge, SANS } from '../js/core/synthese.js';
import { colonnes } from './fixtures.mjs';

const { mapping } = reconnaitre(colonnes, 'Taches');
const jour = iso => Date.UTC(...iso.split('-').map((x, i) => (i === 1 ? Number(x) - 1 : Number(x)))) / 1000;
const refs = { Responsable: new Map([[1, 'Bernard'], [2, 'Dupont']]), Parent: new Map(), Predecesseurs: new Map() };
const AUJ = '2026-11-04'; // un mercredi : la semaine va du 2 au 8
const faire = rows => { const t = construire(rows, { mapping, colonnes, refs, aujourdhui: AUJ }); return { t, a: arbre(t) }; };
const l = (id, extra = {}) => ({ id, Titre: `T${id}`, Statut: 'À faire', ...extra });

test('synthèse d\'une liste vide : tout à zéro, aucune ligne, aucune erreur', () => {
  const s = synthese([], AUJ);
  assert.deepEqual([s.total, s.faites, s.ouvertes, s.enRetard, s.cetteSemaine, s.sansResponsable, s.sansDate], [0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(s.parStatut, []);
  assert.deepEqual(s.parResponsable, []);
});

test('synthèse : faites, ouvertes, en retard, cette semaine, sans responsable, sans date', () => {
  const { t } = faire([
    l(1, { Statut: 'Terminé', Responsable: ['L', 1], Echeance: jour('2026-11-01') }),          // faite (jamais « en retard »)
    l(2, { Responsable: ['L', 1], Echeance: jour('2026-11-03') }),                              // en retard
    l(3, { Responsable: ['L', 2], Echeance: jour('2026-11-04') }),                              // aujourd'hui : cette semaine
    l(4, { Echeance: jour('2026-11-10') }),                                                     // dans six jours : cette semaine ; sans responsable
    l(5, { Responsable: ['L', 2], Echeance: jour('2026-11-11') }),                              // dans sept jours : pas cette semaine
    l(6, { Responsable: ['L', 1] }),                                                            // sans date
  ]);
  const s = synthese(t, AUJ);
  assert.equal(s.total, 6); assert.equal(s.faites, 1); assert.equal(s.ouvertes, 5);
  assert.equal(s.enRetard, 1); assert.equal(s.cetteSemaine, 2);
  assert.equal(s.sansResponsable, 1); assert.equal(s.sansDate, 1);
  assert.deepEqual(s.enRetardListe.map(x => x.id), [2]);
  assert.deepEqual(s.aVenir.map(x => x.id), [3, 4]);
});

test('synthèse : une tâche terminée n\'est ni en retard ni sans responsable ni sans date', () => {
  const { t } = faire([l(1, { Statut: 'Terminé' })]);
  const s = synthese(t, AUJ);
  assert.deepEqual([s.faites, s.ouvertes, s.enRetard, s.sansResponsable, s.sansDate], [1, 0, 0, 0, 0]);
});

test('par statut : l\'ordre de Grist d\'abord, les statuts inconnus ensuite, « sans statut » en dernier ; un statut sans tâche n\'a pas de ligne', () => {
  const { t } = faire([l(1, { Statut: 'En cours' }), l(2, { Statut: 'À faire' }), l(3, { Statut: 'À faire' }), l(4, { Statut: '' }), l(5, { Statut: 'Zèbre' }), l(6, { Statut: 'Abeille' })]);
  const s = synthese(t, AUJ, ['À faire', 'En cours', 'Terminé']);
  assert.deepEqual(s.parStatut, [{ valeur: 'À faire', n: 2 }, { valeur: 'En cours', n: 1 }, { valeur: 'Abeille', n: 1 }, { valeur: 'Zèbre', n: 1 }, { valeur: SANS, n: 1 }]);
});

test('par responsable : une tâche à deux responsables compte pour chacun ; « sans responsable » en dernier ; tri par nombre puis par nom', () => {
  const { t } = faire([
    l(1, { Responsable: ['L', 1, 2], Echeance: jour('2026-11-01') }),
    l(2, { Responsable: ['L', 2], Statut: 'Terminé' }),
    l(3, {}),
    l(4, { Responsable: ['L', 1] }),
  ]);
  const s = synthese(t, AUJ);
  assert.deepEqual(s.parResponsable.map(r => [r.label, r.total, r.faites, r.enRetard]), [['Bernard', 2, 0, 1], ['Dupont', 2, 1, 1], ['', 1, 0, 0]]);
  assert.equal(s.parResponsable.at(-1).id, SANS);
});

test('charge : les tâches ouvertes qui touchent chaque semaine, par personne ; la semaine commence un lundi', () => {
  const { t, a } = faire([
    l(1, { Responsable: ['L', 1], Debut: jour('2026-11-03'), Echeance: jour('2026-11-12') }), // semaines 2/11, 9/11
    l(2, { Responsable: ['L', 1], Echeance: jour('2026-11-09') }),                             // un lundi : 9/11 seulement
    l(3, { Responsable: ['L', 2], Debut: jour('2026-10-26'), Echeance: jour('2026-11-02') }),  // finit un lundi : 26/10 (hors plage) et 2/11
    l(4, { Responsable: ['L', 2], Statut: 'Terminé', Echeance: jour('2026-11-03') }),          // terminée : jamais comptée
  ]);
  const c = charge(t, a, AUJ, { semaines: 3 });
  assert.deepEqual(c.colonnes.map(x => x.debut), ['2026-11-02', '2026-11-09', '2026-11-16']);
  assert.equal(c.colonnes[0].fin, '2026-11-08');
  const [bernard, dupont] = c.lignes;
  assert.deepEqual(bernard.cases.map(x => x.map(y => y.id)), [[1], [1, 2], []]);
  assert.deepEqual(dupont.cases.map(x => x.map(y => y.id)), [[3], [], []]);
  assert.equal(c.max, 2);
});

test('charge : une tâche mère n\'est pas comptée en plus de ses sous-tâches', () => {
  const { t, a } = faire([
    l(1, { Responsable: ['L', 1], Debut: jour('2026-11-02'), Echeance: jour('2026-11-06') }),
    l(2, { Responsable: ['L', 1], Debut: jour('2026-11-02'), Echeance: jour('2026-11-03'), Parent: 1 }),
    l(3, { Responsable: ['L', 1], Debut: jour('2026-11-04'), Echeance: jour('2026-11-06'), Parent: 1 }),
  ]);
  const c = charge(t, a, AUJ, { semaines: 1 });
  assert.deepEqual(c.lignes[0].cases[0].map(x => x.id), [2, 3]);
});

test('charge : sans date, la tâche va dans « Sans date » et jamais sur une semaine ; sans responsable, une ligne à part en dernier', () => {
  const { t, a } = faire([l(1, { Responsable: ['L', 1] }), l(2, { Debut: jour('2026-11-04') }), l(3, { Responsable: ['L', 2], Echeance: jour('2026-11-04') })]);
  const c = charge(t, a, AUJ, { semaines: 2 });
  assert.deepEqual(c.lignes.map(x => x.id), [1, 2, SANS]);
  assert.deepEqual(c.lignes[0].sansDate.map(x => x.id), [1]);
  assert.equal(c.lignes[0].cases.flat().length, 0);
  assert.deepEqual(c.lignes[2].cases[0].map(x => x.id), [2]);
});

test('charge : le décalage avance ou recule par semaines entières ; sans tâche, rien ne casse', () => {
  const { t, a } = faire([]);
  const c = charge(t, a, AUJ, { decalage: -2, semaines: 2 });
  assert.deepEqual(c.colonnes.map(x => x.debut), ['2026-10-19', '2026-10-26']);
  assert.deepEqual(c.lignes, []);
  assert.equal(c.max, 0);
});

test('charge : une date incohérente (début après l\'échéance) se range sur l\'échéance, comme ailleurs', () => {
  const { t, a } = faire([l(1, { Responsable: ['L', 1], Debut: jour('2026-11-20'), Echeance: jour('2026-11-04') })]);
  const c = charge(t, a, AUJ, { semaines: 3 });
  assert.deepEqual(c.lignes[0].cases.map(x => x.length), [1, 0, 0]);
});
