// Type de ligne (tâche, jalon, décision, risque) : lu sur une colonne Choix existante, jamais créée ni enregistrée ; jalon sur son échéance ; filtre ; écriture depuis la fiche.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colonneType, sensDe } from '../js/core/type-ligne.js';
import { filtrer, FILTRES_VIDES, filtresActifs } from '../js/core/regroupement.js';
import { lire as lireReglages } from '../js/core/reglages.js';
import { versLigne } from '../js/core/projet.js';
import { App } from '../js/app.js';
import { creerDemo } from './support/demo.js';

const col = (id, choix, o = {}) => ({ id, libelle: id, type: 'Choice', choix: choix.map(valeur => ({ valeur })), ...o });

test('type de ligne : le sens d\'un choix, en français et en anglais ; le reste est une tâche ordinaire', () => {
  assert.deepEqual(['Jalon', 'milestones', 'Décision', 'decision', 'Risque', 'Risk', 'Tâche', '', 'Jalonnement'].map(sensDe),
    ['jalon', 'jalon', 'decision', 'decision', 'risque', 'risque', null, null, null]);
});

test('type de ligne : il faut le nom « Type » ou « Nature » ET un choix parlant ; une colonne déjà reliée n\'est pas reprise', () => {
  assert.equal(colonneType([col('Type', ['Tâche', 'Jalon'])], {}), 'Type');
  assert.equal(colonneType([col('Nature', ['Risque'])], {}), 'Nature');
  assert.equal(colonneType([col('C2', ['Risque'], { libelle: 'Type de ligne' })], {}), 'C2');
  assert.equal(colonneType([col('Type', ['Interne', 'Externe'])], {}), null);
  assert.equal(colonneType([col('Categorie', ['Jalon'])], {}), null);
  assert.equal(colonneType([col('Type', ['Jalon'], { type: 'Text' })], {}), null);
  assert.equal(colonneType([col('Type', ['Jalon'])], { statut: 'Type' }), null);
});

test('type de ligne : le filtre par type s\'ajoute aux autres et se garde dans les réglages', () => {
  const t = (id, type) => ({ id, type, titre: '', description: '', statut: '', priorite: '', groupe: '', responsables: [], etiquettes: [] });
  const f = { ...FILTRES_VIDES, types: ['Risque'] };
  assert.deepEqual([...filtrer([t(1, 'Risque'), t(2, 'Tâche'), t(3, '')], f)], [1]);
  assert.equal(filtresActifs(f), true);
  assert.deepEqual(lireReglages(JSON.stringify({ filtres: { types: ['Jalon'] } })).filtres.types, ['Jalon']);
  assert.deepEqual(lireReglages('').filtres.types, []);
});

async function appAvecType() {
  const port = creerDemo({ maintenant: new Date(2026, 10, 2, 14, 30) });
  const widgetOptions = JSON.stringify({ choices: ['Tâche', 'Jalon', 'Décision', 'Risque'] });
  await port.appliquer([['AddColumn', 'Taches', 'Type', { type: 'Choice', widgetOptions }], ['UpdateRecord', 'Taches', 3, { Type: 'Jalon' }]]);
  const app = new App(port, { document: `type${Math.random()}`, maintenant: () => new Date(2026, 10, 2, 14, 30), lien: { hosted: false, onIdentity: () => () => {}, identity: () => null } });
  await app.init();
  await app.ouvrir('Taches', app.miseEnPlace.mapping, null);
  return { app, port };
}

test('type de ligne côté app : détecté sans être enregistré ; un jalon tient sur son échéance ; la fiche l\'écrit et Annuler le rend', async () => {
  const { app } = await appAvecType();
  assert.equal(app.mapping.type, 'Type');
  const jalon = app.tache(3);
  assert.deepEqual([jalon.sens, jalon.jalon, jalon.debutEff === jalon.finEff], ['jalon', true, true]);
  assert.equal(jalon.finEff, jalon.fin);
  assert.ok(!('ColType' in versLigne({ nom: 'x', source: 'Taches', mapping: app.mapping })), 'aucune colonne de plus dans Tuesday_Projects');
  assert.equal(await app.modifier(2, { type: 'Risque' }, 'Type changé'), true);
  assert.equal(app.tache(2).sens, 'risque');
  await app.annuler();
  assert.equal(app.tache(2).type, '');
});

test('type de ligne côté app : sans la colonne, aucun type et aucune écriture possible', async () => {
  const app = new App(creerDemo(), { document: 'sans-type', lien: { hosted: false, onIdentity: () => () => {}, identity: () => null } });
  await app.init();
  await app.ouvrir('Taches', app.miseEnPlace.mapping, null);
  assert.equal(app.mapping.type, null);
  assert.equal(app.tache(1).sens, null);
  assert.equal(await app.modifier(1, { type: 'Jalon' }, 'x'), false);
});
