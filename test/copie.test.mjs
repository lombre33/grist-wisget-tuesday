// Dupliquer une tâche (cahier 6.5) : une copie juste après, sans les formules ni le temps passé, annulable.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { valeursCopie, rangApres } from '../js/core/copie.js';
import { App } from '../js/app.js';
import { creerDemo } from './support/demo.js';

test('copie : ni formule ni temps passé, titre marqué, rang entre l\'originale et la suivante', () => {
  const cols = [{ id: 'T' }, { id: 'F', formule: true }, { id: 'H' }, { id: 'O' }];
  const v = valeursCopie({ id: 3, T: 'A', F: 1, H: 8, O: 10 }, cols, { titre: 'T', tempsPasse: 'H', ordre: 'O' }, [{ ordre: 10 }, { ordre: 20 }, { ordre: 40 }], '(copie)');
  assert.deepEqual(v, { T: 'A (copie)', O: 15 });
  assert.equal(rangApres([{ ordre: 10 }], 10), 1034);
  assert.equal(rangApres([{ ordre: 10 }, { ordre: null }], null), 1034);
  assert.equal(rangApres([], undefined), 1024);
});

test('copie côté app : la tâche dupliquée suit l\'originale et Annuler la retire', async () => {
  const port = creerDemo();
  const app = new App(port, { document: `cop${Math.random()}`, lien: { hosted: false, onIdentity: () => () => {}, identity: () => null } });
  await app.init();
  await app.ouvrir('Taches', app.miseEnPlace.mapping, null);
  const id = await app.dupliquer(2, '(copie)', 'dupliquée');
  assert.ok(id > 12);
  const [a, b] = [app.tache(2), app.tache(id)];
  assert.equal(b.titre, `${a.titre} (copie)`);
  assert.deepEqual([b.debut, b.fin, b.statut, b.responsables.map(r => r.id)], [a.debut, a.fin, a.statut, a.responsables.map(r => r.id)]);
  assert.ok(b.ordre > a.ordre && b.ordre < app.tache(3).ordre);
  assert.equal(app.selection, id);
  assert.equal(await app.annuler(), true);
  assert.equal(app.tache(id), null);
});
