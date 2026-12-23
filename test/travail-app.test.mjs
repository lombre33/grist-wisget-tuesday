// « Mon travail » côté app : tous les projets enregistrés sont lus, la personne est reconnue par son adresse (ou « Je suis… » de chaque projet), rien n'est écrit, une tâche ouvre son projet sur sa fiche.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { App } from '../js/app.js';
import { creerDemo, ajouterTableDemo } from './support/demo.js';

const MAINT = () => new Date(2026, 10, 2, 14, 30);
const fauxStockage = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const lienSeul = { hosted: false, onIdentity: () => () => {}, identity: () => null };

// Deux projets enregistrés : « Taches » (démo) et « Marketing » ; M. Dupont est l'identifiant 2 de « Equipe ».
async function deuxProjets({ identite = 'm.dupont@exemple.test' } = {}) {
  const port = creerDemo({ maintenant: MAINT() });
  ajouterTableDemo(port, 'Marketing', [
    { id: 1, Titre: 'Plan de lancement', Statut: 'En cours', Responsable: [2], Echeance: -3 },
    { id: 2, Titre: 'Affiches', Statut: 'À faire', Responsable: [2, 3], Echeance: 4 },
    { id: 3, Titre: 'Bilan', Statut: 'Terminé', Responsable: [2], Echeance: -10 },
    { id: 4, Titre: 'Budget', Statut: 'À faire', Responsable: [3], Echeance: 1 },
  ], { maintenant: MAINT() });
  const app = new App(port, { document: `travail${Math.random()}`, maintenant: MAINT, lien: lienSeul });
  await app.init();
  await app.ouvrir('Taches', app.miseEnPlace.mapping, null);
  assert.equal(await app.enregistrerProjet('Site'), true);
  await app.ouvrir('Marketing', app.miseEnPlace.mapping, null);
  assert.equal(await app.enregistrerProjet('Marketing'), true);
  if (identite) app.poserIdentite({ email: identite });
  return app;
}

test('sans projet à lire, « Mon travail » est grisé avec sa raison et ne s\'ouvre pas', async () => {
  const app = new App(creerDemo({ maintenant: MAINT(), variante: 'vide' }), { document: 'travail-vide', maintenant: MAINT, lien: lienSeul });
  await app.init();
  assert.equal(app.raisonTravail, 'travail.aucunProjet');
  assert.equal(await app.ouvrirTravail(), false);
  assert.equal(app.ecran, 'projet');
});

test('ses tâches ouvertes dans les deux projets, par échéance ; les tâches finies et celles des autres n\'y sont pas', async () => {
  const app = await deuxProjets();
  assert.equal(await app.ouvrirTravail(), true);
  assert.equal(app.ecran, 'travail');
  const r = app.travail.resultat;
  const ids = g => r.groupes.find(x => x.plage === g).taches.map(x => `${x.projet.nom}:${x.tache.titre}`);
  assert.deepEqual(ids('retard'), ['Marketing:Plan de lancement', 'Site:Relire le contrat'], 'le plus ancien d\'abord : le plan (3 jours) avant le contrat (1 jour)');
  assert.ok(ids('retard').includes('Marketing:Plan de lancement'));
  assert.ok(ids('semaine').includes('Marketing:Affiches'));
  assert.ok(!Object.values(r.groupes).flatMap(g => g.taches).some(x => x.tache.titre === 'Bilan'), 'une tâche terminée n\'y est pas');
  assert.ok(!Object.values(r.groupes).flatMap(g => g.taches).some(x => x.tache.titre === 'Budget'), 'la tâche d\'une autre personne n\'y est pas');
  assert.deepEqual(r.sansPersonne, []);
  assert.ok(r.total >= 3);
});

test('sans adresse reconnue ni « Je suis… », chaque projet le dit ; « Je suis… » d\'un projet suffit pour celui-là seulement', async () => {
  globalThis.localStorage = fauxStockage();
  try {
  const app = await deuxProjets({ identite: null });
  await app.ouvrirTravail();
  assert.deepEqual(app.travail.resultat.sansPersonne.map(p => p.nom).sort(), ['Marketing', 'Site']);
  assert.equal(app.travail.resultat.total, 0);
  app.fermerTravail();
  await app.ouvrirProjet(app.projets.find(p => p.nom === 'Marketing'));
  app.regler({ moi: 2 });
  await app.ouvrirTravail();
  assert.deepEqual(app.travail.resultat.sansPersonne.map(p => p.nom), ['Site']);
  assert.ok(app.travail.resultat.total >= 2);
  } finally { delete globalThis.localStorage; }
});

test('« Mon travail » n\'écrit rien : la table de tâches et la table des projets restent telles quelles', async () => {
  const app = await deuxProjets();
  const avant = JSON.stringify([app.port._etat.donnees, app.port._etat.projets]);
  await app.ouvrirTravail();
  app.fermerTravail();
  assert.equal(JSON.stringify([app.port._etat.donnees, app.port._etat.projets]), avant);
  assert.equal(app.historique.peutAnnuler, false, 'rien à annuler : aucun geste d\'écriture');
});

test('une tâche ouvre son projet sur sa fiche (même un autre projet que celui qui est ouvert)', async () => {
  const app = await deuxProjets();
  await app.ouvrirTravail();
  const x = app.travail.resultat.groupes.flatMap(g => g.taches).find(y => y.tache.titre === 'Relire le contrat');
  await app.ouvrirTacheDeTravail(x.projet, x.tache.id);
  assert.equal(app.ecran, 'projet');
  assert.equal(app.source, 'Taches');
  assert.equal(app.selection, x.tache.id);
  assert.equal(app.tache(x.tache.id).titre, 'Relire le contrat');
});

test('un changement venu d\'ailleurs rafraîchit « Mon travail » ouvert, sans relire le projet', async () => {
  const app = await deuxProjets();
  await app.ouvrirTravail();
  const avant = app.travail.resultat.total;
  app.port._exterieur([['UpdateRecord', 'Marketing', 2, { Statut: 'Terminé' }]]);
  await new Promise(r => setTimeout(r, 20));
  assert.equal(app.travail.resultat.total, avant - 1);
});

test('Échap et le retour referment « Mon travail » sur le projet', async () => {
  const app = await deuxProjets();
  await app.ouvrirTravail();
  app.fermerTravail();
  assert.equal(app.ecran, 'projet');
  app.fermerTravail();
  assert.equal(app.ecran, 'projet', 'sans effet hors de Mon travail');
});

test('un projet dont la table a disparu est ignoré, sans casser les autres', async () => {
  const app = await deuxProjets();
  app.modele.tables.Marketing = undefined;
  await app.ouvrirTravail();
  assert.deepEqual([...new Set(app.travail.entrees.map(e => e.projet.nom))], ['Site']);
});
