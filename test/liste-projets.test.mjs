// La liste des projets : rangée par dossier, cherchable (200 à 400 projets existent sur le forum).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listeProjets, filtrerEntrees } from '../js/core/liste-projets.js';

const projets = [{ nom: 'Zoé', source: 'Z', dossier: '' }, { nom: 'Site web', source: 'S', dossier: 'Communication' }, { nom: 'Audit', source: 'A', dossier: 'Communication' }, { nom: '', source: 'Budget', dossier: 'Finances' }];

test('projets : par dossier puis par nom ; sans dossier, à plat', () => {
  assert.deepEqual(listeProjets(projets).map(x => x.titre ?? x.projet.source), ['Z', 'Communication', 'A', 'S', 'Finances', 'Budget']);
  assert.deepEqual(listeProjets([projets[0]]).map(x => x.titre ?? x.projet.source), ['Z']);
});

test('projets : recherche sans accents ni ordre, les titres vides s\'effacent, les actions restent', () => {
  const items = [{ titre: 'Projets', fixe: true }, ...listeProjets(projets), { label: 'Autre table' }];
  const noms = q => filtrerEntrees(items, q).map(x => x.titre ?? x.projet?.source ?? x.label);
  assert.deepEqual(noms('web site'), ['Projets', 'Communication', 'S', 'Autre table']);
  assert.deepEqual(noms('zoe'), ['Projets', 'Z', 'Autre table']);
  assert.deepEqual(noms('finances'), ['Projets', 'Finances', 'Budget', 'Autre table']);
  assert.equal(filtrerEntrees(items, '  '), items);
});
