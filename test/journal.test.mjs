// Le journal des changements : ce qu'une écriture change pour un lecteur, la ligne à écrire, la relecture ; puis l'app (accord avant tout, même demande que le geste, Annuler défait tout).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changements, versLigneJournal, lireChangement, journalDe } from '../js/core/journal.js';
import { commentaireDepuisLigne, commentairesDe, nombreDe, TABLE_COMMENTAIRES } from '../js/core/commentaires.js';
import { App } from '../js/app.js';
import { creerDemo } from './support/demo.js';

const mapping = { statut: 'Statut', responsable: 'Responsable', echeance: 'Echeance', titre: 'Titre' };
const lire = (role, v) => String(v ?? '');

test('une entrée par champ suivi qui change ; le titre et les autres colonnes ne sont pas notés', () => {
  assert.deepEqual(changements({ mapping, avant: { Statut: 'À faire', Titre: 'a', Echeance: 1 }, apres: { Statut: 'En cours', Titre: 'b', Echeance: 2 }, lire }),
    [{ field: 'status', from: 'À faire', to: 'En cours' }, { field: 'due', from: '1', to: '2' }]);
});

test('une valeur qui ne change pas pour le lecteur n\'est pas notée ; une colonne non reliée non plus', () => {
  assert.deepEqual(changements({ mapping, avant: { Statut: 'X' }, apres: { Statut: 'X' }, lire }), []);
  assert.deepEqual(changements({ mapping: { statut: null }, avant: { Statut: 'X' }, apres: { Statut: 'Y' }, lire }), []);
});

test('la ligne du journal porte Kind = change et le changement en JSON ; il se relit', () => {
  const v = versLigneJournal({ table: 'Taches', ligne: 3, auteur: 'M', courriel: 'M@x.y', quand: 100.9, changement: { field: 'assignee', from: '', to: 'L. Bernard' } });
  assert.deepEqual([v.Table, v.Row, v.Author, v.Email, v.Kind, v.CreatedAt], ['Taches', 3, 'M', 'm@x.y', 'change', 100]);
  assert.deepEqual(lireChangement(v.Body), { role: 'responsable', de: '', vers: 'L. Bernard' });
});

test('un texte abîmé, un champ inconnu ou des valeurs d\'un autre type ne sont pas des changements', () => {
  for (const mauvais of ['', 'x', '{}', '{"field":"titre","from":"a","to":"b"}', '{"field":"status","from":1,"to":"b"}', 'null']) assert.equal(lireChangement(mauvais), null, mauvais);
});

test('une entrée du journal n\'est ni un commentaire ni comptée comme tel ; journalDe les rend de la plus récente à la plus ancienne', () => {
  const lignes = [
    { id: 1, Table: 'T', Row: 1, Body: 'Bonjour', CreatedAt: 1 },
    { id: 2, Table: 'T', Row: 1, Kind: 'change', Body: '{"field":"status","from":"a","to":"b"}', CreatedAt: 2 },
    { id: 3, Table: 'T', Row: 1, Kind: 'change', Body: '{"field":"status","from":"b","to":"c"}', CreatedAt: 3 },
    { id: 4, Table: 'T', Row: 1, Kind: 'change', Body: 'abîmé', CreatedAt: 4 },
  ].map(commentaireDepuisLigne);
  assert.deepEqual(commentairesDe(lignes, 'T', 1).map(c => c.id), [1]);
  assert.equal(nombreDe(lignes, 'T', 1), 1);
  assert.deepEqual(journalDe(lignes, 'T', 1).map(e => [e.id, e.changement.vers]), [[3, 'c'], [2, 'b']]);
});

// ---------- côté app ----------
const MAINT = () => new Date(2026, 10, 2, 14, 30);
const lienSeul = { hosted: false, onIdentity: () => () => {}, identity: () => null };
async function ouverte() {
  const app = new App(creerDemo({ maintenant: MAINT() }), { document: `journal${Math.random()}`, maintenant: MAINT, lien: lienSeul });
  await app.init();
  await app.ouvrir('Taches', app.miseEnPlace.mapping, null);
  app.poserIdentite({ email: 'M.Dupont@exemple.test' });
  return app;
}
const journalEcrit = app => (app.port._etat.donnees[TABLE_COMMENTAIRES] ?? []).filter(l => l.Kind === 'change').map(l => [l.Row, JSON.parse(l.Body)]);

test('sans accord : rien n\'est noté, aucune table, aucune colonne', async () => {
  const app = await ouverte();
  await app.modifier(3, { statut: 'Terminé' }, 'x');
  assert.equal(app.journal.actif, false);
  assert.equal(app.modele.tables[TABLE_COMMENTAIRES], undefined);
});

