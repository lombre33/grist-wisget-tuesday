// Portefeuille côté app : tous les projets enregistrés sont lus, rien n'est écrit, un projet dont la table a disparu est nommé.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { App } from '../js/app.js';
import { creerDemo, ajouterTableDemo } from './support/demo.js';

const MAINT = () => new Date(2026, 10, 2, 14, 30);
const lienSeul = { hosted: false, onIdentity: () => () => {}, identity: () => null };

async function deuxProjets() {
  const port = creerDemo({ maintenant: MAINT() });
  ajouterTableDemo(port, 'Marketing', [
    { id: 1, Titre: 'Plan de lancement', Statut: 'En cours', Echeance: -3 },
    { id: 2, Titre: 'Affiches', Statut: 'À faire', Echeance: 4 },
    { id: 3, Titre: 'Bilan', Statut: 'Terminé', Echeance: -10 },
  ], { maintenant: MAINT() });
  const app = new App(port, { document: `porte${Math.random()}`, maintenant: MAINT, lien: lienSeul });
  await app.init();
  await app.ouvrir('Taches', app.miseEnPlace.mapping, null);
  assert.equal(await app.enregistrerProjet('Site'), true);
  await app.ouvrir('Marketing', app.miseEnPlace.mapping, null);
  assert.equal(await app.enregistrerProjet('Marketing'), true);
  return { app, port };
}

test('sans projet à lire, le portefeuille est refusé avec la raison de « Mon travail »', async () => {
  const app = new App(creerDemo({ maintenant: MAINT(), variante: 'vide' }), { document: 'porte-vide', maintenant: MAINT, lien: lienSeul });
  await app.init();
  assert.equal(await app.ouvrirPortefeuille(), false);
  assert.equal(app.ecran, 'projet');
});

test('portefeuille : une ligne par projet avec ses comptes, sans rien écrire ; un projet s\'ouvre d\'un clic', async () => {
  const { app, port } = await deuxProjets();
  let ecritures = 0;
  const appliquer = port.appliquer.bind(port);
  port.appliquer = (...a) => { ecritures += 1; return appliquer(...a); };
  assert.equal(await app.ouvrirPortefeuille(), true);
  assert.equal(app.ecran, 'portefeuille');
  const r = app.portefeuille;
  assert.deepEqual(r.projets.map(p => p.projet.nom), ['Site', 'Marketing']);
  const m = r.projets[1];
  assert.deepEqual([m.ouvertes, m.faites, m.enRetard, m.prochaine.titre], [2, 1, 1, 'Affiches']);
  assert.equal(r.ouvertes, r.projets[0].ouvertes + 2);
  assert.equal(ecritures, 0);
  await app.ouvrirProjetDeTravail(r.projets[0].projet);
  assert.deepEqual([app.ecran, app.source], ['projet', 'Taches']);
});

test('portefeuille : une table disparue ou illisible est nommée, les autres restent ; l\'écran se relit sur un changement extérieur', async () => {
  const { app, port } = await deuxProjets();
  const lignes = port.lignes.bind(port);
  port.lignes = async table => { if (table === 'Marketing') throw new Error('refus'); return lignes(table); };
  await app.ouvrirPortefeuille();
  assert.deepEqual(app.travail.illisibles, ['Marketing']);
  assert.deepEqual(app.portefeuille.projets.map(p => p.projet.nom), ['Site']);
  port.lignes = lignes;
  await app.surChangementExterieur();
  assert.deepEqual(app.travail.illisibles, []);
  delete app.modele.tables.Marketing;
  await app.travail.lire();
  assert.deepEqual(app.travail.illisibles, ['Marketing']);
  app.fermerEcran();
  assert.equal(app.ecran, 'projet');
});
