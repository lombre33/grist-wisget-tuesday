// Le point d'équipe : retard, terminé depuis une date, à venir sur 14 jours, bloquées, sans responsable ; le texte qu'on colle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { point, enTexte } from '../js/core/point.js';

const AUJ = '2026-11-02';
const t = (id, fin, extra = {}) => ({ id, pos: id, titre: `T${id}`, fin, termine: false, responsables: [{ id: 1, label: 'A' }], bloqueePar: [], ...extra });

test('chaque tâche va dans sa rubrique : retard, terminé depuis la date, à venir sur quatorze jours', () => {
  const p = point([
    t(1, '2026-10-30'), t(2, '2026-10-28', { termine: true }), t(3, '2026-10-20', { termine: true }), t(4, '2026-11-02'), t(5, '2026-11-15'), t(6, '2026-11-16'), t(7, null),
  ], AUJ);
  assert.equal(p.depuis, '2026-10-26');
  assert.deepEqual(p.enRetard.map(x => x.id), [1]);
  assert.deepEqual(p.termine.map(x => x.id), [2], 'terminé avec une échéance depuis la date choisie ; la 3 est plus ancienne');
  assert.deepEqual(p.aVenir.map(x => x.id), [4, 5], 'aujourd\'hui compris, quatorze jours en tout (le 15, pas le 16)');
  assert.deepEqual(p.chiffres, { total: 7, faites: 2, ouvertes: 5, enRetard: 1 });
});

test('la date « depuis » se choisit ; une tâche terminée n\'est jamais en retard ni à venir', () => {
  const p = point([t(1, '2026-10-20', { termine: true }), t(2, '2026-11-03', { termine: true })], AUJ, { depuis: '2026-10-01' });
  assert.deepEqual(p.termine.map(x => x.id), [1], 'la 2 a une échéance à venir : pas « terminée depuis »');
  assert.deepEqual(p.enRetard, []); assert.deepEqual(p.aVenir, []);
});

test('bloquées et sans responsable : seulement les tâches ouvertes', () => {
  const p = point([t(1, '2026-11-05', { bloqueePar: [9] }), t(2, '2026-11-05', { responsables: [] }), t(3, null, { responsables: [], termine: true }), t(4, null, { bloqueePar: [9], termine: true })], AUJ);
  assert.deepEqual(p.bloquees.map(x => x.id), [1]);
  assert.deepEqual(p.sansResponsable.map(x => x.id), [2]);
});

test('le texte à coller : un titre, les chiffres, cinq rubriques ; une rubrique vide le dit', () => {
  const p = point([t(1, '2026-10-30')], AUJ);
  const libelles = { chiffres: '1 tâche, 0 terminée', enRetard: 'En retard', termine: 'Terminé', aVenir: 'À venir', bloquees: 'Bloquées', sansResponsable: 'Sans responsable', rien: 'Rien' };
  const texte = enTexte(p, { titre: 'Point du 02/11', libelles, ligne: x => x.titre });
  assert.equal(texte.split('\n')[0], '# Point du 02/11');
  assert.match(texte, /## En retard \(1\)\n- T1\n/);
  assert.match(texte, /## Terminé \(0\)\n- Rien\n/);
  assert.equal((texte.match(/^## /gm) ?? []).length, 5);
  assert.ok(texte.endsWith('\n'));
});
