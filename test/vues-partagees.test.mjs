// Vues enregistrées de l'équipe : réglages d'affichage gardés dans Tuesday_Projects.Views, colonne ajoutée à l'accord, annulables, sans écraser celles des autres.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lireVues, ecrireVues, ajouterVue, retirerVue, vueCourante, extraire, MAX_VUES } from '../js/core/vues-partagees.js';
import { lire as lireReglages } from '../js/core/reglages.js';
import { App } from '../js/app.js';
import { creerDemo } from './support/demo.js';

const reglages = o => ({ ...lireReglages(''), ...o });

test('vues : ce qui est personnel (« Je suis… », lignes repliées) n\'est pas partagé ; la lecture tolère un texte abîmé', () => {
  const v = ajouterVue([], '  Retards ', reglages({ tri: 'echeance', moi: 3, replies: ['1'] }));
  assert.equal(v[0].nom, 'Retards');
  assert.equal(v[0].reglages.tri, 'echeance');
  assert.ok(!('moi' in v[0].reglages) && !('replies' in v[0].reglages));
  assert.deepEqual(lireVues('pas du JSON'), []);
  assert.deepEqual(lireVues('{"a":1}'), []);
  assert.deepEqual(lireVues('[{"reglages":{}},{"nom":"A","reglages":{"vue":"inconnue"}}]').map(x => [x.nom, x.reglages.vue]), [['A', 'tableau']]);
  assert.deepEqual(lireVues(ecrireVues(v)), v);
});

test('vues : un même nom remplace à sa place, retirer enlève, la vue courante se reconnaît à ses réglages', () => {
  let v = ajouterVue(ajouterVue([], 'A', reglages({ tri: 'echeance' })), 'B', reglages({ vue: 'kanban' }));
  v = ajouterVue(v, 'A', reglages({ tri: 'priorite' }));
  assert.deepEqual(v.map(x => x.nom), ['A', 'B']);
  assert.equal(vueCourante(v, reglages({ tri: 'priorite', moi: 1 })), 'A');
  assert.equal(vueCourante(v, reglages({ tri: 'manuel' })), null);
  assert.deepEqual(retirerVue(v, 'A').map(x => x.nom), ['B']);
  assert.equal(extraire(reglages()).vue, 'tableau');
});

async function appEnregistree() {
  const port = creerDemo();
  const app = new App(port, { document: `vues${Math.random()}`, lien: { hosted: false, onIdentity: () => () => {}, identity: () => null } });
  await app.init();
  await app.ouvrir('Taches', app.miseEnPlace.mapping, null);
  assert.equal(await app.enregistrerProjet('Site'), true);
  return { app, port };
}

test('vues côté app : la colonne naît au premier enregistrement, la vue s\'applique, Annuler et Rétablir marchent', async () => {
  const { app } = await appEnregistree();
  assert.equal(app.vues.colonneExiste, false);
  app.regler({ tri: 'echeance', regroupement: 'statut' });
  assert.equal(await app.vues.enregistrer('Par statut', 'ok'), true);
  assert.equal(app.vues.colonneExiste, true);
  assert.deepEqual(app.vues.liste.map(v => v.nom), ['Par statut']);
  assert.equal(app.vues.courante, 'Par statut');
  app.regler({ tri: 'manuel', regroupement: 'aucun' });
  app.vues.appliquer('Par statut');
  assert.deepEqual([app.reglages.tri, app.reglages.regroupement], ['echeance', 'statut']);
  assert.equal(await app.annuler(), true);
  assert.deepEqual(app.vues.liste, []);
  assert.equal(await app.retablir(), true);
  assert.equal(await app.vues.retirer('Par statut', 'retirée'), true);
  assert.deepEqual(app.vues.liste, []);
  assert.equal(await app.annuler(), true);
  assert.equal(app.vues.liste.length, 1);
});

test('vues côté app : la vue ajoutée par une autre personne n\'est pas écrasée ; pas plus de vingt', async () => {
  const { app, port } = await appEnregistree();
  await app.vues.enregistrer('Mienne', 'ok');
  const autre = ajouterVue(app.vues.liste, 'Autre', reglages({ vue: 'kanban' }));
  await port.appliquer([['UpdateRecord', 'Tuesday_Projects', app.projet.id, { Views: ecrireVues(autre) }]]);
  await app.vues.enregistrer('Seconde', 'ok');
  assert.deepEqual(app.vues.liste.map(v => v.nom), ['Mienne', 'Autre', 'Seconde']);
  for (let i = app.vues.liste.length; i < MAX_VUES; i += 1) await app.vues.enregistrer(`V${i}`, 'ok');
  assert.equal(await app.vues.enregistrer('De trop', 'ok'), false);
  assert.equal(app.vues.liste.length, MAX_VUES);
});

test('vues côté app : sans projet gardé, ni liste ni écriture', async () => {
  const app = new App(creerDemo(), { document: 'vues-sans', lien: { hosted: false, onIdentity: () => () => {}, identity: () => null } });
  await app.init();
  await app.ouvrir('Taches', app.miseEnPlace.mapping, null);
  assert.deepEqual(app.vues.liste, []);
  assert.equal(await app.vues.enregistrer('x', 'ok'), false);
});
