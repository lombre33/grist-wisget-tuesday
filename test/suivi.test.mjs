// « Depuis ma dernière visite » : le noyau (empreintes, comparaison, codage) puis l'app (rien à la première visite, ce que les autres changent est marqué, ce que j'écris ne l'est pas).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { empreinte, instantane, comparer, coder, decoder, MAX_TACHES } from '../js/core/suivi.js';
import { App } from '../js/app.js';
import { creerDemo } from './support/demo.js';

const tache = (id, extra = {}) => ({ id, titre: `T${id}`, statut: 'À faire', responsables: [{ id: 1 }], debut: null, fin: '2026-11-05', priorite: '', parentId: null, description: '', ...extra });

test('l\'empreinte change quand ce qui compte change, pas autrement', () => {
  const a = empreinte(tache(1));
  assert.equal(a, empreinte(tache(1)));
  for (const autre of [{ titre: 'x' }, { statut: 'Terminé' }, { responsables: [{ id: 2 }] }, { debut: '2026-11-01' }, { fin: '2026-11-06' }, { priorite: 'Haute' }, { parentId: 3 }, { description: 'd' }]) assert.notEqual(a, empreinte(tache(1, autre)), JSON.stringify(autre));
  assert.notEqual(a, empreinte(tache(1), 1), 'un commentaire de plus compte');
});

test('comparer : nouvelles, modifiées ; sans instantané (première visite) rien n\'est marqué ; les tâches disparues ne gênent pas', () => {
  const base = instantane([tache(1), tache(2), tache(3)]);
  const { nouvelles, modifiees } = comparer(base, [tache(1), tache(2, { statut: 'Terminé' }), tache(4)]);
  assert.deepEqual([...nouvelles], [4]); assert.deepEqual([...modifiees], [2]);
  assert.equal(comparer(null, [tache(1)]).nouvelles.size, 0);
});

test('codage compact et relecture ; un texte abîmé n\'est pas cru', () => {
  const inst = instantane([tache(1), tache(25)]);
  assert.deepEqual(decoder(coder(inst)), inst);
  assert.equal(decoder(''), null); assert.equal(decoder('abc'), null); assert.equal(decoder('1:é'), null); assert.equal(decoder(null), null);
  assert.ok(coder(inst).length < 30);
});

test('au-delà de la limite, le repère se tait au lieu de remplir le stockage', () => {
  assert.equal(instantane(Array.from({ length: MAX_TACHES + 1 }, (_, i) => tache(i + 1))), null);
});

// ---------- côté app ----------
const MAINT = () => new Date(2026, 10, 2, 14, 30);
const lienSeul = { hosted: false, onIdentity: () => () => {}, identity: () => null };
const fauxStockage = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m }; };
async function ouvrir(port, document) {
  const app = new App(port, { document, maintenant: MAINT, lien: lienSeul });
  await app.init();
  await app.ouvrir('Taches', app.miseEnPlace.mapping, null);
  return app;
}
const avecStockage = async fn => { globalThis.localStorage = fauxStockage(); try { await fn(); } finally { delete globalThis.localStorage; } };

test('première visite : rien n\'est marqué ; l\'instantané est posé', () => avecStockage(async () => {
  const app = await ouvrir(creerDemo({ maintenant: MAINT() }), 'suivi1');
  assert.equal(app.suivi.total, 0);
  assert.match(localStorage.getItem(app.suivi.cle), /^\d+:[0-9a-z]+(,\d+:[0-9a-z]+)*$/);
}));

test('ce qu\'un autre change pendant la séance est marqué ; ce que j\'écris moi-même ne l\'est pas', () => avecStockage(async () => {
  const app = await ouvrir(creerDemo({ maintenant: MAINT() }), 'suivi2');
  app.port._exterieur([['UpdateRecord', 'Taches', 5, { Statut: 'Terminé' }], ['AddRecord', 'Taches', 99, { Titre: 'Venue d\'ailleurs', Statut: 'À faire' }]]);
  await new Promise(r => setTimeout(r, 20));
  assert.equal(app.suivi.marque(5), 'modifiee');
  assert.equal(app.suivi.marque(99), 'nouvelle');
  await app.modifier(7, { statut: 'Terminé' }, 'x');
  assert.equal(app.suivi.marque(7), null, 'mon propre geste');
  const id = await app.ajouter({ titre: 'Écrite ici' }, 'x');
  assert.equal(app.suivi.marque(id), null);
  await app.annuler();
  assert.equal(app.suivi.marque(id), null);
  assert.equal(app.suivi.total, 2);
}));

test('à la visite suivante, le point de comparaison est ce que j\'avais sous les yeux à la sortie', () => avecStockage(async () => {
  const port = creerDemo({ maintenant: MAINT() });
  const app = await ouvrir(port, 'suivi3');
  app.suivi.sauver();
  port._exterieur([['UpdateRecord', 'Taches', 3, { Titre: 'Maquettes revues' }]]);
  const retour = await ouvrir(port, 'suivi3');
  assert.deepEqual([...retour.suivi.modifiees], [3]);
  assert.equal(retour.suivi.liste.length, 1);
  retour.suivi.toutVu();
  assert.equal(retour.suivi.total, 0);
  const encore = await ouvrir(port, 'suivi3');
  assert.equal(encore.suivi.total, 0, 'tout vu est gardé');
}));

test('un nouveau commentaire d\'un autre marque la tâche comme modifiée', () => avecStockage(async () => {
  const port = creerDemo({ maintenant: MAINT() });
  const app = await ouvrir(port, 'suivi4');
  await app.commentaires.publier(3, 'Premier', 'x');
  app.suivi.sauver();
  const retour = await ouvrir(port, 'suivi4');
  assert.equal(retour.suivi.total, 0);
  port._exterieur([['AddRecord', 'Tuesday_Comments', null, { Table: 'Taches', Row: 3, Author: '', Email: 'a@b.c', Body: 'Réponse', CreatedAt: 1 }]]);
  await retour.lire();
  assert.equal(retour.suivi.marque(3), 'modifiee');
}));

test('l\'aperçu et le document vide ne gardent rien', () => avecStockage(async () => {
  const app = new App(creerDemo({ maintenant: MAINT(), variante: 'vide' }), { document: 'suivi5', maintenant: MAINT, lien: lienSeul });
  await app.init();
  assert.equal(app.suivi.cle, null);
  assert.equal(app.suivi.total, 0);
  app.suivi.sauver(); app.suivi.toutVu();
  assert.equal([...localStorage._m.keys()].some(k => k.includes('.vu.')), false);
}));
