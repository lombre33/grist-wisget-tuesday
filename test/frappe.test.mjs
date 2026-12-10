// Règle 16 de GFS (toujours enregistré) : un texte en cours de frappe est écrit au plus 2,5 s après la première touche ; jamais deux écritures à la fois ; un titre d'ajout déjà écrit est renommé, pas recréé.
import test from 'node:test';
import assert from 'node:assert/strict';
import { creerFrappe, DELAI_FRAPPE } from '../js/ui/frappe.js';
import { lierAjout, provisoires, titreEcrit } from '../js/ui/ajout.js';

// Une horloge à la main : le minuteur ne part que quand on avance le temps.
function horloge() {
  let maintenant = 0; let suivant = 1; const taches = new Map();
  return {
    minuteur: (fn, ms) => { const id = suivant++; taches.set(id, { fn, a: maintenant + ms }); return id; },
    arreter: id => taches.delete(id),
    avancer(ms) { maintenant += ms; for (const [id, x] of [...taches]) if (x.a <= maintenant) { taches.delete(id); x.fn(); } },
    get attente() { return taches.size; },
  };
}
const fin = () => new Promise(r => setImmediate(r));

test('le délai est de 2,5 s', () => assert.equal(DELAI_FRAPPE, 2500));

test('frappe : écrit 2,5 s après la première touche, pas repoussé par les suivantes (une frappe continue s\'écrit quand même)', async () => {
  const h = horloge(); let texte = ''; const ecrits = [];
  const f = creerFrappe({ lire: () => texte, ecrire: async v => { ecrits.push(v); }, minuteur: h.minuteur, arreter: h.arreter });
  texte = 'a'; f.saisir(); h.avancer(1000);
  texte = 'ab'; f.saisir(); h.avancer(1000);
  texte = 'abc'; f.saisir(); assert.deepEqual(ecrits, []); assert.equal(f.enAttente, true);
  h.avancer(500); await fin();
  assert.deepEqual(ecrits, ['abc'], 'la valeur lue au moment d\'écrire, 2,5 s après la première touche');
  assert.equal(f.enAttente, false);
  assert.equal(h.attente, 0);
});

test('frappe : vider écrit tout de suite et efface le minuteur ; annuler abandonne la série', async () => {
  const h = horloge(); let texte = 'x'; const ecrits = [];
  const f = creerFrappe({ lire: () => texte, ecrire: async v => { ecrits.push(v); }, minuteur: h.minuteur, arreter: h.arreter });
  f.saisir(); await f.vider(); assert.deepEqual(ecrits, ['x']); assert.equal(h.attente, 0);
  texte = 'y'; f.saisir(); f.annuler(); h.avancer(5000); await fin();
  assert.deepEqual(ecrits, ['x']);
});

test('frappe : jamais deux écritures à la fois, et l\'écriture en cours est comptée (la réponse à fermer l\'attend)', async () => {
  const h = horloge(); let texte = '1'; let actives = 0; let max = 0; let compte = 0; const ecrits = []; let liberer;
  const f = creerFrappe({ lire: () => texte, minuteur: h.minuteur, arreter: h.arreter, suivre: d => { compte += d; },
    ecrire: async v => { actives++; max = Math.max(max, actives); ecrits.push(v); await new Promise(r => { liberer = r; }); actives--; } });
  f.saisir(); h.avancer(2500); await fin();
  assert.equal(compte, 1); texte = '2'; const second = f.vider(); await fin();
  assert.equal(ecrits.length, 1, 'la seconde attend la première');
  liberer(); await fin(); liberer(); await second;
  assert.deepEqual(ecrits, ['1', '2']); assert.equal(max, 1); assert.equal(compte, 0);
});

test('frappe : une écriture qui échoue ne bloque pas la suivante', async () => {
  const h = horloge(); let texte = 'a'; const ecrits = [];
  const f = creerFrappe({ lire: () => texte, minuteur: h.minuteur, arreter: h.arreter, ecrire: async v => { ecrits.push(v); if (v === 'a') throw new Error('refusé'); } });
  await f.vider(); texte = 'b'; await f.vider();
  assert.deepEqual(ecrits, ['a', 'b']);
});

// Un champ d'ajout sans navigateur : un EventTarget avec une valeur.
function faireChamp(cle) {
  const c = new EventTarget(); c.value = ''; c.dataset = { ajout: cle }; c.isConnected = true;
  c.taper = texte => { c.value = texte; c.dispatchEvent(new Event('input')); };
  c.entree = () => { const e = new Event('keydown'); e.key = 'Enter'; c.dispatchEvent(e); };
  return c;
}
function fausseApp() {
  const app = { pret: true, lectureSeule: false, occupe: 0, enSaisie: null, enAttente: false, ajouts: [], renommes: [], prochain: 100, rafraichi: 0,
    async ajouter(valeurs) { app.ajouts.push(valeurs); return app.prochain++; },
    async modifier(id, valeurs) { app.renommes.push([id, valeurs.titre]); return true; },
    rafraichir() { app.rafraichi++; } };
  return app;
}
const options = (app, h) => ({ app, actions: { garderFocus() {} }, cle: 'ajout:x', valeurs: () => ({ statut: 'À faire' }), minuteur: h.minuteur, arreter: h.arreter });

