// Essais de Tuesday dans un vrai Grist (voir labo.cjs). Lancer d'abord `./test/grist/lancer-grist.sh`, puis `node test/grist/essais.cjs`.
//   TUESDAY_ESSAIS="statut,ajout" ne lance que les essais dont le nom contient l'un de ces mots.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { demarrer, creerDocument, ouvrir } = require('./labo.cjs');

const sortie = process.env.TUESDAY_CAPTURES || path.join(__dirname, 'captures');
fs.mkdirSync(sortie, { recursive: true });
const filtre = (process.env.TUESDAY_ESSAIS || '').split(',').map(x => x.trim()).filter(Boolean);
const resultats = [];
async function essai(nom, fn) {
  if (filtre.length && !filtre.some(m => nom.includes(m))) return;
  try { await fn(); resultats.push(true); process.stdout.write(`ok   ${nom}\n`); } catch (e) { resultats.push(false); process.stdout.write(`FAIL ${nom}\n     ${String(e.message).split('\n').slice(0, 14).join(' | ').slice(0, 1500)}\n`); }
}

const JOUR = 86400;
const D = iso => Date.parse(`${iso}T00:00:00Z`) / 1000;
const taches = {
  id: 'Taches',
  colonnes: [
    { id: 'Titre', type: 'Text' },
    { id: 'Statut', type: 'Choice', widgetOptions: { choices: ['À faire', 'En cours', 'Terminé'], choiceOptions: { 'En cours': { fillColor: '#FFE0B2', textColor: '#000000' }, 'Terminé': { fillColor: '#C8E6C9', textColor: '#000000' } } } },
    { id: 'Debut', type: 'Date' }, { id: 'Echeance', type: 'Date' },
    { id: 'Priorite', type: 'Choice', widgetOptions: { choices: ['Basse', 'Moyenne', 'Haute'] } },
  ],
  lignes: {
    Titre: ['Cadrer le projet', 'Maquettes', 'Développer', 'Tester'],
    Statut: ['Terminé', 'En cours', 'À faire', 'À faire'],
    Debut: [D('2026-10-26'), D('2026-11-02'), D('2026-11-09'), D('2026-11-16')],
    Echeance: [D('2026-10-30'), D('2026-11-06'), D('2026-11-13'), D('2026-11-20')],
    Priorite: ['Haute', 'Moyenne', 'Moyenne', 'Basse'],
  },
};

