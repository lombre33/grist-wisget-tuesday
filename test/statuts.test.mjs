// « + Statut » depuis le kanban (cahier V2) : un choix de plus dans la colonne, les couleurs et le reste gardés, annulable.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avecNouveauChoix } from '../js/core/statuts.js';
import { App } from '../js/app.js';
import { creerDemo } from './support/demo.js';

test('statuts : le choix s\'ajoute à la fin sans rien perdre ; vide et doublon sont refusés', () => {
  const brut = JSON.stringify({ choices: ['À faire'], choiceOptions: { 'À faire': { fillColor: '#fff' } }, alignment: 'left' });
  const { apres } = avecNouveauChoix(brut, '  En attente ');
  assert.deepEqual(JSON.parse(apres), { choices: ['À faire', 'En attente'], choiceOptions: { 'À faire': { fillColor: '#fff' } }, alignment: 'left' });
  assert.equal(avecNouveauChoix(brut, 'a faire').raison, 'existe');
  assert.equal(avecNouveauChoix(brut, '  ').raison, 'vide');
  assert.deepEqual(JSON.parse(avecNouveauChoix('', 'A').apres), { choices: ['A'] });
});

test('statuts côté app : la colonne du kanban apparaît, Annuler la retire, Rétablir la remet', async () => {
  const app = new App(creerDemo(), { document: `st${Math.random()}`, lien: { hosted: false, onIdentity: () => () => {}, identity: () => null } });
  await app.init();
  await app.ouvrir('Taches', app.miseEnPlace.mapping, null);
  const noms = () => app.choix('statut').map(c => c.valeur);
  assert.equal(await app.ajouterStatut('En attente', 'ok'), true);
  assert.equal(noms().at(-1), 'En attente');
  assert.ok(app.choix('statut')[1].fond, 'les couleurs restent');
  assert.equal(await app.ajouterStatut('En attente', 'ok'), false);
  assert.equal(await app.annuler(), true);
  assert.ok(!noms().includes('En attente'));
  assert.equal(await app.retablir(), true);
  assert.ok(noms().includes('En attente'));
});
