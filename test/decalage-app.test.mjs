// Décaler les suivantes côté app : une seule demande, un seul Annuler, grisé avec sa raison, rien d'écrit pour une tâche terminée.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { App } from '../js/app.js';
import { creerDemo } from './support/demo.js';
import { ajouterJours, aujourdhui } from '../js/core/dates.js';

const MAINT = () => new Date(2026, 10, 2, 14, 30);
const AUJ = aujourdhui(MAINT());
const jour = n => ajouterJours(AUJ, n);
const secondes = iso => Date.parse(`${iso}T00:00:00Z`) / 1000;
const lienSeul = { hosted: false, onIdentity: () => () => {}, identity: () => null };
async function ouverte() {
  const app = new App(creerDemo({ maintenant: MAINT() }), { document: `decalage${Math.random()}`, maintenant: MAINT, lien: lienSeul });
  await app.init();
  await app.ouvrir('Taches', app.miseEnPlace.mapping, null);
  return app;
}
const ligne = (app, id) => app.port._etat.donnees.Taches.find(l => l.id === id);

test('décaler les suivantes de la tâche 2 : 6 (qui attend la fin de 3), puis 9 glissent en chaîne, en une seule demande', async () => {
  const app = await ouverte();
  const appels = [];
  const appliquer = app.port.appliquer.bind(app.port);
  app.port.appliquer = actions => { appels.push(actions); return appliquer(actions); };
  assert.equal(app.raisonDecaler(2), null);
  assert.equal(await app.decalerSuivantes(2, 'Tâches suivantes décalées'), true);
  assert.equal(appels.length, 1, 'une seule demande à Grist');
  assert.equal(appels[0].length, 2);
  assert.deepEqual([ligne(app, 3).Debut, ligne(app, 3).Echeance], [secondes(jour(-4)), secondes(jour(2))], '3 ne bouge pas : son prédécesseur 2 est terminé');
  assert.deepEqual([ligne(app, 6).Debut, ligne(app, 6).Echeance], [secondes(jour(3)), secondes(jour(17))]);
  assert.deepEqual([ligne(app, 9).Debut, ligne(app, 9).Echeance], [secondes(jour(18)), secondes(jour(19))]);
  assert.equal(app.raisonDecaler(2), 'dep.dejaEnOrdre', 'après le geste, tout est en ordre');
});

test('un seul Annuler remet les tâches ; Rétablir les décale encore', async () => {
  const app = await ouverte();
  const avant = JSON.stringify(app.port._etat.donnees.Taches);
  await app.decalerSuivantes(2, 'Tâches suivantes décalées');
  const apres = JSON.stringify(app.port._etat.donnees.Taches);
  assert.notEqual(avant, apres);
  await app.annuler();
  assert.equal(JSON.stringify(app.port._etat.donnees.Taches), avant);
  await app.retablir();
  assert.equal(JSON.stringify(app.port._etat.donnees.Taches), apres);
});

test('grisé avec sa raison : sans suivante, déjà en ordre, lecture seule, colonnes de dates non reliées ; le geste grisé n\'écrit rien', async () => {
  const app = await ouverte();
  assert.equal(app.raisonDecaler(12), 'dep.aucuneSuivante');
  await app.decalerSuivantes(2, 'x');
  assert.equal(app.raisonDecaler(2), 'dep.dejaEnOrdre');
  const avant = JSON.stringify(app.port._etat.donnees.Taches);
  assert.equal(await app.decalerSuivantes(12, 'x'), false);
  assert.equal(JSON.stringify(app.port._etat.donnees.Taches), avant);
  app.port.lectureSeule = true;
  assert.equal(app.raisonDecaler(2), 'refus.lectureSeule');
  app.port.lectureSeule = false;
  app.mapping = { ...app.mapping, debut: null, echeance: null };
  assert.equal(app.raisonDecaler(2), 'dep.sansDates');
});
