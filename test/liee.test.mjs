// Suivre une Référence (cahier 5.7) : la ligne liée en lecture, ses propres références, le fil d'Ariane, et rien qui reste quand on change de tâche.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { champsDeLigne, idsDe } from '../js/core/liee.js';
import { App } from '../js/app.js';
import { creerDemo } from './support/demo.js';

test('ligne liée : dates lisibles, listes jointes, références suivables, pièces jointes écartées', () => {
  assert.deepEqual(idsDe(['L', 2, 0, 'x', 3]), [2, 3]);
  const cols = [{ id: 'D', libelle: 'D', type: 'Date' }, { id: 'B', libelle: 'B', type: 'Bool' }, { id: 'L', libelle: 'L', type: 'ChoiceList' }, { id: 'R', libelle: 'R', type: 'Ref:E', table: 'E' }, { id: 'A', libelle: 'A', type: 'Attachments' }];
  const [d, b, l, r, ...reste] = champsDeLigne(cols, { D: 1767225600, B: false, L: ['L', 'x', 'y'], R: 4, A: ['L', 1] }, { R: new Map([[4, 'Zoé']]) }, { langue: 'fr', oui: 'Oui', non: 'Non' });
  assert.match(d.texte, /2026/);
  assert.equal(b.texte, 'Non');
  assert.equal(l.texte, 'x, y');
  assert.deepEqual(r.liens, [{ table: 'E', id: 4, texte: 'Zoé' }]);
  assert.equal(reste.length, 0);
});

test('côté app : on suit le responsable jusqu\'à sa ligne, on revient, et changer de tâche repart de zéro', async () => {
  const port = creerDemo();
  const app = new App(port, { document: `lie${Math.random()}`, lien: { hosted: false, onIdentity: () => () => {}, identity: () => null } });
  await app.init();
  await app.ouvrir('Taches', app.miseEnPlace.mapping, null);
  app.selection = 3;
  assert.equal(await app.liees.ouvrir('Equipe', 3), true);
  assert.equal(app.liees.courante.nom, 'S. Martin');
  assert.deepEqual(app.liees.champs({ langue: 'fr' }).map(c => c.libelle), ['Nom', 'Courriel']);
  app.liees.revenir(0);
  assert.equal(app.liees.courante, null);
  await app.liees.ouvrir('Equipe', 3);
  app.selection = 4;
  assert.deepEqual(app.liees.fil, []);
  assert.equal(await app.liees.ouvrir('Equipe', 99), false);
  assert.equal(await app.liees.ouvrir('Absente', 1), false);
});
