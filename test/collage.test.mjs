// Coller des lignes d'un tableur : titre, statut, échéance ; ce qui n'est pas reconnu est laissé de côté et compté.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lignesDepuisCollage, dateDepuisTexte, MAX_LIGNES } from '../js/core/collage.js';

const STATUTS = ['À faire', 'En cours', 'Terminé'];

test('les dates : jour français ou ISO, rien d\'autre', () => {
  assert.equal(dateDepuisTexte('24/12/2026'), '2026-12-24');
  assert.equal(dateDepuisTexte('4/1/26'), '2026-01-04');
  assert.equal(dateDepuisTexte('24.12.2026'), '2026-12-24');
  assert.equal(dateDepuisTexte('2026-12-24'), '2026-12-24');
  for (const mauvais of ['31/02/2026', '12/24/2026', 'demain', '', null, '2026-13-01']) assert.equal(dateDepuisTexte(mauvais), null, String(mauvais));
});

test('un collage de tableur : une tâche par ligne, statut reconnu sans tenir compte des accents ni de la casse, date lue', () => {
  const r = lignesDepuisCollage('Maquettes\ta faire\t24/12/2026\nRecette\tEN COURS\t2027-01-05\r\nLivraison\n', { statuts: STATUTS });
  assert.deepEqual(r.lignes, [{ titre: 'Maquettes', statut: 'À faire', echeance: '2026-12-24' }, { titre: 'Recette', statut: 'En cours', echeance: '2027-01-05' }, { titre: 'Livraison' }]);
  assert.equal(r.ignorees, 0); assert.equal(r.tronque, false);
});

test('un statut inconnu et une date illisible sont laissés de côté et comptés ; la tâche est gardée', () => {
  const r = lignesDepuisCollage('A\tPresque\t31/02/2026\nB', { statuts: STATUTS });
  assert.deepEqual(r.lignes, [{ titre: 'A' }, { titre: 'B' }]);
  assert.equal(r.ignorees, 2);
});

test('une ligne seule n\'est pas un collage de tableur ; les lignes vides et sans titre sont écartées', () => {
  assert.deepEqual(lignesDepuisCollage('Une seule ligne\n', { statuts: STATUTS }).lignes, []);
  assert.deepEqual(lignesDepuisCollage('', {}).lignes, []);
  const r = lignesDepuisCollage('\n\nA\n\t\tB\n\nC\n', { statuts: [] });
  assert.deepEqual(r.lignes.map(l => l.titre), ['A', 'C']);
  assert.equal(r.ignorees, 1, 'une ligne sans titre est comptée comme ignorée');
});

test('guillemets de tableur retirés ; titre trop long coupé ; au plus 500 lignes', () => {
  assert.equal(lignesDepuisCollage('"Dire ""bonjour"""\nB', {}).lignes[0].titre, 'Dire "bonjour"');
  assert.equal(lignesDepuisCollage(`${'x'.repeat(900)}\nB`, {}).lignes[0].titre.length, 500);
  const gros = lignesDepuisCollage(Array.from({ length: MAX_LIGNES + 20 }, (_, i) => `T${i}`).join('\n'), {});
  assert.equal(gros.lignes.length, MAX_LIGNES); assert.equal(gros.tronque, true);
});
