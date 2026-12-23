// Le point d'équipe côté app : une page en lecture, qui ne se montre que s'il y a des tâches, qui n'écrit rien, qui se règle par une date.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { App } from '../js/app.js';
import { creerDemo } from './support/demo.js';

const MAINT = () => new Date(2026, 10, 2, 14, 30);
const lienSeul = { hosted: false, onIdentity: () => () => {}, identity: () => null };
async function ouverte(variante = null) {
  const app = new App(creerDemo({ maintenant: MAINT(), variante }), { document: `point${Math.random()}`, maintenant: MAINT, lien: lienSeul });
  await app.init();
  if (!variante) await app.ouvrir('Taches', app.miseEnPlace.mapping, null);
  return app;
}

test('grisé avec sa raison sans tâche (aperçu, document vide) ; il s\'ouvre sinon', async () => {
  const vide = await ouverte('vide');
  assert.equal(vide.raisonPoint, 'point.aucuneTache');
  assert.equal(vide.ouvrirPoint(), false);
  assert.equal(vide.ecran, 'projet');
  const app = await ouverte();
  assert.equal(app.raisonPoint, null);
  assert.equal(app.ouvrirPoint(), true);
  assert.equal(app.ecran, 'point');
});

test('le point du projet de démonstration : un retard, des tâches à venir, rien d\'écrit', async () => {
  const app = await ouverte();
  const avant = JSON.stringify([app.port._etat.donnees, app.port._etat.projets]);
  app.ouvrirPoint();
  const p = app.lePoint;
  assert.ok(p.enRetard.length >= 1);
  assert.ok(p.aVenir.length >= 3);
  assert.deepEqual(p.sansResponsable.map(x => x.titre), ['Préparer la démonstration']);
  app.fermerEcran();
  assert.equal(app.ecran, 'projet');
  assert.equal(JSON.stringify([app.port._etat.donnees, app.port._etat.projets]), avant);
  assert.equal(app.historique.peutAnnuler, false);
});

test('la date « terminé depuis le » se règle ; une date invalide revient à sept jours', async () => {
  const app = await ouverte();
  assert.equal(app.depuisPoint, '2026-10-26');
  app.poserDepuisPoint('2026-10-01');
  assert.equal(app.lePoint.depuis, '2026-10-01');
  assert.ok(app.lePoint.termine.length >= app.lePoint.termine.filter(x => x.fin >= '2026-10-26').length);
  app.poserDepuisPoint('');
  assert.equal(app.depuisPoint, '2026-10-26');
});

test('changer de projet referme le point ; un changement venu d\'ailleurs le met à jour', async () => {
  const app = await ouverte();
  app.ouvrirPoint();
  const avant = app.lePoint.chiffres.enRetard;
  app.port._exterieur([['UpdateRecord', 'Taches', 11, { Statut: 'Terminé' }]]);
  await new Promise(r => setTimeout(r, 20));
  assert.equal(app.lePoint.chiffres.enRetard, avant - 1);
  await app.ouvrir('Taches', app.mapping, null);
  assert.equal(app.ecran, 'projet');
});
