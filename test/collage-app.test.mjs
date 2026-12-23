// Plusieurs tâches d'un coup côté app : une demande, un Annuler, l'ordre en fin de liste, le contexte du groupe, rien en lecture seule.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { App } from '../js/app.js';
import { creerDemo } from './support/demo.js';

const MAINT = () => new Date(2026, 10, 2, 14, 30);
const lienSeul = { hosted: false, onIdentity: () => () => {}, identity: () => null };
async function ouverte() {
  const app = new App(creerDemo({ maintenant: MAINT() }), { document: `collage${Math.random()}`, maintenant: MAINT, lien: lienSeul });
  await app.init();
  await app.ouvrir('Taches', app.miseEnPlace.mapping, null);
  return app;
}

test('trois tâches collées : une seule demande, trois lignes, statut et échéance écrits, ordre en fin de liste', async () => {
  const app = await ouverte();
  const appels = [];
  const appliquer = app.port.appliquer.bind(app.port);
  app.port.appliquer = a => { appels.push(a); return appliquer(a); };
  const avant = app.taches.length;
  const ids = await app.ajouterLot([{ titre: 'A', statut: 'En cours', echeance: '2026-12-24' }, { titre: 'B' }, { titre: 'C', statut: 'Terminé' }], '3 tâches ajoutées');
  assert.equal(appels.length, 1); assert.equal(appels[0].length, 3);
  assert.equal(ids.length, 3);
  assert.equal(app.taches.length, avant + 3);
  const [a, b, c] = ids.map(id => app.tache(id));
  assert.deepEqual([a.titre, a.statut, a.fin], ['A', 'En cours', '2026-12-24']);
  assert.deepEqual([b.titre, c.statut], ['B', 'Terminé']);
  assert.ok(a.ordre < b.ordre && b.ordre < c.ordre, 'les rangs croissent dans l\'ordre du collage');
  assert.ok(ids.every(id => app.suivi.marque(id) === null), 'ce que j\'écris n\'est pas nouveau pour moi');
});

test('un seul Annuler retire les trois ; Rétablir les remet avec les mêmes identifiants', async () => {
  const app = await ouverte();
  const avant = app.taches.length;
  const ids = await app.ajouterLot([{ titre: 'A' }, { titre: 'B' }], '2 tâches');
  await app.annuler();
  assert.equal(app.taches.length, avant);
  await app.retablir();
  assert.equal(app.taches.length, avant + 2);
  assert.deepEqual(ids.map(id => app.tache(id)?.titre), ['A', 'B']);
});

test('le contexte du groupe est partagé (ici un statut), la ligne garde sa valeur propre', async () => {
  const app = await ouverte();
  const ids = await app.ajouterLot([{ titre: 'A' }, { titre: 'B', statut: 'Terminé' }], 'x', { statut: 'En revue' });
  assert.deepEqual(ids.map(id => app.tache(id).statut), ['En revue', 'Terminé']);
});

test('lecture seule : rien n\'est écrit ; une liste vide non plus', async () => {
  const app = await ouverte();
  const avant = JSON.stringify(app.port._etat.donnees.Taches);
  assert.equal(await app.ajouterLot([], 'x'), null);
  app.port.lectureSeule = true;
  assert.equal(await app.ajouterLot([{ titre: 'A' }], 'x'), null);
  assert.equal(JSON.stringify(app.port._etat.donnees.Taches), avant);
});

test('une colonne non reliée refuse proprement : rien n\'est écrit', async () => {
  const app = await ouverte();
  const avant = JSON.stringify(app.port._etat.donnees.Taches);
  assert.equal(await app.ajouterLot([{ titre: 'A', couleur: 'rouge' }], 'x'), null);
  assert.equal(JSON.stringify(app.port._etat.donnees.Taches), avant);
});