test('ajout : un titre tapé est écrit tout seul (la tâche naît sans Entrée), la suite de la frappe la renomme au lieu d\'en créer une autre', async () => {
  const h = horloge(); const app = fausseApp(); const champ = faireChamp('ajout:x');
  lierAjout(champ, options(app, h));
  champ.taper('Prép'); h.avancer(2500); await fin();
  assert.deepEqual(app.ajouts, [{ titre: 'Prép', statut: 'À faire' }]);
  assert.equal(titreEcrit(app, champ), 'Prép');
  champ.taper('Préparer la réunion'); h.avancer(2500); await fin();
  assert.equal(app.ajouts.length, 1, 'pas de seconde tâche');
  assert.deepEqual(app.renommes, [[100, 'Préparer la réunion']]);
  assert.equal(titreEcrit(app, champ), 'Préparer la réunion');
});

test('ajout : Entrée finit le titre (renomme la tâche née toute seule), vide le champ et oublie l\'état provisoire', async () => {
  const h = horloge(); const app = fausseApp(); const champ = faireChamp('ajout:x');
  lierAjout(champ, options(app, h));
  champ.taper('Prép'); h.avancer(2500); await fin();
  champ.taper('Préparer'); champ.entree(); await fin(); await fin();
  assert.equal(champ.value, '');
  assert.deepEqual(app.renommes, [[100, 'Préparer']]);
  assert.equal(provisoires(app).size, 0);
  champ.taper('Suivante'); champ.entree(); await fin(); await fin();
  assert.equal(app.ajouts.length, 2, 'la tâche d\'après est une nouvelle tâche');
});

test('ajout : Entrée sans frappe préalable ajoute une fois ; la sortie du champ écrit ce qui attend puis oublie l\'état', async () => {
  const h = horloge(); const app = fausseApp(); const champ = faireChamp('ajout:x');
  lierAjout(champ, options(app, h));
  champ.taper('Une'); champ.entree(); await fin(); await fin();
  assert.equal(app.ajouts.length, 1);
  champ.taper('Autre'); champ.dispatchEvent(new Event('blur')); await fin(); await fin();
  assert.equal(app.ajouts.length, 2, 'écrit à la sortie du champ');
  assert.equal(provisoires(app).size, 0);
});

test('ajout : un champ retiré par un nouveau rendu garde l\'état provisoire (la tâche née ne sera pas recréée)', async () => {
  const h = horloge(); const app = fausseApp(); const champ = faireChamp('ajout:x');
  lierAjout(champ, options(app, h));
  champ.taper('Prép'); h.avancer(2500); await fin();
  champ.isConnected = false; champ.dispatchEvent(new Event('blur')); await fin(); await fin();
  assert.equal(titreEcrit(app, champ), 'Prép');
  const refait = faireChamp('ajout:x'); lierAjout(refait, options(app, h));
  refait.taper('Prépa'); h.avancer(2500); await fin();
  assert.equal(app.ajouts.length, 1); assert.deepEqual(app.renommes, [[100, 'Prépa']]);
});

test('ajout : rien n\'est écrit avant la mise en place ni en lecture seule (Entrée garde la tâche en attente)', async () => {
  const h = horloge(); const app = fausseApp(); app.pret = false; const champ = faireChamp('ajout:x');
  lierAjout(champ, options(app, h));
  champ.taper('Tôt'); h.avancer(5000); await fin();
  assert.equal(app.ajouts.length, 0);
  champ.entree(); await fin(); await fin();
  assert.equal(app.ajouts.length, 1, 'la voie d\'avant (app.ajouter garde la tâche en attente)');
  const ro = fausseApp(); ro.lectureSeule = true; const c2 = faireChamp('ajout:y');
  lierAjout(c2, { ...options(ro, h), cle: 'ajout:y' }); c2.taper('Non'); h.avancer(5000); await fin();
  assert.equal(ro.ajouts.length, 0);
});

test('fermer : un titre déjà écrit tout seul n\'est plus un brouillon', async () => {
  const { champsEnAttente } = await import('../js/ui/fermeture.js');
  const h = horloge(); const app = fausseApp(); const champ = faireChamp('ajout:x');
  const racine = { querySelectorAll: () => [champ] };
  lierAjout(champ, options(app, h));
  champ.taper('Prép'); assert.equal(champsEnAttente(racine, app).length, 1, 'tapé, pas encore écrit');
  h.avancer(2500); await fin();
  assert.equal(champsEnAttente(racine, app).length, 0, 'écrit');
  champ.taper('Préparer'); assert.equal(champsEnAttente(racine, app).length, 1, 'modifié depuis');
});
