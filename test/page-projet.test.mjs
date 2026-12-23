// « Cette page s'ouvre sur ce projet » : un réglage de la vue (tuesday_project), posé sur un seul geste, qui l'emporte à l'ouverture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { App } from '../js/app.js';
import { CLE_PROJET_PAGE } from '../js/core/projet.js';
import { creerDemo } from './support/demo.js';

const seul = { hosted: false, onIdentity: () => () => {}, identity: () => null };

test('gfs.json dit le rôle de chaque table avec la même phrase que les fenêtres d\'accord (contrats de GFS, 6.4 point 51)', async () => {
  const { TEXTES } = await import('../js/textes.js');
  const gfs = JSON.parse(readFileSync(new URL('../gfs.json', import.meta.url)));
  assert.deepEqual(Object.keys(gfs.tables.roles).sort(), ['Tuesday_Comments', 'Tuesday_Links', 'Tuesday_Projects']);
  for (const [table, role] of Object.entries(gfs.tables.roles)) assert.deepEqual(TEXTES[`tables.role.${table}`], role, table);
});

test('page : le projet fixé est rouvert, même s\'il n\'est pas le premier ; le retirer n\'écrit rien d\'autre', async () => {
  const port = creerDemo();
  const app = new App(port, { document: `pg${Math.random()}`, lien: seul });
  await app.init();
  assert.equal(await app.fixerProjetSurPage(), false, 'sans projet gardé');
  await app.ouvrir('Taches', app.miseEnPlace.mapping, null);
  await app.enregistrerProjet('Un');
  await app.enregistrerProjet('Deux');
  const deux = app.projet.id;
  assert.equal(await port.lireOption(CLE_PROJET_PAGE), null, 'garder un projet ne touche pas la vue');
  assert.equal(await app.fixerProjetSurPage(), true);
  assert.equal(await port.lireOption(CLE_PROJET_PAGE), deux);
  const relu = new App(port, { document: `pg${Math.random()}`, lien: seul });
  await relu.init();
  assert.equal(relu.projet.id, deux);
  await relu.fixerProjetSurPage();
  assert.equal(await port.lireOption(CLE_PROJET_PAGE), null);
});

test('page : la clé est déclarée au manifeste, avec le préfixe de l\'app', () => {
  const gfs = JSON.parse(readFileSync(new URL('../gfs.json', import.meta.url)));
  assert.deepEqual(gfs.reglages, [CLE_PROJET_PAGE]);
  assert.ok(CLE_PROJET_PAGE.startsWith('tuesday_'));
});
