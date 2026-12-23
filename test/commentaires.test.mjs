import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TABLE_COMMENTAIRES, COLONNES_COMMENTAIRES, LONGUEUR_MAX, commentaireDepuisLigne, commentairesDe, versLigneCommentaire, peutRetirer, nombreDe } from '../js/core/commentaires.js';

test('la table et ses colonnes : noms anglais, préfixe de la suite, une colonne par fait', () => {
  assert.equal(TABLE_COMMENTAIRES, 'Tuesday_Comments');
  assert.deepEqual(COLONNES_COMMENTAIRES.map(c => c[0]), ['Table', 'Row', 'Author', 'Email', 'Body', 'CreatedAt']);
  assert.equal(COLONNES_COMMENTAIRES.find(c => c[0] === 'CreatedAt')[1], 'DateTime:UTC');
});

test('une ligne complète devient un commentaire ; l\'adresse est en minuscules, les textes sont rognés', () => {
  assert.deepEqual(commentaireDepuisLigne({ id: 3, Table: 'Taches', Row: 7, Author: ' Léa ', Email: ' Lea@Exemple.TEST ', Body: ' Bien reçu\nmerci ', CreatedAt: 1700000000 }),
    { id: 3, table: 'Taches', ligne: 7, auteur: 'Léa', courriel: 'lea@exemple.test', corps: 'Bien reçu\nmerci', quand: 1700000000, genre: '' });
});

test('une ligne sans texte, sans tâche ou sans table n\'est pas un commentaire', () => {
  for (const mauvaise of [null, undefined, 'x', {}, { Table: 'T', Row: 1, Body: '   ' }, { Table: 'T', Row: 0, Body: 'a' }, { Table: 'T', Row: 1.5, Body: 'a' }, { Table: '', Row: 1, Body: 'a' }, { Table: 'T', Row: 1, Body: 12 }]) assert.equal(commentaireDepuisLigne(mauvaise), null);
});

test('un commentaire sans date se lit quand même (quand = null)', () => {
  assert.equal(commentaireDepuisLigne({ id: 1, Table: 'T', Row: 1, Body: 'a' }).quand, null);
  assert.equal(commentaireDepuisLigne({ id: 1, Table: 'T', Row: 1, Body: 'a', CreatedAt: 'hier' }).quand, null);
});

test('commentairesDe : ceux de la tâche, du plus ancien au plus récent, puis dans l\'ordre d\'écriture', () => {
  const l = [
    { id: 4, table: 'T', ligne: 1, quand: 30 }, { id: 2, table: 'T', ligne: 1, quand: 10 }, { id: 3, table: 'T', ligne: 2, quand: 5 },
    { id: 6, table: 'T', ligne: 1, quand: 10 }, { id: 5, table: 'Autre', ligne: 1, quand: 1 }, { id: 7, table: 'T', ligne: 1, quand: null },
  ];
  assert.deepEqual(commentairesDe(l, 'T', 1).map(c => c.id), [7, 2, 6, 4]);
  assert.equal(nombreDe(l, 'T', 1), 5 - 1);
  assert.equal(nombreDe(l, 'T', 9), 0);
});

test('versLigneCommentaire : les valeurs d\'une ligne ; texte vide, trop long ou tâche inconnue : null', () => {
  assert.deepEqual(versLigneCommentaire({ table: 'Taches', ligne: 7, auteur: ' Léa ', courriel: 'LEA@x.test', corps: '  Ça avance  ', quand: 1700000000.9 }),
    { Table: 'Taches', Row: 7, Author: 'Léa', Email: 'lea@x.test', Body: 'Ça avance', CreatedAt: 1700000000 });
  assert.deepEqual(Object.keys(versLigneCommentaire({ table: 'T', ligne: 1, corps: 'a' })), ['Table', 'Row', 'Author', 'Email', 'Body']);
  assert.equal(versLigneCommentaire({ table: 'T', ligne: 1, corps: '   ' }), null);
  assert.equal(versLigneCommentaire({ table: 'T', ligne: 1, corps: 'x'.repeat(LONGUEUR_MAX + 1) }), null);
  assert.ok(versLigneCommentaire({ table: 'T', ligne: 1, corps: 'x'.repeat(LONGUEUR_MAX) }));
  assert.equal(versLigneCommentaire({ table: '', ligne: 1, corps: 'a' }), null);
  assert.equal(versLigneCommentaire({ table: 'T', ligne: 0, corps: 'a' }), null);
});

test('peutRetirer : son auteur seulement ; sans adresse au commentaire, seulement quand personne n\'est reconnu', () => {
  assert.equal(peutRetirer({ courriel: 'lea@x.test' }, 'Lea@X.test'), true);
  assert.equal(peutRetirer({ courriel: 'lea@x.test' }, 'paul@x.test'), false);
  assert.equal(peutRetirer({ courriel: 'lea@x.test' }, null), false);
  assert.equal(peutRetirer({ courriel: '' }, null), true);
  assert.equal(peutRetirer({ courriel: '' }, 'paul@x.test'), false);
});