(async () => {
  const labo = await demarrer();
  const { page } = labo;
  const shot = (f, nom) => page.screenshot({ path: path.join(sortie, `grist-${nom}.png`) });
  const ouvrirTuesday = async (options = {}) => {
    const doc = await creerDocument(labo, { tables: [taches], ...options });
    const cadre = await ouvrir(labo, doc);
    return { doc, cadre };
  };
  // La mise en place s'ouvre au lancement par-dessus l'outil (onboarding v2) : on la valide, la table reconnue est celle du document.
  // Après la mise en place, Tuesday propose de se souvenir de la table dans le document (une table de plus : accord demandé) : « Plus tard » (Échap) par défaut, « Se souvenir » avec { souvenir: true }.
  const confirmer = async (cadre, { souvenir = false } = {}) => {
    await cadre.waitForSelector('#tu-mep .tu-mep-box', { state: 'visible' });
    await cadre.click('[data-geste="mep-principal"]');
    await cadre.waitForSelector('#pp-dialog-modal:not([hidden])');
    if (souvenir) await cadre.click('#pp-dialog-modal .pp-modal-primary'); else await cadre.press('body', 'Escape');
    await cadre.waitForSelector('#tu-mep .tu-mep-box', { state: 'hidden' });
    await cadre.waitForSelector('.tu-tableau');
  };

  await essai('premier lancement dans Grist : l\'outil lit la table reconnue derrière la mise en place, valider n\'écrit rien, aucune table créée', async () => {
    const { doc, cadre } = await ouvrirTuesday();
    await cadre.waitForSelector('#tu-mep .tu-mep-box', { state: 'visible' });
    await cadre.waitForSelector('.tu-ligne[data-id]');
    assert.equal(await cadre.locator('.tu-ligne[data-id]').count(), 4, 'les tâches se lisent déjà derrière la mise en place');
    assert.equal(await cadre.evaluate(() => typeof window.__tuesday), 'undefined', 'aucun point d\'accès global dans l\'app livrée');
    await confirmer(cadre);
    assert.equal(await cadre.locator('.tu-ligne[data-id]').count(), 4);
    assert.ok(!(await doc.api.tables(doc.id)).includes('Tuesday_Projects'), 'aucune table créée sans accord');
    // dates lues comme des jours civils (mesuré : onRecords rend des objets Date, fetchTable des secondes)
    await cadre.locator('.tu-ligne[data-id="3"] .tu-titre').click();
    await cadre.waitForSelector('.tu-fiche');
    assert.match(await cadre.textContent('.tu-fiche [data-champ="debut"]'), /9 nov/);
    await shot(cadre, 'tableau');
  });

  await essai('document neuf : créer la table, la garder pour l\'équipe ; le projet porte le nom accentué que la personne a vu, à la réouverture aussi', async () => {
    const doc = await creerDocument(labo, { tables: [{ id: 'Table1', colonnes: [{ id: 'A', type: 'Any' }] }] });
    const cadre = await ouvrir(labo, doc);
    await cadre.waitForSelector('[data-carte="creer"].est-actif');
    await cadre.click('[data-geste="mep-principal"]');
    await cadre.click('#pp-dialog-modal .pp-modal-primary');
    await pollEgal(async () => (await doc.api.table(doc.id, 'Tuesday_Projects')).map(r => `${r.fields.Name}|${r.fields.Source}`).join(), 'Tâches|Taches');
    assert.equal(await cadre.textContent('.tu-projet-nom'), 'Tâches');
    const rouvert = await ouvrir(labo, doc);
    await pollEgal(() => rouvert.textContent('.tu-projet-nom').catch(() => ''), 'Tâches');
  });

  await essai('réouverture : la table confirmée se retrouve même navigateur vidé (mémoire dans le document, accord demandé) ; sans accord, rien n\'est créé', async () => {
    const sans = await ouvrirTuesday();
    await confirmer(sans.cadre);
    assert.ok(!(await sans.doc.api.tables(sans.doc.id)).includes('Tuesday_Projects'), 'sans accord, aucune table créée');
    const { doc, cadre } = await ouvrirTuesday();
    await confirmer(cadre, { souvenir: true });
    await pollEgal(async () => (await doc.api.tables(doc.id)).includes('Tuesday_Projects'), true);
    await cadre.evaluate(() => localStorage.clear()); // le navigateur oublie tout
    const rouvert = await ouvrir(labo, doc);
    await rouvert.waitForSelector('.tu-tableau');
    await pollEgal(() => rouvert.locator('.tu-ligne[data-id]').count(), 4);
    await page.waitForTimeout(1500);
    assert.equal(await rouvert.locator('#tu-mep .tu-mep-box').isVisible(), false, 'la mise en place ne revient pas, cache vidé');
  });
  await essai('statut : le changement est écrit dans Grist, Ctrl+Z le défait, Ctrl+Y le refait', async () => {
    const { doc, cadre } = await ouvrirTuesday();
    await confirmer(cadre);
    await cadre.locator('.tu-ligne[data-id="3"] [data-champ="statut"]').click();
    await cadre.locator('.tu-menu-item', { hasText: 'En cours' }).click();
    const statut = async () => (await doc.api.table(doc.id, 'Taches')).find(r => r.id === 3).fields.Statut;
    await pollEgal(statut, 'En cours');
    await page.keyboard.press('Control+z');
    await pollEgal(statut, 'À faire');
    await page.keyboard.press('Control+y');
    await pollEgal(statut, 'En cours');
  });

  await essai('toujours enregistré : un titre tapé sans Entrée est écrit dans Grist au bout de 2,5 s, renommé par la suite de la frappe (une seule ligne) ; le titre de la fiche aussi', async () => {
    const { doc, cadre } = await ouvrirTuesday();
    await confirmer(cadre);
    const lignes = async () => (await doc.api.table(doc.id, 'Taches'));
    const avant = (await lignes()).length;
    const champ = cadre.locator('.tu-ajout-champ').first();
    await champ.click(); await page.keyboard.type('Relire le cahier');
    await pollEgal(async () => (await lignes()).length, avant + 1);
    await page.keyboard.type(' des charges');
    await pollEgal(async () => (await lignes()).some(r => r.fields.Titre === 'Relire le cahier des charges'), true);
    assert.equal((await lignes()).length, avant + 1, 'une seule ligne : renommée, pas recréée');
    assert.equal(await champ.inputValue(), 'Relire le cahier des charges', 'aucun caractère perdu');
    const id = (await lignes()).find(r => r.fields.Titre === 'Relire le cahier des charges').id;
    await champ.press('Enter');
    await cadre.locator(`.tu-ligne[data-id="${id}"] .tu-titre`).click();
    await cadre.waitForSelector('.tu-fiche');
    const titre = cadre.locator('[data-focus="fiche:titre"]');
    await titre.click(); await page.keyboard.press('End'); await page.keyboard.type(' (relu)');
    await pollEgal(async () => (await lignes()).find(r => r.id === id).fields.Titre, 'Relire le cahier des charges (relu)');
  });

  await essai('ajout rapide : la ligne naît dans Grist avec son identifiant réel, puis suppression avec accord', async () => {
    const { doc, cadre } = await ouvrirTuesday();
    await confirmer(cadre);
    const champ = cadre.locator('.tu-ajout-champ').first();
    await champ.fill('Livrer'); await champ.press('Enter');
    await pollEgal(async () => (await doc.api.table(doc.id, 'Taches')).some(r => r.fields.Titre === 'Livrer'), true);
    const id = (await doc.api.table(doc.id, 'Taches')).find(r => r.fields.Titre === 'Livrer').id;
    await cadre.waitForSelector(`.tu-ligne[data-id="${id}"]`);
    await cadre.locator(`.tu-ligne[data-id="${id}"] .tu-titre`).click();
    await cadre.waitForSelector('.tu-fiche');
    await cadre.click('.tu-fiche-tete [data-geste="supprimer"]');
    await page.waitForSelector('#pp-dialog-modal:not([hidden])', { state: 'attached' }).catch(() => {});
    await cadre.waitForSelector('#pp-dialog-modal:not([hidden])');
    await cadre.click('#pp-dialog-modal .pp-modal-primary, #pp-dialog-modal button:last-child');
    await pollEgal(async () => (await doc.api.table(doc.id, 'Taches')).some(r => r.fields.Titre === 'Livrer'), false);
  });

  await essai('changement fait dans Grist : repris par Tuesday sans rechargement', async () => {
    const { doc, cadre } = await ouvrirTuesday();
    await confirmer(cadre);
    await doc.api.actions(doc.id, [['UpdateRecord', 'Taches', 2, { Titre: 'Renommée dans Grist' }]]);
    await cadre.waitForSelector('.tu-ligne[data-id="2"]:has-text("Renommée dans Grist")');
  });

  await essai('couleurs : le choix « En cours » garde la couleur que Grist lui donne', async () => {
    const { cadre } = await ouvrirTuesday();
    await confirmer(cadre);
    const fond = await cadre.evaluate(() => getComputedStyle(document.querySelector('.tu-ligne[data-id="2"] .tu-pastille')).backgroundColor);
    assert.equal(fond, 'rgb(255, 224, 178)');
  });

  await essai('chronologie : déplacer une barre écrit des jours civils (secondes à minuit UTC) dans Grist', async () => {
    const { doc, cadre } = await ouvrirTuesday();
    await confirmer(cadre);
    await cadre.click('[data-vue="chronologie"]');
    await cadre.waitForSelector('.tu-barre-tache[data-id="3"]');
    // Les tâches de ce document sont en novembre 2026 : selon la date du jour la barre est hors de vue, ou collée sous la colonne des titres. On la ramène au milieu de la zone qui défile.
    await cadre.locator('.tu-barre-tache[data-id="3"]').scrollIntoViewIfNeeded();
    await cadre.evaluate(() => {
      const barre = document.querySelector('.tu-barre-tache[data-id="3"]');
      let zone = barre.parentElement;
      while (zone && zone.scrollWidth <= zone.clientWidth) zone = zone.parentElement;
      if (zone) zone.scrollLeft += barre.getBoundingClientRect().left - (zone.getBoundingClientRect().left + zone.clientWidth / 2);
    });
    const cadreEl = await cadre.locator('.tu-barre-tache[data-id="3"]').boundingBox();
    // boundingBox d'un élément d'un cadre rend déjà des coordonnées de la page : pas de décalage à ajouter.
    const h = { x: 0, y: 0 };
    await page.mouse.move(h.x + cadreEl.x + cadreEl.width / 2, h.y + cadreEl.y + cadreEl.height / 2);
    await page.mouse.down();
    await page.mouse.move(h.x + cadreEl.x + cadreEl.width / 2 + 36, h.y + cadreEl.y + cadreEl.height / 2, { steps: 6 });
    await page.mouse.up();
    await pollEgal(async () => (await doc.api.table(doc.id, 'Taches')).find(r => r.id === 3).fields.Echeance !== D('2026-11-13'), true);
    const r = (await doc.api.table(doc.id, 'Taches')).find(x => x.id === 3).fields;
    assert.equal(r.Debut % JOUR, 0); assert.equal(r.Echeance % JOUR, 0);
    assert.equal((r.Echeance - D('2026-11-13')) / JOUR, (r.Debut - D('2026-11-09')) / JOUR, 'début et échéance bougent du même nombre de jours');
  });

  await essai('calendrier du kit : le module se monte sous la politique de l\'app, glisser un événement écrit des jours civils (minuit UTC) en gardant la durée', async () => {
    const { doc, cadre } = await ouvrirTuesday();
    await confirmer(cadre);
    await cadre.click('[data-vue="calendrier"]');
    // Les tâches de ce document sont en novembre 2026 : le calendrier s'ouvre sur le mois courant, on recule jusqu'à elles.
    for (let n = 0; n < 24 && await cadre.locator('.tu-cal .cal-evt[data-id="4"]').count() === 0; n++) await cadre.locator('.tu-cal .cal-fleche').first().click();
    await cadre.waitForSelector('.tu-cal .cal-evt[data-id="4"]');
    assert.notEqual(await cadre.evaluate(() => getComputedStyle(document.querySelector('.cal-evt')).backgroundColor), 'rgba(0, 0, 0, 0)', 'la feuille du kit est chargée');
    const avant = (await doc.api.table(doc.id, 'Taches')).find(r => r.id === 4).fields;
    await cadre.locator('.cal-evt[data-id="4"]').first().dragTo(cadre.locator('.cal-num[data-jour="2026-11-26"]'));
    await pollEgal(async () => (await doc.api.table(doc.id, 'Taches')).find(r => r.id === 4).fields.Echeance !== avant.Echeance, true);
    const r = (await doc.api.table(doc.id, 'Taches')).find(x => x.id === 4).fields;
    assert.equal(r.Debut % JOUR, 0); assert.equal(r.Echeance % JOUR, 0);
    assert.equal(r.Echeance - r.Debut, avant.Echeance - avant.Debut, 'la durée est gardée');
  });

  await essai('kanban : le glisser-déposer HTML5 marche dans le cadre de Grist et écrit le statut', async () => {
    const { doc, cadre } = await ouvrirTuesday();
    await confirmer(cadre);
    await cadre.click('[data-vue="kanban"]');
    await cadre.waitForSelector('.tu-kanban');
    await cadre.dragAndDrop('.tu-carte[data-id="4"]', '.tu-colonne[data-statut="En cours"] .tu-colonne-corps', { targetPosition: { x: 40, y: 8 } });
    await pollEgal(async () => (await doc.api.table(doc.id, 'Taches')).find(r => r.id === 4).fields.Statut, 'En cours');
  });

  await essai('Garder pour l\'équipe : Tuesday_Projects créée après accord, identifiant réel relu, projet retrouvé à la réouverture', async () => {
    const { doc, cadre } = await ouvrirTuesday();
    await confirmer(cadre);
    await cadre.click('.tu-projet'); await cadre.click('.tu-menu-item:has-text("Garder pour l\'équipe")');
    await cadre.waitForSelector('#pp-dialog-modal:not([hidden])');
    await cadre.fill('#pp-dialog-modal input', 'Lancement');
    await cadre.click('#pp-dialog-modal .pp-modal-primary, #pp-dialog-modal button:last-child');
    await cadre.waitForSelector('#pp-dialog-modal:not([hidden]) .pp-dialog-message:not([hidden])');
    assert.match(await cadre.textContent('#pp-dialog-modal .gf-tables li'), /^Tuesday_Projects/);
    await cadre.click('#pp-dialog-modal .pp-modal-primary, #pp-dialog-modal button:last-child');
    await pollEgal(async () => (await doc.api.tables(doc.id)).includes('Tuesday_Projects'), true);
    const lignes = await doc.api.table(doc.id, 'Tuesday_Projects');
    assert.equal(lignes.length, 1);
    assert.equal(lignes[0].fields.Name, 'Lancement');
    const ouvert = await ouvrir(labo, doc);
    await ouvert.waitForSelector('.tu-tableau');
    await pollEgal(() => ouvert.locator('.tu-ligne[data-id]').count(), 4); // rouvert directement sur le projet enregistré (les lignes arrivent après le tableau)
  });

  await essai('fichiers liés : dans Grist seul (hors GFS), « Lier un fichier » est grisé avec sa raison, jamais masqué', async () => {
    const { cadre } = await ouvrirTuesday();
    await confirmer(cadre);
    await cadre.locator('.tu-ligne[data-id="2"] .tu-titre').click();
    await cadre.waitForSelector('.tu-fiche');
    assert.equal(await cadre.getAttribute('[data-geste="lier"]', 'aria-disabled'), 'true');
    assert.match(await cadre.getAttribute('[data-geste="lier"]', 'title'), /Grist Factory Suite/);
  });

  await essai('dépendances : choisir un prédécesseur dans la fiche écrit la liste de références dans Grist, Ctrl+Z la défait, la chronologie trace la flèche', async () => {
    const avec = { ...taches, colonnes: [...taches.colonnes, { id: 'Predecesseurs', type: 'RefList:Taches' }] };
    const { doc, cadre } = await ouvrirTuesday({ tables: [avec] });
    await confirmer(cadre);
    await cadre.locator('.tu-ligne[data-id="3"] .tu-titre').click();
    await cadre.waitForSelector('.tu-fiche [data-champ="predecesseurs"]');
    await cadre.click('.tu-fiche [data-champ="predecesseurs"]');
    await cadre.locator('.tu-menu [role^="menuitemcheckbox"]', { hasText: 'Maquettes' }).click();
    await pollEgal(async () => JSON.stringify((await doc.api.table(doc.id, 'Taches')).find(r => r.id === 3).fields.Predecesseurs), '["L",2]');
    await page.keyboard.press('Escape');
    await cadre.click('[data-vue="chronologie"]');
    await cadre.waitForSelector('.tu-fleche');
    assert.equal(await cadre.locator('.tu-fleche').count(), 1);
    await page.keyboard.press('Control+z');
    await pollEgal(async () => JSON.stringify((await doc.api.table(doc.id, 'Taches')).find(r => r.id === 3).fields.Predecesseurs ?? null), 'null');
  });

  await essai('commentaires : la table Tuesday_Comments naît à l\'accord, ses colonnes ont les bons types, le commentaire est écrit puis retiré, Annuler le remet', async () => {
    const { doc, cadre } = await ouvrirTuesday();
    await confirmer(cadre);
    await cadre.locator('.tu-ligne[data-id="2"] .tu-titre').click();
    await cadre.waitForSelector('[data-section="commentaires"]');
    assert.equal((await doc.api.tables(doc.id)).includes('Tuesday_Comments'), false);
    await cadre.fill('[data-ajout="commentaire:2"]', 'Maquettes relues');
    await cadre.press('[data-ajout="commentaire:2"]', 'Control+Enter');
    await cadre.waitForSelector('#pp-dialog-modal:not([hidden])');
    await cadre.click('#pp-dialog-modal .pp-modal-primary');
    await pollEgal(async () => (await doc.api.tables(doc.id)).includes('Tuesday_Comments'), true);
    const types = Object.fromEntries((await doc.api.colonnes(doc.id, 'Tuesday_Comments')).map(c => [c.id, c.fields.type]));
    assert.deepEqual(types, { Table: 'Text', Row: 'Int', Author: 'Text', Email: 'Text', Body: 'Text', CreatedAt: 'DateTime:UTC' });
    await pollEgal(async () => (await doc.api.table(doc.id, 'Tuesday_Comments')).length, 1);
    const [ligne] = await doc.api.table(doc.id, 'Tuesday_Comments');
    assert.equal(ligne.fields.Table, 'Taches'); assert.equal(ligne.fields.Row, 2); assert.equal(ligne.fields.Body, 'Maquettes relues');
    assert.ok(Math.abs(ligne.fields.CreatedAt - Date.now() / 1000) < 120, 'l\'instant est celui de maintenant, en secondes');
    await cadre.waitForSelector('.tu-commentaire');
    await shot(null, 'commentaires');
    await cadre.click('[data-geste="commentaire-retirer"]');
    await pollEgal(async () => (await doc.api.table(doc.id, 'Tuesday_Comments')).length, 0);
    await cadre.waitForSelector('[data-geste="annuler"]:not([aria-disabled])'); // l'historique est prêt un instant après Grist
    await page.keyboard.press('Control+z');
    await pollEgal(async () => (await doc.api.table(doc.id, 'Tuesday_Comments')).length, 1);
  });

  await essai('actions groupées : cocher deux tâches, un statut pour les deux écrit une seule demande dans Grist, Annuler les défait ; supprimer les deux d\'un coup, Annuler les rend', async () => {
    const { doc, cadre } = await ouvrirTuesday();
    await confirmer(cadre);
    await cadre.locator('[data-coche="3"]').click();
    await cadre.locator('[data-coche="4"]').click();
    await cadre.waitForSelector('.tu-lot[data-lot="2"]');
    await cadre.click('[data-geste="lot-statut"]');
    await cadre.locator('.tu-menu-item', { hasText: 'En cours' }).click();
    const statuts = async () => (await doc.api.table(doc.id, 'Taches')).filter(r => [3, 4].includes(r.id)).map(r => r.fields.Statut);
    await pollEgal(async () => JSON.stringify(await statuts()), '["En cours","En cours"]');
    await cadre.waitForSelector('[data-geste="annuler"]:not([aria-disabled])');
    await page.keyboard.press('Control+z');
    await pollEgal(async () => JSON.stringify(await statuts()), '["À faire","À faire"]');
    await cadre.click('[data-geste="lot-supprimer"]');
    await cadre.waitForSelector('#pp-dialog-modal:not([hidden])');
    await cadre.click('#pp-dialog-modal .pp-modal-confirm-danger');
    await pollEgal(async () => (await doc.api.table(doc.id, 'Taches')).length, 2);
    await cadre.waitForSelector('[data-geste="annuler"]:not([aria-disabled])');
    await page.keyboard.press('Control+z');
    await pollEgal(async () => (await doc.api.table(doc.id, 'Taches')).length, 4);
    assert.deepEqual((await doc.api.table(doc.id, 'Taches')).map(r => r.fields.Titre).sort(), ['Cadrer le projet', 'Développer', 'Maquettes', 'Tester']);
  });

  await essai('Voir dans Grist : le curseur de Grist va sur la ligne de la tâche (Grist le redit au widget par onRecord)', async () => {
    const { cadre } = await ouvrirTuesday();
    await confirmer(cadre);
    await cadre.locator('.tu-ligne[data-id="3"] .tu-titre').click();
    await cadre.waitForSelector('.tu-fiche');
    assert.equal(await cadre.getAttribute('[data-geste="voir-dans-grist"]', 'aria-disabled'), null);
    await cadre.evaluate(() => { window.grist.onRecord(r => { window.__curseur = r?.id ?? null; }, { keepEncoded: true }); }); // le curseur de la vue, tel que Grist le donne au widget
    await cadre.click('[data-geste="voir-dans-grist"]');
    await pollEgal(() => cadre.evaluate(() => window.__curseur), 3);
  });

  await essai('accès non accordé : l\'écran d\'attente dit quoi faire', async () => {
    const { cadre } = await ouvrirTuesday({ acces: 'none' });
    await cadre.waitForSelector('#tu-mep .tu-mep-box', { state: 'visible', timeout: 15000 });
    assert.match(await cadre.textContent('#tu-mep .tu-mep-box'), /accès/i);
    assert.deepEqual(labo.violations.filter(v => /Access not granted/.test(v)), [], 'le refus d\'accès est rattrapé, pas une exception de page');
    assert.ok(labo.violations.every(v => /Access not granted/.test(v)) === false || labo.violations.length === 0, 'le refus d\'accès est rattrapé, pas une exception de page');
  });

  await essai('aucune erreur de page ni de politique de sécurité', async () => {
    assert.deepEqual(labo.violations, []);
  });

  // Deux projets enregistrés dans Tuesday_Projects (écrits comme Tuesday les écrit), pour « Mon travail », les suivantes et le point d'équipe.
  const deuxProjets = async () => {
    const { COLONNES_PROJETS, versLigne } = await import('../../js/core/projet.js');
    const avecDeps = nom => ({ id: nom, colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Statut', type: 'Choice', widgetOptions: { choices: ['À faire', 'En cours', 'Terminé'] } }, { id: 'Debut', type: 'Date' }, { id: 'Echeance', type: 'Date' }, { id: 'Predecesseurs', type: `RefList:${nom}` }],
      lignes: { Titre: ['Fondations', 'Charpente', 'Toiture'], Statut: ['En cours', 'À faire', 'À faire'], Debut: [D('2026-12-20'), D('2026-12-22'), D('2026-12-30')], Echeance: [D('2026-12-24'), D('2026-12-23'), D('2026-12-31')], Predecesseurs: [null, ['L', 1], ['L', 2]] } });
    const mapping = { titre: 'Titre', statut: 'Statut', debut: 'Debut', echeance: 'Echeance', predecesseurs: 'Predecesseurs' };
    const lignes = ['Chantier', 'Marketing'].map(nom => versLigne({ nom, source: nom === 'Chantier' ? 'Chantier' : 'Marketing', mapping }, 1798000000));
    const projets = { id: 'Tuesday_Projects', colonnes: COLONNES_PROJETS.map(([id, type]) => ({ id, type })), lignes: Object.fromEntries(COLONNES_PROJETS.map(([id]) => [id, lignes.map(l => l[id])])) };
    return creerDocument(labo, { tables: [avecDeps('Chantier'), avecDeps('Marketing'), projets], tableWidget: 'Chantier' }).then(async doc => ({ doc, cadre: await ouvrir(labo, doc) }));
  };

  await essai('décaler les suivantes dans Grist : les dates de la suivante s\'écrivent en une demande, Ctrl+Z les remet', async () => {
    const { doc, cadre } = await deuxProjets();
    await cadre.waitForSelector('.tu-ligne[data-id="1"]');
    await cadre.locator('.tu-ligne[data-id="1"]').focus();
    await page.keyboard.press('Enter');
    await cadre.waitForSelector('[data-geste="decaler-suivantes"]');
    assert.match(await cadre.textContent('[data-geste="decaler-suivantes"]'), /\(1\)/, 'seule la charpente doit bouger : la toiture commence déjà bien après');
    const dates = async id => { const r = (await doc.api.table(doc.id, 'Chantier')).find(x => x.id === id); return `${r.fields.Debut}/${r.fields.Echeance}`; };
    await cadre.click('[data-geste="decaler-suivantes"]');
    await pollEgal(() => dates(2), `${D('2026-12-25')}/${D('2026-12-26')}`);
    assert.equal(await dates(3), `${D('2026-12-30')}/${D('2026-12-31')}`, 'la toiture commence après la nouvelle fin de la charpente : elle ne bouge pas');
    await page.keyboard.press('Control+z');
    await pollEgal(() => dates(2), `${D('2026-12-22')}/${D('2026-12-23')}`);
  });

  await essai('mon travail et point d\'équipe dans Grist : les deux projets sont lus sans rien écrire, un projet s\'ouvre depuis la page, le point se montre', async () => {
    const { doc, cadre } = await deuxProjets();
    await cadre.waitForSelector('.tu-ligne[data-id="1"]');
    const avant = JSON.stringify([await doc.api.table(doc.id, 'Chantier'), await doc.api.table(doc.id, 'Marketing'), await doc.api.table(doc.id, 'Tuesday_Projects')]);
    await cadre.click('.tu-projet');
    await cadre.locator('.tu-menu-item', { hasText: 'Mon travail' }).click();
    await cadre.waitForSelector('[data-bloc="sans-personne"]');
    assert.equal(await cadre.locator('[data-bloc="sans-personne"] [data-geste="travail-ouvrir-projet"]').count(), 2, 'sans adresse ni « Je suis… », les deux projets le disent');
    await shot(cadre, 'mon-travail');
    await cadre.click('[data-geste="travail-retour"]');
    await cadre.click('.tu-projet');
    await cadre.locator('.tu-menu-item', { hasText: 'Portefeuille' }).click();
    await cadre.waitForSelector('.tu-porte-table tbody tr');
    assert.equal(await cadre.locator('.tu-porte-table tbody tr').count(), 2, 'les deux projets enregistrés ont leur ligne');
    assert.equal(await cadre.locator('.tu-porte-table tbody tr', { hasText: 'Marketing' }).locator('[data-colonne="ouvertes"]').first().textContent(), String((await doc.api.table(doc.id, 'Marketing')).filter(r => r.fields.Statut !== 'Terminé').length));
    await shot(cadre, 'portefeuille');
    await cadre.click('[data-geste="travail-retour"]');
    await cadre.click('.tu-projet');
    await cadre.locator('.tu-menu-item', { hasText: 'Mon travail' }).click();
    await cadre.waitForSelector('[data-bloc="sans-personne"]');
    await cadre.locator('[data-geste="travail-ouvrir-projet"]', { hasText: 'Marketing' }).click();
    await cadre.waitForSelector('.tu-tableau');
    assert.equal(await cadre.textContent('.tu-projet-nom'), 'Marketing');
    await cadre.click('.tu-projet');
    await cadre.locator('.tu-menu-item', { hasText: 'Point d\'équipe' }).click();
    await cadre.waitForSelector('.tu-point [data-rubrique]');
    assert.equal(await cadre.locator('[data-rubrique]').count(), 5);
    assert.match(await cadre.textContent('[data-chiffres="oui"]'), /3 tâches/);
    await shot(cadre, 'point');
    assert.equal(JSON.stringify([await doc.api.table(doc.id, 'Chantier'), await doc.api.table(doc.id, 'Marketing'), await doc.api.table(doc.id, 'Tuesday_Projects')]), avant, 'rien n\'a été écrit');
  });

  await essai('coller un tableur dans Grist : trois lignes deviennent trois lignes de la table (statut et échéance écrits), Annuler les retire', async () => {
    const { doc, cadre } = await ouvrirTuesday();
    await confirmer(cadre);
    await cadre.waitForSelector('input[data-ajout]');
    await cadre.evaluate(t => { const champ = document.querySelector('input[data-ajout]'); champ.focus(); const dt = new DataTransfer(); dt.setData('text/plain', t); champ.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }, 'Collée A\tEn cours\t24/12/2027\nCollée B\nCollée C\tTerminé');
    await cadre.waitForSelector('#pp-dialog-modal:not([hidden]):has-text("collées")');
    await cadre.click('#pp-dialog-modal .pp-modal-primary');
    const lignes = async () => (await doc.api.table(doc.id, 'Taches')).filter(r => String(r.fields.Titre).startsWith('Collée'));
    await pollEgal(async () => (await lignes()).length, 3);
    const [a, b, c] = await lignes();
    assert.deepEqual([a.fields.Statut, a.fields.Echeance, c.fields.Statut], ['En cours', D('2027-12-24'), 'Terminé']);
    assert.equal(b.fields.Titre, 'Collée B');
    await cadre.click('[data-geste="annuler"]');
    await pollEgal(async () => (await lignes()).length, 0);
  });

  await essai('journal des changements dans Grist : la colonne Kind s\'ajoute à Tuesday_Comments à l\'accord, un statut se note dans la même demande, Ctrl+Z l\'enlève', async () => {
    const { doc, cadre } = await ouvrirTuesday();
    await confirmer(cadre);
    await cadre.locator('.tu-ligne[data-id="2"]').click();
    await cadre.waitForSelector('[data-section="commentaires"]');
    await cadre.fill('[data-ajout="commentaire:2"]', 'Avant le journal');
    await cadre.press('[data-ajout="commentaire:2"]', 'Control+Enter');
    await cadre.click('#pp-dialog-modal .pp-modal-primary');
    await pollEgal(async () => (await doc.api.tables(doc.id)).includes('Tuesday_Comments'), true);
    const colonnes = async () => (await doc.api.colonnes(doc.id, 'Tuesday_Comments')).map(c => c.id);
    assert.equal((await colonnes()).includes('Kind'), false, 'pas de colonne avant l\'accord du journal');
    await cadre.click('[data-geste="journal-activer"]');
    await cadre.waitForSelector('#pp-dialog-modal:not([hidden]):has-text("journal")');
    await cadre.click('#pp-dialog-modal .pp-modal-primary');
    await pollEgal(async () => (await colonnes()).includes('Kind'), true);
    await cadre.click('.tu-fiche [data-champ="statut"]');
    await cadre.locator('.tu-menu-item', { hasText: 'Terminé' }).click();
    const notes = async () => (await doc.api.table(doc.id, 'Tuesday_Comments')).filter(r => r.fields.Kind === 'change');
    await pollEgal(async () => (await notes()).length, 1);
    const [n] = await notes();
    assert.equal(n.fields.Table, 'Taches'); assert.equal(n.fields.Row, 2);
    assert.deepEqual(JSON.parse(n.fields.Body), { field: 'status', from: 'En cours', to: 'Terminé' });
    await cadre.waitForSelector('.tu-journal-entree');
    await shot(null, 'journal');
    await page.keyboard.press('Control+z');
    await pollEgal(async () => (await notes()).length, 0);
    await pollEgal(async () => (await doc.api.table(doc.id, 'Taches')).find(r => r.id === 2).fields.Statut, 'En cours');
  });

  await essai('type de ligne dans Grist : une colonne « Type » se lit avec ses choix, la fiche écrit « Risque » dans la cellule, aucune table ni colonne créée', async () => {
    const doc = await creerDocument(labo, { tables: [taches] });
    const widgetOptions = JSON.stringify({ choices: ['Tâche', 'Jalon', 'Décision', 'Risque'] });
    await doc.api.actions(doc.id, [['AddColumn', 'Taches', 'Type', { type: 'Choice', widgetOptions }], ['UpdateRecord', 'Taches', 3, { Type: 'Jalon' }]]);
    const cadre = await ouvrir(labo, doc);
    await confirmer(cadre);
    await cadre.waitForSelector('.tu-ligne[data-id="3"] .tu-type[data-sens="jalon"]');
    const colonnes = async () => (await doc.api.colonnes(doc.id, 'Taches')).map(c => c.id).join();
    const avant = await colonnes();
    await cadre.locator('.tu-ligne[data-id="2"]').focus();
    await cadre.press('.tu-ligne[data-id="2"]', 'Enter');
    await cadre.click('.tu-fiche [data-champ="type"] button');
    await cadre.locator('.tu-menu-item', { hasText: 'Risque' }).click();
    await pollEgal(async () => (await doc.api.table(doc.id, 'Taches')).find(r => r.id === 2).fields.Type, 'Risque');
    await cadre.waitForSelector('.tu-ligne[data-id="2"] .tu-type[data-sens="risque"]');
    await shot(cadre, 'type');
    await cadre.press('body', 'Escape');
    await cadre.click('.tu-projet');
    await cadre.locator('.tu-menu-item', { hasText: 'Feuille de route' }).click();
    await cadre.waitForSelector('.tu-route-phase .tu-route-jalon');
    assert.equal(await cadre.locator('.tu-route-jalon[data-id="3"]').count(), 1);
    await shot(cadre, 'route');
    assert.equal(await colonnes(), avant);
    assert.deepEqual((await doc.api.tables(doc.id)).filter(n => n.startsWith('Tuesday_')), []);
  });

  await essai('modèle de départ dans Grist : « Projet avec comités » crée la table avec ses choix et ses 14 lignes, et Tuesday la montre avec ses jalons', async () => {
    const { doc, cadre } = await ouvrirTuesday();
    await confirmer(cadre);
    await cadre.click('.tu-projet');
    await cadre.locator('.tu-menu-item', { hasText: 'depuis un modèle' }).click();
    await cadre.waitForSelector('[data-mep="modele"]');
    await cadre.fill('[data-mep="nom"]', 'Comites');
    await cadre.click('[data-geste="mep-principal"]');
    await pollEgal(async () => (await doc.api.tables(doc.id)).includes('Comites'), true);
    await pollEgal(async () => (await doc.api.table(doc.id, 'Comites')).length, 14);
    const premiere = (await doc.api.table(doc.id, 'Comites'))[2].fields;
    assert.deepEqual([premiere.Titre, premiere.Type, premiere.Phase], ['COPIL de lancement', 'Jalon', 'Cadrage']);
    await cadre.waitForSelector('#pp-dialog-modal:not([hidden])');
    await cadre.press('body', 'Escape');
    await cadre.waitForSelector('.tu-type[data-sens="jalon"]');
    await shot(cadre, 'modele');
  });

  await essai('vues de l\'équipe dans Grist : la colonne « Views » naît à l\'accord dans Tuesday_Projects, la vue s\'y écrit, Annuler la retire', async () => {
    const { doc, cadre } = await ouvrirTuesday();
    await confirmer(cadre, { souvenir: true });
    await pollEgal(async () => (await doc.api.tables(doc.id)).includes('Tuesday_Projects'), true);
    const colonnes = async () => (await doc.api.colonnes(doc.id, 'Tuesday_Projects')).map(c => c.id);
    assert.equal((await colonnes()).includes('Views'), false);
    await cadre.click('.tu-barre button[title="Affichage"]');
    await cadre.locator('.tu-menu-item', { hasText: 'Enregistrer cette vue' }).click();
    await cadre.fill('#pp-dialog-modal input', 'Équipe');
    await cadre.click('#pp-dialog-modal .pp-modal-primary');
    await cadre.waitForSelector('#pp-dialog-modal:not([hidden]):has-text("Views")');
    await cadre.click('#pp-dialog-modal .pp-modal-primary');
    const vues = async () => (await doc.api.table(doc.id, 'Tuesday_Projects'))[0].fields.Views || '';
    await pollEgal(async () => (await vues()).includes('Équipe'), true);
    assert.ok((await colonnes()).includes('Views'));
    await cadre.click('[data-geste="annuler"]');
    await pollEgal(async () => await vues(), '');
  });

  await essai('suivi dans Grist : les colonnes du prévu et du temps naissent dans la table après accord, avec leurs types ; l\'écart se voit ; Annuler les retire tant qu\'elles sont vides', async () => {
    const { doc, cadre } = await ouvrirTuesday();
    await confirmer(cadre);
    const colonnes = async () => Object.fromEntries((await doc.api.colonnes(doc.id, 'Taches')).map(c => [c.id, c.fields]));
    await cadre.click('.tu-ligne[data-id="2"] .tu-col-titre');
    await cadre.click('[data-geste="colonnes-suivi"]');
    await cadre.click('#tu-options [data-geste="colonnes-ok"]');
    await pollEgal(async () => Boolean((await colonnes()).Temps_passe), true);
    const c = await colonnes();
    assert.deepEqual([c.Debut_prevu.type, c.Echeance_prevue.type, c.Temps_passe.type, c.Echeance_prevue.label], ['Date', 'Date', 'Numeric', 'Échéance prévue']);
    await cadre.click('[data-geste="annuler"]');
    await pollEgal(async () => Boolean((await colonnes()).Temps_passe), false);
    await cadre.click('[data-geste="retablir"]');
    await pollEgal(async () => Boolean((await colonnes()).Temps_passe), true);
    await cadre.click('[data-geste="reprendre-prevu"]');
    await pollEgal(async () => (await doc.api.table(doc.id, 'Taches'))[1].fields.Echeance_prevue, D('2026-11-06'));
    await doc.api.actions(doc.id, [['UpdateRecord', 'Taches', 2, { Echeance: D('2026-11-10') }]]);
    await cadre.waitForSelector('.tu-ligne[data-id="2"] .tu-glisse:has-text("+4 j")');
    await cadre.fill('.tu-previsions input[type="number"]', '2.5');
    await cadre.press('.tu-previsions input[type="number"]', 'Enter');
    await pollEgal(async () => (await doc.api.table(doc.id, 'Taches'))[1].fields.Temps_passe, 2.5);
  });

  await essai('structure dans Grist : la colonne « Statut » et la table renommées sont suivies sans rechargement ; une colonne supprimée est dite', async () => {
    const { doc, cadre } = await ouvrirTuesday();
    await confirmer(cadre);
    await doc.api.actions(doc.id, [['RenameColumn', 'Taches', 'Statut', 'Etat']]);
    await doc.api.actions(doc.id, [['UpdateRecord', 'Taches', 2, { Titre: 'Après renommage' }]]);
    await cadre.waitForSelector('.tu-ligne[data-id="2"]:has-text("Après renommage")');
    await cadre.waitForSelector('.tu-ligne[data-id="2"] .tu-col-statut:has-text("En cours")', { timeout: 30000 });
    await doc.api.actions(doc.id, [['RemoveColumn', 'Taches', 'Echeance']]);
    await cadre.waitForSelector('[data-bandeau="relier"]', { timeout: 30000 });
  });

  await essai('copie dans Grist : dupliquer écrit une ligne de plus, avec les mêmes dates et statut, Annuler la retire', async () => {
    const { doc, cadre } = await ouvrirTuesday();
    await confirmer(cadre);
    await cadre.click('.tu-ligne[data-id="2"] .tu-col-titre');
    await cadre.click('.tu-fiche [data-geste="dupliquer"]');
    const lignes = () => doc.api.table(doc.id, 'Taches');
    await pollEgal(async () => (await lignes()).length, 5);
    const copie = (await lignes())[4].fields;
    assert.deepEqual([copie.Titre, copie.Statut, copie.Debut, copie.Echeance], ['Maquettes (copie)', 'En cours', D('2026-11-02'), D('2026-11-06')]);
    await cadre.click('[data-geste="annuler"]');
    await pollEgal(async () => (await lignes()).length, 4);
  });

  await essai('ligne liée dans Grist : une colonne Référence se suit depuis la fiche, avec le retour', async () => {
    const equipe = { id: 'Equipe', colonnes: [{ id: 'Nom', type: 'Text' }, { id: 'Metier', type: 'Text' }], lignes: { Nom: ['A. Test'], Metier: ['Pilote'] } };
    const doc = await creerDocument(labo, { tables: [equipe, taches], tableWidget: 'Taches' });
    await doc.api.actions(doc.id, [['AddVisibleColumn', 'Taches', 'Qui', { type: 'Ref:Equipe', isFormula: false }], ['UpdateRecord', 'Taches', 2, { Qui: 1 }]]);
    const cadre = await ouvrir(labo, doc);
    await confirmer(cadre);
    await cadre.click('.tu-ligne[data-id="2"] .tu-col-titre');
    await cadre.click('.tu-fiche [data-liee="Equipe:1"]');
    await cadre.waitForSelector('.tu-liee:has-text("Pilote")');
    await cadre.click('[data-fil="0"]');
    await cadre.waitForSelector('.tu-liee', { state: 'detached' });
  });

  await essai('kanban dans Grist : « + Statut » écrit le choix dans la colonne en gardant les couleurs ; Annuler le retire', async () => {
    const { doc, cadre } = await ouvrirTuesday();
    await confirmer(cadre);
    const options = async () => JSON.parse((await doc.api.colonnes(doc.id, 'Taches')).find(c => c.id === 'Statut').fields.widgetOptions);
    await cadre.click('[data-vue="kanban"]');
    await cadre.click('[data-geste="ajouter-statut"]');
    await cadre.fill('#pp-dialog-modal input', 'En attente');
    await cadre.click('#pp-dialog-modal .pp-modal-primary');
    await cadre.waitForSelector('.tu-colonne[data-statut="En attente"]');
    await pollEgal(async () => (await options()).choices.join(), 'À faire,En cours,Terminé,En attente');
    assert.equal((await options()).choiceOptions['En cours'].fillColor, '#FFE0B2');
    await cadre.click('[data-geste="annuler"]');
    await pollEgal(async () => (await options()).choices.join(), 'À faire,En cours,Terminé');
  });

  await essai('page dans Grist : « Ouvrir cette page sur ce projet » pose un réglage de la vue, que Grist garde quand la page est enregistrée', async () => {
    const { doc, cadre } = await ouvrirTuesday();
    await confirmer(cadre, { souvenir: true });
    await pollEgal(async () => (await doc.api.tables(doc.id)).includes('Tuesday_Projects') && (await doc.api.table(doc.id, 'Tuesday_Projects')).length, 1);
    await cadre.waitForSelector('.tu-etat:has-text("gardé")');
    await cadre.click('.tu-projet');
    await cadre.locator('.tu-menu-item', { hasText: 'Ouvrir cette page sur ce projet' }).click();
    await cadre.waitForSelector('.tu-etat:has-text("enregistrer la page")');
    const options = async () => (await doc.api.appeler(`/docs/${doc.id}/sql?q=${encodeURIComponent('select options from _grist_Views_section')}`)).corps.records.map(r => r.fields.options).join(' ');
    const avant = await options();
    const bouton = page.locator('.test-section-menu-small-btn-save, .test-section-menu-btn-save').first();
    const aEnregistrer = await bouton.isVisible({ timeout: 4000 }).catch(() => false);
    if (aEnregistrer) await bouton.click();
    await pollEgal(async () => (await options()).includes('tuesday_project'), true);
    process.stdout.write(`     avant le bouton de Grist : ${avant.includes('tuesday_project') ? 'déjà écrit' : 'pas encore écrit'} ; bouton d'enregistrement de Grist : ${aEnregistrer ? 'oui' : 'non'}\n`);
  });

  await labo.fermer();
  const bons = resultats.filter(Boolean).length;
  process.stdout.write(`\n${bons}/${resultats.length} essais dans Grist\n`);
  process.exit(bons === resultats.length ? 0 : 1);

  async function pollEgal(lire, attendu, delai = 8000) {
    const fin = Date.now() + delai;
    let v;
    while (Date.now() < fin) { v = await lire(); if (v === attendu) return; await new Promise(r => setTimeout(r, 200)); }
    assert.equal(v, attendu);
  }
})();
