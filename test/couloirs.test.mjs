// Couloirs du kanban et champs affichés : une rangée par personne, priorité ou groupe ; déposer ailleurs change ce champ sans perdre les autres responsables.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changementCouloir } from '../js/core/couloirs.js';
import { couloirsKanban } from '../js/core/vue.js';
import { lire, ecrire, PAR_DEFAUT } from '../js/core/reglages.js';
import { extraire } from '../js/core/vues-partagees.js';

const lane = (cle, sans = false) => ({ cle, label: String(cle), sans });
const tache = (id, o = {}) => ({ id, pos: id, statut: 'A', priorite: '', groupe: '', responsables: [], ordre: id, finEff: null, ...o });

test('couloirs : changer de couloir écrit le champ du regroupement, rien s\'il est à formule ou inconnu', () => {
  const t = tache(1, { responsables: [{ id: 2 }, { id: 3 }] });
  assert.deepEqual(changementCouloir(t, 'priorite', lane('Basse'), lane('Haute'), { type: 'Choice' }), { priorite: 'Haute' });
  assert.deepEqual(changementCouloir(t, 'priorite', lane('Basse'), lane('', true), { type: 'Choice' }), { priorite: '' });
  assert.deepEqual(changementCouloir(t, 'responsable', lane(2), lane(5), { type: 'RefList:E' }), { responsable: [3, 5] });
  assert.deepEqual(changementCouloir(t, 'responsable', lane(2), lane('', true), { type: 'RefList:E' }), { responsable: [3] });
  assert.deepEqual(changementCouloir(t, 'responsable', lane(2), lane(5), { type: 'Ref:E' }), { responsable: 5 });
  assert.deepEqual(changementCouloir(t, 'responsable', lane(2), lane('', true), { type: 'Ref:E' }), { responsable: 0 });
  assert.deepEqual(changementCouloir(tache(1, { responsables: [{ id: 'Ana' }] }), 'responsable', lane('Ana'), lane('Bo'), { type: 'Text' }), { responsable: 'Bo' });
  assert.deepEqual(changementCouloir(t, 'groupe', lane('x'), lane('Deux'), { type: 'Ref:P' }, new Map([[9, 'Deux']])), { groupe: 9 });
  assert.equal(changementCouloir(t, 'groupe', lane('x'), lane('Trois'), { type: 'Ref:P' }, new Map([[9, 'Deux']])), null);
  assert.equal(changementCouloir(t, 'priorite', lane('a'), lane('b'), { type: 'Choice', formule: true }), null);
  assert.equal(changementCouloir(t, 'priorite', lane('a'), lane('a'), { type: 'Choice' }), null);
});

test('couloirs : une rangée par priorité, les mêmes colonnes partout, rien sans regroupement', () => {
  const taches = [tache(1, { priorite: 'H' }), tache(2, { priorite: 'B', statut: 'B' }), tache(3)];
  const choix = { statut: [{ valeur: 'A' }, { valeur: 'B' }], priorite: [{ valeur: 'H' }, { valeur: 'B' }] };
  const reglages = { ...PAR_DEFAUT, regroupement: 'priorite' };
  const c = couloirsKanban({ taches, reglages, choix, sans: { priorite: 'Sans' } });
  assert.deepEqual(c.map(x => [x.label, x.nombre]), [['H', 1], ['B', 1], ['Sans', 1]]);
  assert.ok(c.every(x => x.colonnes.map(k => k.cle).join() === 'A,B'));
  assert.deepEqual(c[1].colonnes[1].taches.map(x => x.id), [2]);
  assert.equal(couloirsKanban({ taches, reglages: PAR_DEFAUT, choix }), null);
});

test('champs affichés : gardés avec les réglages et les vues de l\'équipe, les inconnus sont écartés', () => {
  assert.deepEqual(lire(ecrire({ ...PAR_DEFAUT, masques: ['statut', 'nimporte'] })).masques, ['statut']);
  assert.deepEqual(extraire({ ...PAR_DEFAUT, masques: ['priorite'] }).masques, ['priorite']);
});
