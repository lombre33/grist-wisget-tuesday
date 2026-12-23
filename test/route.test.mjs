// Feuille de route : phases (groupes) par date de début, jalons de type ou d'un seul jour, comptes seulement, rien d'écrit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { feuilleDeRoute, estJalonDeRoute } from '../js/core/route.js';
import { App } from '../js/app.js';
import { creerDemo } from './support/demo.js';

const tache = (id, o = {}) => ({ id, pos: id, groupe: '', sens: null, termine: false, debut: null, fin: null, debutEff: null, finEff: null, ...o });
const datee = (id, debut, fin, o = {}) => tache(id, { debut, fin, debutEff: debut ?? fin, finEff: fin ?? debut, ...o });

test('feuille de route : un jalon est une ligne de type jalon ou un jour unique, jamais une simple échéance', () => {
  assert.equal(estJalonDeRoute(datee(1, '2026-01-02', '2026-01-02')), true);
  assert.equal(estJalonDeRoute(datee(2, null, '2026-01-02')), false);
  assert.equal(estJalonDeRoute(datee(3, null, '2026-01-02', { sens: 'jalon' })), true);
  assert.equal(estJalonDeRoute(datee(4, '2026-01-01', '2026-01-02')), false);
  assert.equal(estJalonDeRoute(tache(5, { sens: 'jalon' })), false);
});

test('feuille de route : phases par début, sans date à la fin ; dates de la phase, comptes et jalons triés', () => {
  const r = feuilleDeRoute([
    tache(1, { groupe: 'Plus tard' }),
    datee(2, '2026-03-01', '2026-03-10', { groupe: 'B', termine: true }),
    datee(3, null, '2026-02-20', { groupe: 'A', sens: 'jalon' }),
    datee(4, '2026-01-05', '2026-02-01', { groupe: 'A' }),
    datee(5, null, '2026-01-15', { groupe: 'A', sens: 'jalon' }),
  ]);
  assert.deepEqual(r.map(p => p.nom), ['A', 'B', 'Plus tard']);
  assert.deepEqual([r[0].debut, r[0].fin, r[0].total, r[0].faites], ['2026-01-05', '2026-02-20', 3, 0]);
  assert.deepEqual(r[0].jalons.map(t => t.id), [5, 3]);
  assert.equal(r[1].faites, 1);
  assert.equal(r[2].debut, null);
});

const lien = { hosted: false, onIdentity: () => () => {}, identity: () => null };

test('feuille de route côté app : la page s\'ouvre en lecture, sans rien écrire ; grisée sans tâche', async () => {
  const port = creerDemo();
  const app = new App(port, { document: 'route', lien });
  await app.init();
  await app.ouvrir('Taches', app.miseEnPlace.mapping, null);
  let ecritures = 0;
  const appliquer = port.appliquer.bind(port);
  port.appliquer = (...a) => { ecritures += 1; return appliquer(...a); };
  assert.equal(app.raisonRoute, null);
  assert.equal(app.ouvrirRoute(), true);
  assert.equal(app.ecran, 'route');
  assert.equal(app.laRoute.reduce((n, p) => n + p.total, 0), app.taches.length);
  await app.surChangementExterieur();
  assert.equal(app.ecran, 'route');
  app.fermerEcran();
  assert.equal(app.ecran, 'projet');
  assert.equal(ecritures, 0);

  const vide = new App(creerDemo({ variante: 'vide' }), { document: 'route-vide', lien });
  await vide.init();
  assert.equal(vide.raisonRoute, 'point.aucuneTache');
  assert.equal(vide.ouvrirRoute(), false);
  assert.equal(vide.ecran, 'projet');
});
