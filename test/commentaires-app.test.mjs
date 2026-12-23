// Les commentaires côté app : écrits dans Tuesday_Comments (créée à ce moment), annulables, retirés par leur auteur seulement, grisés en lecture seule.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { App } from '../js/app.js';
import { creerDemo } from './support/demo.js';
import { TABLE_COMMENTAIRES } from '../js/core/commentaires.js';

const MAINT = () => new Date(2026, 10, 2, 14, 30);
const lienSeul = { hosted: false, onIdentity: () => () => {}, identity: () => null };
async function ouverte() {
  const port = creerDemo({ maintenant: MAINT() });
  const app = new App(port, { document: `commentaires${Math.random()}`, maintenant: MAINT, lien: lienSeul });
  await app.init();
  await app.ouvrir('Taches', app.miseEnPlace.mapping, null);
  return app;
}

test('rien n\'est créé avant le premier commentaire ; la fiche n\'en montre aucun', async () => {
  const app = await ouverte();
  assert.equal(app.commentaires.tableExiste, false);
  assert.deepEqual(app.commentaires.de(3), []);
  assert.equal(app.commentaires.nombre(3), 0);
});

test('publier : la table naît, la ligne porte la tâche, l\'auteur reconnu et l\'instant ; seul celui de la tâche s\'affiche', async () => {
  const app = await ouverte();
  app.poserIdentite({ email: 'M.Dupont@exemple.test' });
  assert.equal(await app.commentaires.publier(3, '  Maquettes relues, il reste l\'écran 4.  ', 'Commentaire publié'), true);
  assert.equal(app.commentaires.tableExiste, true);
  const [ligne] = app.port._etat.donnees[TABLE_COMMENTAIRES];
  assert.equal(ligne.Table, 'Taches'); assert.equal(ligne.Row, 3); assert.equal(ligne.Body, 'Maquettes relues, il reste l\'écran 4.');
  assert.equal(ligne.Email, 'm.dupont@exemple.test'); assert.equal(ligne.Author, 'M. Dupont');
  assert.equal(ligne.CreatedAt, Math.floor(MAINT().getTime() / 1000));
  assert.equal(app.commentaires.nombre(3), 1);
  assert.equal(app.commentaires.nombre(4), 0);
  assert.equal(app.commentaires.de(3)[0].auteur, 'M. Dupont');
});

test('publier sans personne reconnue : l\'auteur reste vide, rien n\'est inventé', async () => {
  const app = await ouverte();
  assert.equal(await app.commentaires.publier(3, 'Un mot', 'Commentaire publié'), true);
  const [ligne] = app.port._etat.donnees[TABLE_COMMENTAIRES];
  assert.equal(ligne.Author, ''); assert.equal(ligne.Email, '');
});

test('« Je suis… » donne le nom de l\'auteur quand l\'adresse manque', async () => {
  const app = await ouverte();
  app.reglages.moi = 1;
  await app.commentaires.publier(3, 'Bonjour', 'Commentaire publié');
  assert.equal(app.port._etat.donnees[TABLE_COMMENTAIRES][0].Author, 'L. Bernard');
});

test('un commentaire vide ou trop long n\'est pas écrit et ne crée pas la table', async () => {
  const app = await ouverte();
  assert.equal(await app.commentaires.publier(3, '   ', 'x'), false);
  assert.equal(await app.commentaires.publier(3, 'x'.repeat(5001), 'x'), false);
  assert.equal(app.commentaires.tableExiste, false);
});

test('Annuler retire le commentaire, Rétablir le remet', async () => {
  const app = await ouverte();
  await app.commentaires.publier(3, 'Premier', 'Commentaire publié');
  assert.equal(await app.annuler(), true);
  assert.equal(app.commentaires.nombre(3), 0);
  assert.equal(await app.retablir(), true);
  assert.equal(app.commentaires.de(3)[0].corps, 'Premier');
});

test('retirer : son commentaire seulement ; celui d\'une autre personne est grisé avec sa raison et reste', async () => {
  const app = await ouverte();
  app.poserIdentite({ email: 'une@exemple.test' });
  await app.commentaires.publier(3, 'De moi', 'Commentaire publié');
  app.poserIdentite({ email: 'autre@exemple.test' });
  const c = app.commentaires.de(3)[0];
  assert.equal(app.commentaires.raison('retirer', c), 'commentaires.pasLesVotres');
  assert.equal(await app.commentaires.retirer(c.id, 'Commentaire retiré'), false);
  assert.equal(app.commentaires.nombre(3), 1);
  app.poserIdentite({ email: 'UNE@exemple.test' });
  assert.equal(app.commentaires.raison('retirer', c), null);
  assert.equal(await app.commentaires.retirer(c.id, 'Commentaire retiré'), true);
  assert.equal(app.commentaires.nombre(3), 0);
  assert.equal(await app.annuler(), true);
  assert.equal(app.commentaires.nombre(3), 1);
});

test('lecture seule : tout se lit, publier et retirer sont grisés', async () => {
  const app = await ouverte();
  await app.commentaires.publier(3, 'Avant', 'Commentaire publié');
  app.port.lectureSeule = true;
  assert.equal(app.commentaires.raison('publier'), 'refus.lectureSeule');
  assert.equal(app.commentaires.raison('retirer', app.commentaires.de(3)[0]), 'refus.lectureSeule');
  assert.equal(await app.commentaires.publier(3, 'Après', 'x'), false);
  assert.equal(app.commentaires.nombre(3), 1);
});

test('un commentaire écrit ailleurs dans Grist apparaît à la relecture', async () => {
  const app = await ouverte();
  await app.commentaires.publier(3, 'Un', 'Commentaire publié');
  app.port._etat.donnees[TABLE_COMMENTAIRES].push({ id: 99, Table: 'Taches', Row: 3, Author: 'Collègue', Email: 'c@x.test', Body: 'Deux', CreatedAt: Math.floor(MAINT().getTime() / 1000) + 60 });
  await app.lire(); // le port de Grist relit tout toutes les 20 s (la sonde) : les commentaires des autres arrivent avec
  assert.deepEqual(app.commentaires.de(3).map(c => c.corps), ['Un', 'Deux']);
});

test('les commentaires de la table d\'un autre projet ne se mélangent pas à ceux d\'une tâche du même numéro', async () => {
  const app = await ouverte();
  await app.commentaires.publier(3, 'Ici', 'Commentaire publié');
  app.port._etat.donnees[TABLE_COMMENTAIRES].push({ id: 50, Table: 'AutreTable', Row: 3, Body: 'Ailleurs' });
  await app.lire();
  assert.deepEqual(app.commentaires.de(3).map(c => c.corps), ['Ici']);
});
