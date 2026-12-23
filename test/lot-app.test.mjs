// Les tâches cochées côté app : cocher, plage, tout cocher ; changer d'un coup (un seul Annuler) ; supprimer d'un coup ; ce qui disparaît se décoche.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { App } from '../js/app.js';
import { creerDemo } from './support/demo.js';
import { lotChamp, lotResponsable } from '../js/core/lot.js';

const MAINT = () => new Date(2026, 10, 2, 9, 0);
const lienSeul = { hosted: false, onIdentity: () => () => {}, identity: () => null };
async function ouverte() {
  const app = new App(creerDemo({ maintenant: MAINT() }), { document: `lot${Math.random()}`, maintenant: MAINT, lien: lienSeul });
  await app.init();
  await app.ouvrir('Taches', app.miseEnPlace.mapping, null);
  return app;
}

test('cocher bascule une tâche ; Maj + clic coche la plage depuis la dernière tâche cochée', async () => {
  const app = await ouverte();
  const ordre = [1, 2, 3, 4, 5, 6];
  app.cocher(2);
  assert.deepEqual([...app.coches], [2]);
  app.cocher(5, { plage: true, ordre });
  assert.deepEqual([...app.coches].sort(), [2, 3, 4, 5]);
  app.cocher(3);
  assert.deepEqual([...app.coches].sort(), [2, 4, 5]);
  app.decocher();
  assert.equal(app.coches.size, 0);
});

test('tout cocher, puis une tâche supprimée ailleurs n\'est plus cochée', async () => {
  const app = await ouverte();
  app.cocherTout([1, 2, 3]);
  assert.equal(app.coches.size, 3);
  app.port._etat.donnees.Taches = app.port._etat.donnees.Taches.filter(l => l.id !== 2);
  await app.lire();
  assert.deepEqual([...app.coches].sort(), [1, 3]);
});

test('changer un statut pour toutes les tâches cochées : une demande, un seul Annuler', async () => {
  const app = await ouverte();
  const avant = [8, 9, 10].map(id => app.tache(id).statut);
  assert.ok(avant.every(s => s === 'À faire'));
  let demandes = 0;
  const appliquer = app.port.appliquer.bind(app.port);
  app.port.appliquer = actions => { demandes += 1; return appliquer(actions); };
  assert.equal(await app.modifierLot(lotChamp([8, 9, 10], 'statut', 'En cours'), '3 tâches modifiées'), true);
  assert.equal(demandes, 1);
  assert.deepEqual([8, 9, 10].map(id => app.tache(id).statut), ['En cours', 'En cours', 'En cours']);
  assert.equal(await app.annuler(), true);
  assert.deepEqual([8, 9, 10].map(id => app.tache(id).statut), avant);
  assert.equal(await app.retablir(), true);
  assert.deepEqual([8, 9, 10].map(id => app.tache(id).statut), ['En cours', 'En cours', 'En cours']);
});

test('un responsable pour toutes : ajouté (les autres gardés), puis retiré quand toutes l\'ont', async () => {
  const app = await ouverte();
  const type = app.colonne('responsable').type;
  const avant9 = app.tache(9).responsables.map(r => r.id);
  const ajout = lotResponsable(app.taches, [9, 10], 4, type);
  await app.modifierLot(ajout.lot, 'lot');
  assert.ok(app.tache(9).responsables.some(r => r.id === 4) && app.tache(10).responsables.some(r => r.id === 4));
  assert.deepEqual(app.tache(9).responsables.map(r => r.id).filter(id => id !== 4), avant9, 'les autres responsables sont gardés');
  const retrait = lotResponsable(app.taches, [9, 10], 4, type);
  assert.equal(retrait.retire, true);
  await app.modifierLot(retrait.lot, 'lot');
  assert.ok(!app.tache(9).responsables.some(r => r.id === 4));
});

test('supprimer les tâches cochées : une demande, un seul Annuler qui les rend toutes avec leurs valeurs', async () => {
  const app = await ouverte();
  const titres = [11, 12].map(id => app.tache(id).titre);
  const n = app.taches.length;
  let demandes = 0;
  const appliquer = app.port.appliquer.bind(app.port);
  app.port.appliquer = actions => { demandes += 1; return appliquer(actions); };
  app.cocherTout([11, 12]);
  assert.equal(await app.supprimerLot([11, 12], '2 tâches supprimées'), true);
  assert.equal(demandes, 1);
  assert.equal(app.taches.length, n - 2);
  assert.equal(app.coches.size, 0);
  assert.equal(await app.annuler(), true);
  assert.equal(app.taches.length, n);
  assert.deepEqual([11, 12].map(id => app.tache(id).titre), titres);
});

test('lecture seule : rien ne se supprime ni ne se change par lot', async () => {
  const app = await ouverte();
  app.port.lectureSeule = true;
  assert.equal(await app.supprimerLot([11], 'x'), false);
  assert.equal(await app.modifierLot(lotChamp([11], 'statut', 'En cours'), 'x'), false);
  assert.ok(app.tache(11));
});

test('supprimer un lot vide ou de tâches inconnues n\'écrit rien', async () => {
  const app = await ouverte();
  assert.equal(await app.supprimerLot([], 'x'), false);
  assert.equal(await app.supprimerLot([999], 'x'), false);
});

test('Voir dans Grist : le curseur de Grist va sur la ligne ; sur une autre table que celle de la vue, grisé avec sa raison, sans appel', async () => {
  const app = await ouverte();
  app.sectionTable = 'Taches';
  assert.equal(app.raisonVoirDansGrist, null);
  assert.equal(await app.voirDansGrist(3), true);
  assert.deepEqual(app.port._etat.curseur, { table: 'Taches', id: 3 });
  app.port._etat.curseur = null;
  app.sectionTable = 'AutreTable';
  assert.equal(app.raisonVoirDansGrist, 'voir.autreTable');
  assert.equal(await app.voirDansGrist(3), false);
  assert.equal(app.port._etat.curseur, null);
  assert.equal(app.message.cle, 'voir.autreTable');
});

test('Voir dans Grist : sans port capable (hors de Grist), grisé ; un refus de Grist est dit', async () => {
  const app = await ouverte();
  app.sectionTable = 'Taches';
  app.port.allerA = async () => false;
  assert.equal(await app.voirDansGrist(3), false);
  assert.equal(app.message.cle, 'voir.echec');
  delete app.port.allerA;
  assert.equal(app.raisonVoirDansGrist, 'voir.indisponible');
});
