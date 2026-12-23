// S6 du cahier : une colonne ou la table renommée dans Grist est retrouvée ; une colonne supprimée est dite, sans perte du reste de la correspondance.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suivreStructure } from '../js/core/structure.js';
import { App } from '../js/app.js';
import { creerDemo } from './support/demo.js';

const table = (id, ref, cols) => ({ id, ref, colonnes: cols.map(([nom, r]) => ({ id: nom, ref: r })) });

test('structure : renommage suivi par le numéro de colonne et de table, suppression signalée', () => {
  const avant = { tables: { T: table('T', 1, [['Titre', 10], ['Statut', 11], ['Fin', 12]]) } };
  const apres = { tables: { Taches: table('Taches', 1, [['Titre', 10], ['Etat', 11]]) } };
  const r = suivreStructure(avant, apres, 'T', { titre: 'Titre', statut: 'Statut', echeance: 'Fin' });
  assert.deepEqual([r.source, r.tableRenommee, r.mapping.titre, r.mapping.statut, r.mapping.echeance], ['Taches', true, 'Titre', 'Etat', null]);
  assert.deepEqual(r.renommees, [{ role: 'statut', avant: 'Statut', apres: 'Etat' }]);
  assert.deepEqual(r.perdues, [{ role: 'echeance', avant: 'Fin' }]);
  assert.equal(suivreStructure(avant, { tables: {} }, 'T', {}).tablePerdue, true);
});

const seul = { hosted: false, onIdentity: () => () => {}, identity: () => null };
async function appEnregistree() {
  const port = creerDemo();
  const app = new App(port, { document: `str${Math.random()}`, lien: seul });
  await app.init();
  await app.ouvrir('Taches', app.miseEnPlace.mapping, null);
  await app.enregistrerProjet('Site');
  return { app, port };
}

test('structure côté app : « Statut » renommée dans Grist reste lue, et le projet se met à jour sur un geste', async () => {
  const { app, port } = await appEnregistree();
  const statut = app.tache(3).statut;
  assert.ok(statut);
  port.renommerColonne('Taches', 'Statut', 'Etat');
  await app.surChangementExterieur();
  assert.equal(app.mapping.statut, 'Etat');
  assert.equal(app.tache(3).statut, statut);
  assert.deepEqual(app.structure.aEnregistrer, ['statut']);
  assert.equal(await app.structure.enregistrer('ok'), true);
  assert.equal(app.projets[0].mapping.statut, 'Etat');
  assert.deepEqual(app.structure.aEnregistrer, []);
  assert.equal(await app.modifier(3, { statut: 'En cours' }, 'x'), true, 'on écrit dans la colonne renommée');
});

test('structure côté app : une colonne supprimée est signalée, les autres rôles gardés ; une colonne ajoutée dans Grist est vue', async () => {
  const { app, port } = await appEnregistree();
  await port.appliquer([['RemoveColumn', 'Taches', 'Echeance']]);
  await app.surChangementExterieur();
  assert.equal(app.mapping.echeance, null);
  assert.equal(app.mapping.debut, 'Debut');
  assert.deepEqual(app.structure.perdues, ['echeance']);
  await port.appliquer([['AddColumn', 'Taches', 'Temps_passe', { type: 'Numeric' }]]);
  await app.surChangementExterieur();
  assert.equal(app.mapping.tempsPasse, 'Temps_passe');
});
