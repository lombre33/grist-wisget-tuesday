// Dates prévues et temps passé : colonnes reconnues à leur nom, ajoutées à la table au seul accord, annulables tant qu'elles sont vides, écart affiché, « dates actuelles comme prévues ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detecterOptions, colonnesACreer, glissement, lotPrevisions } from '../js/core/options.js';
import { App } from '../js/app.js';
import { creerDemo } from './support/demo.js';

const c = (id, type, libelle = id) => ({ id, type, libelle });
const seul = { hosted: false, onIdentity: () => () => {}, identity: () => null };

test('options : reconnues par nom (accents et casse ignorés) et type, jamais sur une colonne déjà reliée', () => {
  const cols = [c('Fin', 'Date'), c('echeance_prevue', 'Date', 'Échéance prévue'), c('D', 'Date', 'DÉBUT PRÉVU'), c('h', 'Numeric', 'Temps passé (h)'), c('t', 'Text', 'Time spent')];
  assert.deepEqual(detecterOptions(cols, { echeance: 'Fin' }), { debutPrevu: 'D', echeancePrevue: 'echeance_prevue', tempsPasse: 'h' });
  assert.equal(detecterOptions(cols, { echeance: 'echeance_prevue' }).echeancePrevue, null);
  assert.equal(detecterOptions([c('Temps_passe', 'Text')], {}).tempsPasse, null);
});

test('options : on ne crée que ce qui manque, avec un identifiant libre, dans la langue demandée', () => {
  const plan = colonnesACreer(['prevu'], [c('Echeance_prevue', 'Text')], {}, 'fr');
  assert.deepEqual(plan.map(p => p.colId), ['Debut_prevu', 'Echeance_prevue2']);
  assert.deepEqual(plan.map(p => p.info.type), ['Date', 'Date']);
  assert.deepEqual(colonnesACreer(['temps'], [], {}, 'en').map(p => [p.colId, p.info.label]), [['Time_spent', 'Time spent (h)']]);
  assert.deepEqual(colonnesACreer(['temps'], [c('Temps_passe', 'Numeric')], {}, 'fr'), []);
});

test('options : l\'écart se compte en jours et « reprendre » n\'écrit que ce qui change, sans vider le prévu', () => {
  assert.equal(glissement('2026-03-01', '2026-03-06'), 5);
  assert.equal(glissement('2026-03-06', '2026-03-01'), -5);
  assert.equal(glissement(null, '2026-03-01'), null);
  const taches = [{ id: 1, debut: '2026-01-02', fin: '2026-01-05', debutPrevu: '2026-01-02', finPrevue: '2026-01-04' }, { id: 2, debut: null, fin: null, debutPrevu: '2026-01-02', finPrevue: null }];
  assert.deepEqual(lotPrevisions(taches, { debutPrevu: 'a', echeancePrevue: 'b' }), [{ id: 1, parRole: { echeancePrevue: '2026-01-05' } }]);
});

async function appReliee() {
  const port = creerDemo();
  const app = new App(port, { document: `opt${Math.random()}`, lien: seul });
  await app.init();
  await app.ouvrir('Taches', app.miseEnPlace.mapping, null);
  return { app, port };
}

test('options côté app : ajout à la table, reprise des dates, écart, Annuler puis Rétablir', async () => {
  const { app, port } = await appReliee();
  assert.equal(app.options.present('prevu'), false);
  assert.equal(await app.options.ajouter(['prevu', 'temps'], 'fr', 'ajoutées'), true);
  assert.deepEqual([app.mapping.debutPrevu, app.mapping.echeancePrevue, app.mapping.tempsPasse], ['Debut_prevu', 'Echeance_prevue', 'Temps_passe']);
  assert.equal(await app.annuler(), true);
  assert.equal(app.mapping.echeancePrevue, null);
  assert.ok(!app.colonnes.some(x => x.id === 'Temps_passe'));
  assert.equal(await app.retablir(), true);
  assert.equal(app.mapping.tempsPasse, 'Temps_passe');

  assert.equal(await app.options.reprendre(null, 'repris'), true);
  const t3 = app.tache(3);
  assert.equal(t3.finPrevue, t3.fin);
  assert.equal(t3.glisse, 0);
  assert.equal(await app.options.reprendre(null, 'repris'), false, 'rien à reprendre une seconde fois');
  const { ajouterJours } = await import('../js/core/dates.js');
  await app.modifier(3, { echeance: ajouterJours(t3.fin, 5) }, 'glisse');
  assert.equal(app.tache(3).glisse, 5);
  assert.equal(await app.modifier(3, { tempsPasse: 2.5 }, 'temps'), true);
  assert.equal(port.lire('Taches', 3).Temps_passe, 2.5);
});

test('options côté app : une colonne ajoutée puis remplie ne se retire plus par Annuler', async () => {
  const { app, port } = await appReliee();
  await app.options.ajouter(['temps'], 'fr', 'ajoutée');
  await port.appliquer([['UpdateRecord', 'Taches', 1, { Temps_passe: 3 }]]); // quelqu'un d'autre a saisi des heures
  await app.rafraichir();
  assert.equal(await app.annuler(), false);
  assert.equal(app.message.cle, 'msg.conflit');
  assert.ok(app.colonnes.some(x => x.id === 'Temps_passe'));
});

test('options côté app : rien ne s\'ajoute en lecture seule', async () => {
  const { app, port } = await appReliee();
  Object.defineProperty(port, 'lectureSeule', { value: true });
  assert.equal(await app.options.ajouter(['temps'], 'fr', 'x'), false);
  assert.ok(!app.colonnes.some(x => x.id === 'Temps_passe'));
});