test('activer crée la table avec Kind quand elle n\'existe pas ; ajoute la seule colonne quand elle existe, sans toucher aux commentaires', async () => {
  const neuf = await ouverte();
  assert.equal(await neuf.journal.activer(), true);
  assert.ok(neuf.modele.tables[TABLE_COMMENTAIRES].colonnes.some(c => c.id === 'Kind'));
  const ancien = await ouverte();
  await ancien.commentaires.publier(3, 'Avant le journal', 'x');
  assert.equal(ancien.journal.actif, false);
  const avant = JSON.stringify(ancien.port._etat.donnees[TABLE_COMMENTAIRES]);
  assert.equal(await ancien.journal.activer(), true);
  assert.equal(JSON.stringify(ancien.port._etat.donnees[TABLE_COMMENTAIRES]), avant);
  assert.equal(ancien.commentaires.de(3).length, 1);
});

test('en lecture seule, rien ne s\'active', async () => {
  const app = await ouverte();
  app.port.lectureSeule = true;
  assert.equal(app.journal.raisonActiver, 'refus.lectureSeule');
  assert.equal(await app.journal.activer(), false);
  assert.equal(app.modele.tables[TABLE_COMMENTAIRES], undefined);
});

test('le geste et ses entrées partent dans une seule demande, avec l\'auteur et les noms lisibles', async () => {
  const app = await ouverte();
  await app.journal.activer();
  const appels = [];
  const appliquer = app.port.appliquer.bind(app.port);
  app.port.appliquer = a => { appels.push(a); return appliquer(a); };
  const echeance = app.tache(3).fin;
  await app.modifier(3, { statut: 'Terminé', echeance: '2026-12-01', responsable: [2] }, 'x');
  assert.equal(appels.length, 1);
  assert.deepEqual(appels[0].map(a => a[0]), ['UpdateRecord', 'AddRecord', 'AddRecord', 'AddRecord']);
  assert.deepEqual(journalEcrit(app), [
    [3, { field: 'status', from: 'En revue', to: 'Terminé' }],
    [3, { field: 'assignee', from: 'S. Martin', to: 'M. Dupont' }],
    [3, { field: 'due', from: echeance, to: '2026-12-01' }],
  ]);
  const ligne = app.port._etat.donnees[TABLE_COMMENTAIRES][0];
  assert.equal(ligne.Email, 'm.dupont@exemple.test'); assert.equal(ligne.Author, 'M. Dupont'); assert.equal(ligne.CreatedAt, Math.floor(MAINT().getTime() / 1000));
  assert.deepEqual(app.journal.de(3).map(e => e.changement.role), ['echeance', 'responsable', 'statut']);
  assert.equal(app.commentaires.nombre(3), 0);
});

test('un seul Annuler défait le changement et ses entrées ; Rétablir les remet', async () => {
  const app = await ouverte();
  await app.journal.activer();
  await app.modifier(3, { statut: 'Terminé' }, 'x');
  assert.equal(journalEcrit(app).length, 1);
  assert.equal(await app.annuler(), true);
  assert.equal(app.tache(3).statut, 'En revue');
  assert.deepEqual(journalEcrit(app), []);
  assert.equal(await app.retablir(), true);
  assert.equal(app.tache(3).statut, 'Terminé');
  assert.equal(journalEcrit(app).length, 1);
});

test('plusieurs tâches d\'un coup (actions groupées, décaler) : une entrée par tâche et par champ', async () => {
  const app = await ouverte();
  await app.journal.activer();
  await app.decalerSuivantes(2, 'x');
  assert.ok(journalEcrit(app).some(([row, c]) => row === 6 && c.field === 'due'));
  const avant = journalEcrit(app).length;
  await app.modifierLot([{ id: 3, parRole: { statut: 'Terminé' } }, { id: 5, parRole: { statut: 'Terminé' } }], 'x');
  assert.deepEqual(journalEcrit(app).slice(avant).map(e => e[0]), [3, 5]);
});

test('un refus de Grist ne laisse ni changement ni entrée', async () => {
  const app = await ouverte();
  await app.journal.activer();
  app.port.appliquer = () => Promise.reject(new Error('access denied'));
  assert.equal(await app.modifier(3, { statut: 'Terminé' }, 'x'), false);
  assert.equal(app.tache(3).statut, 'En revue');
  assert.deepEqual(journalEcrit(app), []);
  assert.equal(app.historique.peutAnnuler, false);
});
