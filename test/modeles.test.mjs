// Les modèles de départ : une liste simple et trois projets garnis (phases, jalons, décisions, risques), en français et en anglais, créés dans une table de la personne.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODELES, modele, modeleDepart } from '../js/core/modele-depart.js';
import { CONTENUS } from '../js/core/modeles-contenu.js';
import { modeleDocument } from '../js/core/colonnes.js';
import { reconnaitre } from '../js/core/mapping.js';
import { colonneType } from '../js/core/type-ligne.js';
import { construire } from '../js/core/taches.js';
import { feuilleDeRoute } from '../js/core/route.js';
import { App } from '../js/app.js';
import { creerDemo } from './support/demo.js';

const AUJ = '2026-12-23';
const colonnesDe = m => modeleDocument([{ id: 1, tableId: 'M' }], m.colonnes.map((c, i) => ({ id: i + 1, parentId: 1, colId: c.id, label: c.label ?? c.id, type: c.type, widgetOptions: c.widgetOptions ?? '', parentPos: i }))).tables.M.colonnes;

test('modèles : la liste simple est inchangée et un identifiant inconnu la rend', () => {
  assert.deepEqual(MODELES, ['simple', 'comites', 'evenement', 'deploiement']);
  assert.deepEqual(modele('simple', AUJ), modeleDepart(AUJ));
  assert.deepEqual(modele('inconnu', AUJ), modeleDepart(AUJ));
});

for (const id of MODELES.slice(1)) {
  for (const langue of ['fr', 'en']) {
    test(`modèle ${id} (${langue}) : chaque rôle se reconnaît seul, le type aussi, les valeurs sont dans les choix, la feuille de route a des phases et des jalons`, () => {
      const m = modele(id, AUJ, langue);
      const colonnes = colonnesDe(m);
      const { mapping, ambigus } = reconnaitre(colonnes, 'M');
      for (const role of ['titre', 'statut', 'responsable', 'debut', 'echeance', 'priorite', 'groupe']) assert.ok(mapping[role], `${role} reconnu`);
      assert.deepEqual(ambigus, {});
      mapping.type = colonneType(colonnes, mapping);
      assert.ok(mapping.type, 'la colonne Type est reconnue');
      for (const c of colonnes.filter(x => x.choix.length)) for (const l of m.lignes) assert.ok(c.choix.some(x => x.valeur === l[c.id]), `${c.id} : ${l[c.id]}`);
      assert.ok(m.lignes.length >= 12 && m.lignes.every(l => l[mapping.titre] && l[mapping.echeance]));
      assert.ok(m.lignes.every(l => l[mapping.debut] === null || l[mapping.debut] <= l[mapping.echeance]), 'jamais un début après l\'échéance');
      const taches = construire(m.lignes.map((l, i) => ({ id: i + 1, ...l })), { mapping, colonnes, refs: {}, aujourdhui: AUJ });
      assert.ok(taches.some(t => t.termine) && taches.some(t => !t.termine), 'du fait et du reste à faire');
      assert.ok(taches.every(t => !t.enRetard || t.sens === null), 'aucun jalon ni risque en retard à la naissance');
      for (const sens of ['jalon', 'decision', 'risque']) assert.ok(taches.some(t => t.sens === sens), sens);
      const phases = feuilleDeRoute(taches);
      assert.equal(phases.length, CONTENUS[id].phases.length);
      assert.ok(phases.some(p => p.jalons.length));
    });
  }
}

test('modèle garni côté app : la table naît avec ses lignes, rangée par phases', async () => {
  const app = new App(creerDemo({ variante: 'vide' }), { document: 'modeles', lien: { hosted: false, onIdentity: () => () => {}, identity: () => null } });
  await app.init();
  assert.equal(await app.creerModele('Comites', { exemples: true, type: 'comites', langue: 'fr' }), true);
  assert.equal(app.source, 'Comites');
  assert.equal(app.taches.length, CONTENUS.comites.lignes.length);
  assert.equal(app.reglages.regroupement, 'groupe');
  assert.equal(app.mapping.type, 'Type');
  assert.ok(app.tache(3).jalon);
});

test('mise en place : « depuis un modèle » propose un nom libre, le modèle et les exemples', async () => {
  const app = new App(creerDemo(), { document: 'modeles2', lien: { hosted: false, onIdentity: () => () => {}, identity: () => null } });
  await app.init();
  app.demanderMiseEnPlace({ etape: 'table', choix: 'creer', modele: 'evenement', exemples: true });
  assert.deepEqual([app.miseEnPlace.choix, app.miseEnPlace.modele, app.miseEnPlace.exemples], ['creer', 'evenement', true]);
  assert.ok(!app.modele.tables[app.miseEnPlace.nom]);
});
