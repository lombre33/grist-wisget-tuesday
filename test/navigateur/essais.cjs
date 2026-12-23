// Essais dans un vrai navigateur (Chromium, Playwright préinstallé) : le panneau de référence de Grist (700 × 400), clair et sombre, français et anglais, souris et clavier, sous la
// politique de sécurité de l'app (aucune violation). La page tourne en démonstration (notre port, pas Grist) : ce qui dépend de ce que Grist envoie se mesure dans un vrai Grist.
//   node test/navigateur/essais.cjs           (captures dans test/navigateur/captures/, ou TUESDAY_CAPTURES)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const racine = path.resolve(__dirname, '../..');
const sortie = process.env.TUESDAY_CAPTURES || path.join(__dirname, 'captures');
fs.mkdirSync(sortie, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };

function serveur() {
  return new Promise(resolve => {
    const s = http.createServer((req, res) => {
      const url = new URL(req.url, 'http://x');
      if (url.pathname === '/' || url.pathname === '/index.html') {
        // La page de l'app, avec l'entrée de la suite rapide (port de test en mémoire) à la place de js/main.js.
        const page = fs.readFileSync(path.join(racine, 'index.html'), 'utf8').replace(/src="js\/main\.js[^"]*"/, 'src="test/navigateur/demo-main.js"');
        res.writeHead(200, { 'Content-Type': TYPES['.html'] }); res.end(page); return;
      }
      const f = path.join(racine, url.pathname === '/livre.html' ? 'index.html' : decodeURIComponent(url.pathname)); // /livre.html : la page telle qu'elle est livrée
      if (!f.startsWith(racine) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(res);
    }).listen(0, () => resolve(s));
  });
}

const resultats = [];
// TUESDAY_ESSAIS="barre,kanban" ne lance que les essais dont le nom contient l'un de ces mots (comme test/grist/essais.cjs).
const filtre = (process.env.TUESDAY_ESSAIS || '').split(',').map(x => x.trim()).filter(Boolean);
async function essai(nom, fn) {
  if (filtre.length && !filtre.some(m => nom.includes(m))) return;
  try { await fn(); resultats.push([true, nom]); process.stdout.write(`ok   ${nom}\n`); } catch (e) { resultats.push([false, nom]); process.stdout.write(`FAIL ${nom}\n     ${String(e.message).split('\n').slice(0, process.env.TUESDAY_DETAIL ? 40 : 1).join(' | ')}\n`); }
}

(async () => {
  const s = await serveur();
  const base = `http://localhost:${s.address().port}/index.html`;
  const b = await chromium.launch();
  const violations = [];
  async function page(options = {}) {
    const ctx = await b.newContext({ viewport: { width: options.largeur ?? 700, height: options.hauteur ?? 400 }, locale: options.locale ?? 'fr-FR', colorScheme: options.sombre ? 'dark' : 'light' });
    const p = await ctx.newPage();
    p.setDefaultTimeout(6000);
    p.on('console', m => { if (/Content Security Policy|violat/i.test(m.text())) violations.push(m.text()); if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME_NOT_RESOLVED|ERR_INTERNET|Failed to load resource/.test(m.text())) violations.push(m.text()); });
    p.on('pageerror', e => violations.push(`erreur de page : ${e.message}`));
    await p.goto(options.demo ? `${base}?demo=${options.demo}` : base);
    await p.waitForSelector('#tu-mep .tu-mep-box', { state: 'visible' }); // la mise en place s'ouvre au lancement, par-dessus l'outil
    if (options.ouvrir !== false) { await p.click('[data-geste="mep-principal"]'); await passerMemoire(p); await p.waitForFunction(() => window.__tuesday.pret); await p.waitForSelector('.tu-tableau'); }
    return p;
  }
  // Après une mise en place réussie, Tuesday propose de se souvenir de la table dans le document (une table de plus : accord demandé) ; ici on dit « Plus tard » (Échap).
  const passerMemoire = async p => { try { await p.waitForSelector('#pp-dialog-modal:not([hidden])', { timeout: 2000 }); await p.keyboard.press('Escape'); await p.waitForSelector('#pp-dialog-modal', { state: 'hidden' }); } catch (e) { /* pas de proposition : projet déjà gardé */ } };
  const tache = (p, id) => p.evaluate(i => { const t = window.__tuesday.tache(i); return t && { statut: t.statut, titre: t.titre, debut: t.debut, fin: t.fin, ordre: t.ordre, responsables: t.responsables.map(r => r.label) }; }, id);
  const shot = (p, nom) => p.screenshot({ path: path.join(sortie, `${nom}.png`) });

  await essai('Grist vide : l\'outil est là, complet et vide ; le pop-up propose de créer une table ; « Plus tard » ne bloque rien', async () => {
    const p = await page({ demo: 'vide', ouvrir: false });
    assert.equal(await p.locator('.tu-onglet').count(), 6);
    assert.equal(await p.locator('.tu-onglet[aria-disabled="true"]').count(), 0); // les quatre vues sont là, rien de grisé
    assert.equal(await p.isChecked('[data-mep="choix-creer"]'), true); // la recommandation : créer, la table du document est vide
    assert.equal(await p.locator('.tu-mep-etapes li').count(), 1);
    await shot(p, 'mise-en-place-vide-clair');
    await p.click('[data-geste="mep-plus-tard"]');
    await p.waitForSelector('#tu-mep .tu-mep-box', { state: 'hidden' });
    await p.waitForSelector('[data-bandeau="mise-en-place"]');
    await p.click('[data-vue="kanban"]'); await p.waitForSelector('.tu-vue[data-vue="kanban"]');
    await p.click('[data-vue="chronologie"]'); await p.waitForSelector('.tu-vue[data-vue="chronologie"]');
    await p.click('[data-vue="tableau"]'); await p.waitForSelector('.tu-ligne-ajout');
    await shot(p, 'outil-vide-clair');
    assert.equal(await p.evaluate(() => window.__tuesday.port._etat.tablesMeta.length), 1); // rien n'a été créé
    await p.context().close();
  });

  await essai('ajouter une tâche avant la mise en place : le pop-up revient avec la tâche tapée, puis la table est créée et la tâche y est', async () => {
    const p = await page({ demo: 'vide', ouvrir: false });
    await p.click('[data-geste="mep-plus-tard"]');
    await p.fill('[data-ajout]', 'Appeler le client'); await p.press('[data-ajout]', 'Enter');
    await p.waitForSelector('#tu-mep .tu-mep-box', { state: 'visible' });
    assert.match(await p.textContent('.tu-mep-attente'), /Appeler le client/);
    await shot(p, 'mise-en-place-reprise-clair');
    await p.fill('[data-mep="nom"]', 'Mes tâches');
    assert.match(await p.textContent('[data-geste="mep-principal"]'), /Mes tâches/); // le bouton nomme ce qui sera créé
    await p.click('[data-geste="mep-principal"]');
    await passerMemoire(p);
    await p.waitForFunction(() => window.__tuesday.pret);
    await p.waitForSelector('.tu-ligne[data-id]');
    assert.equal(await p.evaluate(() => window.__tuesday.source), 'Mes_tâches');
    assert.match(await p.textContent('.tu-tableau'), /Appeler le client/);
    assert.equal(await p.evaluate(() => window.__tuesday.port._etat.donnees['Mes_tâches'].length), 1);
    await p.context().close();
  });

  await essai('« + Tâche » et la touche N rouvrent aussi la mise en place, sans rien écrire', async () => {
    const p = await page({ demo: 'vide', ouvrir: false });
    await p.click('[data-geste="mep-plus-tard"]');
    await p.click('[data-geste="nouvelle"]');
    await p.waitForSelector('#tu-mep .tu-mep-box', { state: 'visible' });
    await p.click('[data-geste="mep-plus-tard"]');
    await p.keyboard.press('n');
    await p.waitForSelector('#tu-mep .tu-mep-box', { state: 'visible' });
    assert.equal(await p.evaluate(() => window.__tuesday.pret), false);
    await p.keyboard.press('Escape'); // Échap = Plus tard
    await p.waitForSelector('#tu-mep .tu-mep-box', { state: 'hidden' });
    await p.context().close();
  });

  await essai('table reconnue : l\'outil montre déjà les tâches derrière le pop-up, « Utiliser cette table » en un clic, rien d\'écrit', async () => {
    const p = await page({ ouvrir: false });
    assert.ok((await p.locator('.tu-ligne[data-id]').count()) >= 10); // lire est libre
    assert.equal(await p.isChecked('[data-mep="choix-existante"]'), true);
    assert.equal(await p.evaluate(() => window.__tuesday.projets.length), 0);
    await shot(p, 'mise-en-place-table-clair');
    await p.click('[data-geste="mep-principal"]');
    await passerMemoire(p);
    await p.waitForSelector('#tu-mep .tu-mep-box', { state: 'hidden' });
    assert.equal(await p.evaluate(() => window.__tuesday.pret), true);
    await shot(p, 'tableau-clair');
    await p.context().close();
  });

  await essai('colonnes : « Vérifier » ouvre l\'étape, Terminer sans titre reste ouvert avec sa raison', async () => {
    const p = await page({ ouvrir: false });
    await p.click('[data-mep="verifier"]');
    await p.waitForSelector('select[data-role="titre"]');
    assert.equal(await p.inputValue('select[data-role="titre"]'), 'Titre');
    assert.equal(await p.inputValue('select[data-role="statut"]'), 'Statut');
    assert.equal(await p.locator('.tu-mep-etapes li').count(), 2);
    await shot(p, 'mise-en-place-colonnes-clair');
    await p.selectOption('select[data-role="titre"]', '');
    await p.click('[data-geste="mep-principal"]');
    await p.waitForSelector('.tu-role.est-a-voir .tu-role-aide');
    assert.match(await p.textContent('.tu-role.est-a-voir .tu-role-aide'), /titre/i);
    assert.equal(await p.evaluate(() => window.__tuesday.pret), false);
    await p.click('[data-geste="mep-precedent"]');
    await p.waitForSelector('[data-mep="choix-existante"]');
    await p.context().close();
  });

  await essai('tableau : changer un statut par le menu, « Annuler » dans le message, Ctrl+Z, Ctrl+Y', async () => {
    const p = await page();
    const ligne = p.locator('.tu-ligne[data-id="8"]');
    await ligne.locator('[data-champ="statut"]').click();
    await p.locator('.tu-menu-item', { hasText: 'En cours' }).click();
    assert.equal((await tache(p, 8)).statut, 'En cours');
    await p.waitForSelector('.tu-etat [data-geste="annuler-toast"]');
    await shot(p, 'message-annuler-clair');
    await p.click('[data-geste="annuler-toast"]');
    await p.waitForFunction(() => window.__tuesday.tache(8).statut === 'À faire');
    await p.keyboard.press('Control+y');
    await p.waitForFunction(() => window.__tuesday.tache(8).statut === 'En cours');
    await p.keyboard.press('Control+z');
    await p.waitForFunction(() => window.__tuesday.tache(8).statut === 'À faire');
    await p.context().close();
  });

  await essai('un clic sur une cellule (statut) ouvre son menu sans ouvrir la fiche, et le menu passe devant la fiche ouverte', async () => {
    const p = await page({ largeur: 1000, hauteur: 640 });
    await p.locator('.tu-ligne[data-id="8"] [data-champ="statut"]').click();
    await p.waitForSelector('.tu-menu-item');
    assert.equal(await p.locator('.tu-fiche').count(), 0, 'la fiche reste fermée');
    await p.keyboard.press('Escape');
    await p.locator('.tu-ligne[data-id="9"] .tu-titre').click();
    await p.waitForSelector('.tu-fiche');
    await p.locator('.tu-fiche [data-champ="statut"] button, .tu-fiche button[data-champ="statut"]').first().click();
    await p.locator('.tu-menu-item', { hasText: 'En cours' }).click({ timeout: 3000 });
    await p.waitForFunction(() => window.__tuesday.tache(9).statut === 'En cours');
    await p.context().close();
  });

  await essai('case à cocher : termine une tâche et la rouvre', async () => {
    const p = await page();
    await p.locator('.tu-ligne[data-id="8"] [data-champ="case"]').click();
    await p.waitForFunction(() => window.__tuesday.tache(8).statut === 'Terminé');
    await p.locator('.tu-ligne[data-id="8"] [data-champ="case"]').click();
    await p.waitForFunction(() => window.__tuesday.tache(8).statut === 'À faire');
    await p.context().close();
  });

  await essai('tableau : ajout rapide au clavier, le champ garde le focus pour la suivante', async () => {
    const p = await page();
    const champ = p.locator('.tu-ajout-champ').first();
    await champ.fill('Première ajoutée'); await champ.press('Enter');
    await p.waitForFunction(() => window.__tuesday.taches.some(t => t.titre === 'Première ajoutée'));
    assert.equal(await p.evaluate(() => document.activeElement?.className), 'tu-ajout-champ');
    await p.keyboard.type('Seconde ajoutée'); await p.keyboard.press('Enter');
    await p.waitForFunction(() => window.__tuesday.taches.some(t => t.titre === 'Seconde ajoutée'));
    // frappe immédiate après Entrée, pendant que la vue se redessine : aucun caractère perdu
    for (let i = 0; i < 8; i++) {
      await p.keyboard.type(`Rapide ${i}`); await p.keyboard.press('Enter');
      await p.waitForFunction(n => window.__tuesday.taches.some(t => t.titre === n), `Rapide ${i}`, { timeout: 2500 });
    }
    await p.context().close();
  });

  await essai('sous-tâches : repli et dépli', async () => {
    const p = await page();
    const avant = await p.locator('.tu-ligne[data-id]').count();
    await p.locator('.tu-ligne[data-id="6"] .tu-twist').click();
    await p.waitForFunction(n => document.querySelectorAll('.tu-ligne[data-id]').length < n, avant);
    await p.locator('.tu-ligne[data-id="6"] .tu-twist').click();
    await p.waitForFunction(n => document.querySelectorAll('.tu-ligne[data-id]').length === n, avant);
    await p.context().close();
  });

  await essai('recherche et filtres : étiquettes visibles qu\'on retire d\'un clic ; ils restent entre les vues', async () => {
    const p = await page();
    await p.click('.tu-recherche');
    await p.fill('.tu-recherche-champ', 'maquettes');
    await p.waitForFunction(() => document.querySelectorAll('.tu-ligne[data-id]').length <= 4);
    assert.ok(await p.locator('.tu-etiquette-filtre').count() >= 1);
    await p.click('[data-vue="kanban"]');
    await p.waitForSelector('.tu-kanban');
    assert.equal(await p.locator('.tu-carte').count(), 1);
    await p.locator('.tu-etiquette-filtre').first().click();
    await p.waitForFunction(() => document.querySelectorAll('.tu-carte').length >= 10);
    await p.context().close();
  });

  await essai('filtre « en retard » par le menu', async () => {
    const p = await page();
    await p.click('.tu-barre [title="Filtres"]');
    await p.locator('.tu-menu-item', { hasText: 'En retard' }).click();
    await p.waitForFunction(() => document.querySelectorAll('.tu-ligne[data-id]').length === 1);
    await p.context().close();
  });

  await essai('kanban : glisser une carte vers une autre colonne change le statut', async () => {
    const p = await page();
    await p.click('[data-vue="kanban"]');
    await p.waitForSelector('.tu-kanban');
    await shot(p, 'kanban-clair');
    await p.dragAndDrop('.tu-carte[data-id="8"]', '.tu-colonne[data-statut="En cours"] .tu-colonne-corps', { targetPosition: { x: 40, y: 8 } });
    await p.waitForFunction(() => window.__tuesday.tache(8).statut === 'En cours');
    await p.keyboard.press('Control+z');
    await p.waitForFunction(() => window.__tuesday.tache(8).statut === 'À faire');
    await p.context().close();
  });

  await essai('kanban : « + Statut » demande le nom, dit ce qu\'il fait et ajoute la colonne ; Ctrl+Z la retire', async () => {
    const p = await page();
    await p.click('[data-vue="kanban"]');
    await p.click('[data-geste="ajouter-statut"]');
    await p.waitForSelector('#pp-dialog-modal:not([hidden])');
    assert.match(await p.locator('#pp-dialog-modal').innerText(), /colonne « Statut » de la table « Taches »/);
    await p.fill('#pp-dialog-modal input', 'En attente');
    await p.click('#pp-dialog-modal .pp-modal-primary');
    await p.waitForSelector('.tu-colonne[data-statut="En attente"]');
    await p.keyboard.press('Control+z');
    await p.waitForSelector('.tu-colonne[data-statut="En attente"]', { state: 'detached' });
    await p.context().close();
  });

  await essai('chronologie : ouverture sur aujourd\'hui, barres et jalon ; zoom année', async () => {
    const p = await page();
    await p.click('[data-vue="chronologie"]');
    await p.waitForSelector('.tu-chrono');
    assert.ok((await p.locator('.tu-barre-tache').count()) >= 10);
    const dedans = await p.evaluate(() => { const l = document.querySelector('.tu-ch-auj').getBoundingClientRect(); return l.left >= 0 && l.left <= window.innerWidth; });
    assert.ok(dedans, 'la ligne du jour est dans le cadre à l\'ouverture');
    await shot(p, 'chronologie-clair');
    await p.click('[data-geste="zoom"]');
    await p.click('.tu-menu [data-valeur="annee"]');
    await p.waitForSelector('.tu-ch-entete .tu-ch-cel');
    assert.ok((await p.locator('.tu-ch-cel.est-haut').count()) >= 1);
    await p.context().close();
  });

  await essai('chronologie : glisser une barre de deux jours déplace début et échéance ; Annuler les rend', async () => {
    const p = await page();
    await p.click('[data-vue="chronologie"]');
    await p.waitForSelector('.tu-barre-tache[data-id="8"]');
    await p.locator('.tu-barre-tache[data-id="8"]').scrollIntoViewIfNeeded();
    const avant = await tache(p, 8);
    const boite = await p.locator('.tu-barre-tache[data-id="8"]').boundingBox();
    await p.mouse.move(boite.x + boite.width / 2, boite.y + boite.height / 2);
    await p.mouse.down(); await p.mouse.move(boite.x + boite.width / 2 + 36, boite.y + boite.height / 2, { steps: 5 }); await p.mouse.up();
    await p.waitForFunction(([id, fin]) => window.__tuesday.tache(id).fin !== fin, [8, avant.fin]);
    const apres = await tache(p, 8);
    const ecart = (a, c) => (Date.parse(c) - Date.parse(a)) / 86400000;
    assert.equal(ecart(avant.debut, apres.debut), 2);
    assert.equal(ecart(avant.fin, apres.fin), 2);
    await p.keyboard.press('Control+z');
    await p.waitForFunction(([id, fin]) => window.__tuesday.tache(id).fin === fin, [8, avant.fin]);
    await p.context().close();
  });

  await essai('chronologie : un simple clic sur une barre ouvre la fiche, sans rien écrire', async () => {
    const p = await page();
    await p.click('[data-vue="chronologie"]');
    const avant = await p.evaluate(() => JSON.stringify(window.__tuesday.port._etat.donnees));
    await p.locator('.tu-barre-tache[data-id="8"]').click();
    await p.waitForSelector('.tu-fiche');
    assert.equal(await p.evaluate(() => JSON.stringify(window.__tuesday.port._etat.donnees)), avant);
    await p.context().close();
  });

  // Un jour des semaines visibles de la grille, à au moins quatre jours de l'événement de la tâche : le déposer ailleurs que sur lui-même (les dates de la démonstration suivent l'horloge, la grille aussi).
  // Le premier événement que le calendrier dessine et qui a une échéance, à son jour (le mois montré suit l'horloge).
  const idVisible = p => p.evaluate(() => [...document.querySelectorAll('.cal-evt')].map(e => Number(e.dataset.id)).find(i => window.__tuesday.tache(i)?.fin));
  const jourLoin = async (p, t) => {
    const jours = await p.locator('.cal-num').evaluateAll(es => es.map(e => e.dataset.jour));
    return jours.slice(7, 28).find(j => Math.abs(Date.parse(j) - Date.parse(String(t.fin || t.debut).slice(0, 10))) >= 4 * 86400000);
  };
  await essai('calendrier du kit : le module se monte à la place de la grille provisoire, un clic ouvre la tâche, un glisser change le jour, le plateau « Sans date » date une tâche', async () => {
    const p = await page();
    await p.click('[data-vue="calendrier"]');
    await p.waitForSelector('.tu-cal .cal-evt');
    assert.equal(await p.locator('.tu-cal-jour, .tu-cal-grille').count(), 0, 'la grille provisoire est partie');
    assert.ok((await p.locator('.cal-evt').count()) >= 5);
    await shot(p, 'calendrier-clair');
    const id = await idVisible(p); // les dates de la démonstration suivent l'horloge : l'événement glissé est un de ceux que le mois montré dessine
    const t10 = await tache(p, id);
    const cible = p.locator(`.cal-num[data-jour="${await jourLoin(p, t10)}"]`); // la cible est choisie loin de l'événement, sur le numéro du jour que les longues barres ne recouvrent pas
    await p.locator(`.cal-evt[data-id="${id}"]`).first().dragTo(cible);
    await p.waitForFunction(([i, fin]) => window.__tuesday.tache(i).fin !== fin, [id, t10.fin]);
    // le plateau « Sans date » : la tâche 12 n'a pas de date, la déposer sur un jour lui donne une échéance
    assert.equal((await tache(p, 12)).fin, null);
    await p.click('.tu-etat .tu-btn-icone'); // le message « Tâche déplacée » recouvre le bas du mois
    await p.click('.cal-plateau-bouton');
    await p.waitForSelector('.cal-plateau .cal-puces [data-id="12"]');
    await p.locator('.cal-plateau [data-id="12"]').dragTo(p.locator(`.cal-num[data-jour="${await jourLoin(p, t10)}"]`));
    await p.waitForFunction(() => window.__tuesday.tache(12).fin !== null);
    await p.context().close();
  });

  await essai('calendrier du kit : un déplacement refusé revient à sa place (lecture seule d\'une colonne), Annuler défait le déplacement', async () => {
    const p = await page();
    await p.click('[data-vue="calendrier"]');
    await p.waitForSelector('.cal-evt');
    const id = await idVisible(p);
    const avant = await tache(p, id);
    await p.locator(`.cal-evt[data-id="${id}"]`).first().dragTo(p.locator(`.cal-num[data-jour="${await jourLoin(p, avant)}"]`));
    await p.waitForFunction(([i, fin]) => window.__tuesday.tache(i).fin !== fin, [id, avant.fin]);
    await p.keyboard.press('Control+z');
    await p.waitForFunction(([i, fin]) => window.__tuesday.tache(i).fin === fin, [id, avant.fin]);
    await p.context().close();
  });

  await essai('fiche : modifier le titre, Échap, sous-tâche ajoutée, suppression avec accord', async () => {
    const p = await page();
    await p.locator('.tu-ligne[data-id="9"] .tu-titre').click();
    await p.waitForSelector('.tu-fiche');
    await shot(p, 'fiche-clair');
    await p.fill('[data-focus="fiche:titre"]', 'Former toute l\'équipe'); await p.keyboard.press('Enter');
    await p.waitForFunction(() => window.__tuesday.tache(9).titre === 'Former toute l\'équipe');
    await p.fill('[data-ajout="sous:9"]', 'Réserver la salle'); await p.keyboard.press('Enter');
    await p.waitForFunction(() => window.__tuesday.taches.some(t => t.titre === 'Réserver la salle' && t.parentId === 9));
    await p.click('.tu-fiche-tete [data-geste="supprimer"]');
    await p.waitForSelector('#pp-dialog-modal:not([hidden])');
    await p.click('#pp-dialog-modal .pp-modal-confirm-danger');
    await p.waitForFunction(() => window.__tuesday.tache(9) === null);
    await p.keyboard.press('Control+z');
    await p.waitForFunction(() => window.__tuesday.tache(9) !== null);
    await p.context().close();
  });

  await essai('fiche : Échap la ferme', async () => {
    const p = await page();
    await p.locator('.tu-ligne[data-id="9"] .tu-titre').click();
    await p.waitForSelector('.tu-fiche');
    await p.locator('.tu-fiche-tete input').click();
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('.tu-fiche').count(), 1, 'Échap dans un champ annule seulement la saisie');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.tu-fiche', { state: 'detached' });
    await p.context().close();
  });

  await essai('lecture seule : tout se voit, les gestes d\'écriture sont grisés avec leur raison', async () => {
    const p = await page();
    await p.evaluate(() => { window.__tuesday.port.lectureSeule = true; window.__tuesday.emettre(); });
    await p.waitForSelector('.tu-btn-principal[aria-disabled="true"]');
    assert.equal(await p.locator('.tu-ajout-champ').count(), 0);
    await p.locator('.tu-ligne[data-id="8"] [data-champ="statut"]').click({ force: true });
    await p.waitForFunction(() => /lecture seule/i.test(document.querySelector('.tu-etat')?.textContent ?? '')); // le message « Tout est prêt » de la mise en place est remplacé
    assert.equal(await p.locator('#tu-mep .tu-mep-box').isVisible(), false); // lecture seule : jamais de mise en place
    assert.equal((await tache(p, 8)).statut, 'À faire');
    await shot(p, 'lecture-seule-clair');
    await p.context().close();
  });

  await essai('écriture refusée par Grist : retour arrière et raison affichée', async () => {
    const p = await page();
    await p.evaluate(() => { window.__tuesday.port.appliquer = async () => { throw new Error('access denied'); }; });
    await p.locator('.tu-ligne[data-id="8"] [data-champ="statut"]').click();
    await p.locator('.tu-menu-item', { hasText: 'Terminé' }).click();
    await p.waitForSelector('.tu-etat.est-erreur');
    assert.equal((await tache(p, 8)).statut, 'À faire');
    await p.context().close();
  });

  await essai('changement venu d\'ailleurs : repris sans rechargement', async () => {
    const p = await page();
    await p.evaluate(() => window.__tuesday.port._exterieur([['UpdateRecord', 'Taches', 8, { Titre: 'Renommée ailleurs' }]]));
    await p.waitForSelector('.tu-ligne[data-id="8"]:has-text("Renommée ailleurs")');
    await p.context().close();
  });

  await essai('Garder pour l\'équipe : accord nommant ce qui est créé, puis le projet est enregistré', async () => {
    const p = await page();
    assert.equal(await p.locator('.tu-bandeau').count(), 0, 'après « Plus tard », plus de bandeau : une seule demande');
    await p.click('.tu-projet'); await p.click('.tu-menu-item:has-text("Garder pour l\'équipe")');
    await p.waitForSelector('#pp-dialog-modal:not([hidden])');
    await p.click('#pp-dialog-modal .pp-modal-primary, #pp-dialog-modal button:last-child');
    await p.waitForSelector('#pp-dialog-modal:not([hidden]) .pp-dialog-message:not([hidden])');
    assert.match(await p.textContent('#pp-dialog-message'), /même si le navigateur est vidé/);
    assert.match((await p.locator('#pp-dialog-modal .gf-tables li').allTextContents()).join('|'), /^Tuesday_Projects\s?: vos projets Tuesday : table, colonnes et réglages$/, 'la table à créer est dite en liste, avec son rôle');
    await p.click('#pp-dialog-modal .pp-modal-primary, #pp-dialog-modal button:last-child');
    await p.waitForFunction(() => window.__tuesday.projets.length === 1);
    await p.click('.tu-projet'); await p.waitForSelector('.tu-menu');
    assert.equal(await p.locator('.tu-menu-item:has-text("Garder pour l\'équipe")').count(), 0, 'gardé : l\'entrée disparaît');
    await p.context().close();
  });

  await essai('attente d\'accès : le pop-up dit quoi faire dans Grist, l\'outil reste affiché derrière', async () => {
    const p = await page({ ouvrir: false });
    await p.evaluate(() => { const a = window.__tuesday; a.attenteAcces = true; a.demanderMiseEnPlace({ etape: 'acces' }); });
    await p.waitForSelector('.tu-mep-pas');
    assert.match(await p.textContent('.tu-mep-box'), /accès complet/i);
    assert.equal(await p.locator('.tu-mep-etapes li').count(), 3);
    // La figure est la vraie capture du panneau de Grist, dans la langue affichée, et les consignes nomment ses libellés.
    const capture = () => p.evaluate(async () => { const i = document.querySelector('.tu-fig img'); await i.decode(); return { src: i.getAttribute('src'), large: i.naturalWidth }; });
    const fr = await capture();
    assert.match(fr.src, /assets\/onboarding\/acces-fr\.png$/);
    assert.ok(fr.large > 300, 'l\'image est chargée');
    assert.match(await p.textContent('.tu-mep-pas'), /cliquez sur « Accepter »/);
    await p.evaluate(async () => (await import('../../kit/js/i18n.js')).I18n.setLanguage('en'));
    await p.waitForSelector('.tu-mep-pas:has-text("click \\"Accept\\"")');
    assert.match((await capture()).src, /acces-en\.png$/);
    await p.evaluate(async () => (await import('../../kit/js/i18n.js')).I18n.setLanguage('fr'));
    await p.waitForSelector('.tu-mep-pas:has-text("Accepter")');
    await shot(p, 'mise-en-place-acces-clair');
    assert.equal(await p.locator('.tu-barre').count(), 1);
    await p.context().close();
  });

  await essai('entrées en attente de la suite : « Lier un fichier » (fiche) et « Automatiser… » (menu) grisées avec leur raison, jamais masquées', async () => {
    const p = await page();
    await p.locator('.tu-ligne[data-id="9"] .tu-titre').click();
    await p.waitForSelector('.tu-fiche');
    assert.equal(await p.getAttribute('[data-geste="lier"]', 'aria-disabled'), 'true');
    assert.ok((await p.getAttribute('[data-geste="lier"]', 'title')).length > 10);
    await p.click('[data-geste="reglages"]');
    const auto = p.locator('.tu-menu-item', { hasText: 'Automatiser' });
    assert.equal(await auto.getAttribute('aria-disabled'), 'true');
    assert.ok((await auto.getAttribute('title')).length > 10);
    await p.context().close();
  });

  await essai('barre de GFS : seuls les blocs que sa zone recouvre s\'écartent, aux quatre bords, et tout revient quand la barre part', async () => {
    const p = await page();
    const poser = bar => p.evaluate(async b => {
      const { poserBarre } = await import('/js/ui/rendu.js');
      const r = document.getElementById('tuesday'); poserBarre(r, b);
      const boite = sel => { const { left, right, top, bottom } = document.querySelector(sel).getBoundingClientRect(); return { left, right, top, bottom }; };
      return { barre: boite('.tu-barre'), vue: boite('.tu-vue'), coche: boite('.tu-ligne[data-id] .tu-coche, .tu-ligne[data-id] [data-coche]') };
    }, bar);
    const libre = await poser(null);
    // À gauche, la barre de GFS est centrée sur le bord : elle ne recouvre que les lignes, pas la barre d'outils.
    const gauche = await poser({ bord: 'gauche', epaisseur: 42, zone: { x: 0, y: 66, largeur: 50, hauteur: 280 } });
    assert.equal(gauche.barre.left, libre.barre.left, 'la barre d\'outils, hors de la zone, ne bouge pas');
    assert.equal(gauche.vue.left, 50);
    assert.ok(gauche.coche.left >= 50, 'les cases à cocher sortent de dessous la barre');
    await shot(p, 'barre-gfs-gauche');
    const droite = await poser({ bord: 'droite', epaisseur: 30, zone: { x: 662, y: 66, largeur: 38, hauteur: 280 } });
    assert.equal(droite.vue.right, 662); assert.equal(droite.vue.left, libre.vue.left);
    const haut = await poser({ bord: 'haut', epaisseur: 30, zone: { x: 200, y: 0, largeur: 300, hauteur: 38 } });
    assert.equal(haut.barre.top, 38);
    const bas = await poser({ bord: 'bas', epaisseur: 30, zone: { x: 200, y: 362, largeur: 300, hauteur: 38 } });
    assert.equal(bas.vue.bottom, 362); assert.equal(bas.barre.top, libre.barre.top);
    assert.deepEqual(await poser(null), libre);
    await p.context().close();
  });

  await essai('page livrée ouverte hors de Grist : un écran dit comment l\'ouvrir, aucun point d\'accès global, aucune donnée', async () => {
    const ctx = await b.newContext({ viewport: { width: 700, height: 400 }, locale: 'fr-FR' });
    const p = await ctx.newPage();
    p.setDefaultTimeout(6000);
    await p.goto(base.replace('index.html', 'livre.html'));
    await p.waitForSelector('.tu-demarrage-carte');
    assert.match(await p.textContent('.tu-demarrage-carte'), /s'ouvre dans Grist/);
    assert.equal(await p.evaluate(() => typeof window.__tuesday), 'undefined');
    assert.equal(await p.locator('.tu-tableau').count(), 0);
    await ctx.close();
  });

  await essai('calendrier du kit : l\'événement est un élément glissable qui n\'est pas un bouton, et s\'ouvre au clavier (Entrée)', async () => {
    const p = await page();
    await p.click('[data-vue="calendrier"]');
    await p.waitForSelector('.cal-evt');
    assert.equal(await p.locator('button.cal-evt').count(), 0);
    assert.equal(await p.locator('.cal-evt').first().getAttribute('role'), 'button');
    assert.equal(await p.locator('.cal-evt').first().getAttribute('tabindex'), '0');
    await p.locator('.cal-evt').first().focus();
    await p.keyboard.press('Enter');
    await p.waitForSelector('.tu-fiche');
    await p.context().close();
  });

  await essai('fichiers liés : seule, la fiche montre « Aucun fichier lié » et « Lier un fichier » grisé avec sa raison', async () => {
    const p = await page();
    await p.locator('.tu-ligne[data-id="9"] .tu-titre').click();
    await p.waitForSelector('.tu-fiche');
    assert.match(await p.textContent('.tu-fiche-section:has([data-geste="lier"])'), /Aucun fichier lié/);
    assert.equal(await p.getAttribute('[data-geste="lier"]', 'aria-disabled'), 'true');
    assert.match(await p.getAttribute('[data-geste="lier"]', 'title'), /Grist Factory Suite/);
    await p.context().close();
  });

  await essai('dépendances : des flèches dans la chronologie (trois en conflit, en rouge), la fiche règle les prédécesseurs sans boucle et le dit en cas de conflit', async () => {
    const p = await page();
    await p.click('[data-vue="chronologie"]');
    await p.waitForSelector('.tu-fleche');
    assert.equal(await p.locator('.tu-fleche').count(), 4);
    assert.equal(await p.locator('.tu-fleche.est-conflit').count(), 3); // 6, 8 et 9 commencent avant la fin de leur prédécesseur
    assert.deepEqual(await p.locator('.tu-barre-tache.est-conflit').evaluateAll(es => es.map(e => e.dataset.id).sort()), ['6', '8', '9']);
    await shot(p, 'dependances-clair');
    await p.locator('.tu-ch-ligne[data-id="8"] .tu-ch-label').click();
    await p.waitForSelector('.tu-fiche');
    assert.equal(await p.locator('[data-conflit="oui"]').count(), 1);
    await p.click('.tu-fiche [data-champ="predecesseurs"]');
    await p.waitForSelector('.tu-menu [role^="menuitem"]');
    assert.ok(await p.evaluate(() => { const m = document.querySelector('.tu-menu').getBoundingClientRect(); return m.top >= 0 && m.bottom <= innerHeight; }), 'le menu ouvert au milieu de la fiche reste entier dans le cadre');
    assert.ok((await p.locator('.tu-menu [role^="menuitem"]').count()) >= 10);
    await p.locator('.tu-menu [role^="menuitemcheckbox"]', { hasText: 'Livraison' }).click();
    await p.waitForFunction(() => window.__tuesday.tache(8).predecesseurs.includes(10));
    await p.keyboard.press('Escape');
    // la tâche 3 dépend (de loin) de 2 : 2 ne peut pas prendre 3 ni 6 ni 9 pour prédécesseurs (boucle) ; 9 dépend de 6 qui dépend de 3 qui dépend de 2
    await p.locator('.tu-ch-ligne[data-id="2"] .tu-ch-label').click();
    await p.click('.tu-fiche [data-champ="predecesseurs"]');
    await p.waitForSelector('.tu-menu [role^="menuitem"]');
    const noms = await p.locator('.tu-menu [role^="menuitem"]').allTextContents();
    for (const interdit of ['Maquettes des écrans', 'Développer la version 1', 'Former l\'équipe']) assert.ok(!noms.some(n => n.includes(interdit)), `${interdit} ne doit pas être proposé`);
    assert.ok(noms.some(n => n.includes('Cadrer le projet')));
    await p.keyboard.press('Escape');
    await p.keyboard.press('Control+z');
    await p.waitForFunction(() => !window.__tuesday.tache(8).predecesseurs.includes(10));
    await p.context().close();
  });

  await essai('commentaires : le fil est dans la fiche, le premier demande l\'accord pour créer la table, Ctrl + Entrée publie, le texte tapé survit à un rendu, on retire le sien, Annuler le remet', async () => {
    const p = await page();
    await p.locator('.tu-ligne[data-id="3"] .tu-titre').click();
    await p.waitForSelector('.tu-fiche [data-section="commentaires"]');
    assert.equal(await p.locator('.tu-commentaire').count(), 0);
    assert.equal(await p.evaluate(() => Boolean(window.__tuesday.modele.tables.Tuesday_Comments)), false, 'rien n\'est créé avant le premier commentaire');
    await p.fill('[data-ajout="commentaire:3"]', 'Maquettes relues,\nil reste l\'écran 4.');
    await p.evaluate(() => window.__tuesday.emettre()); // un rendu pendant la frappe ne perd pas le texte
    assert.match(await p.inputValue('[data-ajout="commentaire:3"]'), /écran 4/);
    await p.press('[data-ajout="commentaire:3"]', 'Control+Enter');
    await p.waitForSelector('#pp-dialog-modal:not([hidden])');
    assert.match(await p.textContent('#pp-dialog-modal'), /Tuesday_Comments/);
    await p.click('#pp-dialog-modal .pp-modal-primary');
    await p.waitForSelector('.tu-commentaire');
    assert.equal(await p.locator('.tu-commentaire-corps').first().textContent(), 'Maquettes relues,\nil reste l\'écran 4.');
    assert.equal(await p.inputValue('[data-ajout="commentaire:3"]'), '');
    await shot(p, 'commentaires-clair');
    await p.fill('[data-ajout="commentaire:3"]', 'Deuxième');
    await p.click('[data-geste="commentaire-publier"]');
    await p.waitForFunction(() => document.querySelectorAll('.tu-commentaire').length === 2);
    await p.locator('.tu-commentaire').first().locator('[data-geste="commentaire-retirer"]').click();
    await p.waitForFunction(() => document.querySelectorAll('.tu-commentaire').length === 1);
    await p.keyboard.press('Control+z');
    await p.waitForFunction(() => document.querySelectorAll('.tu-commentaire').length === 2);
    await p.context().close();
  });

  await essai('actions groupées : cocher (Maj + clic pour une plage), la barre apparaît, un statut pour toutes d\'un coup, un seul Annuler, supprimer avec accord, Échap décoche', async () => {
    const p = await page();
    assert.equal(await p.locator('.tu-lot').count(), 0, 'la barre n\'existe pas tant que rien n\'est coché');
    await p.locator('[data-coche="8"]').click();
    await p.waitForSelector('.tu-lot');
    assert.equal(await p.getAttribute('.tu-lot', 'data-lot'), '1');
    await p.locator('[data-coche="10"]').click({ modifiers: ['Shift'] });
    await p.waitForFunction(() => document.querySelector('.tu-lot')?.dataset.lot === '3'); // 8, 9, 10 : la plage dans l'ordre montré
    await shot(p, 'lot-clair');
    await p.click('[data-geste="lot-statut"]');
    await p.locator('.tu-menu-item', { hasText: 'En cours' }).click();
    await p.waitForFunction(() => [8, 9, 10].every(i => window.__tuesday.tache(i).statut === 'En cours'));
    await p.waitForFunction(() => document.querySelector('.tu-lot')?.dataset.lot === '3'); // les tâches restent cochées pour enchaîner
    await p.keyboard.press('Control+z');
    await p.waitForFunction(() => [8, 9, 10].every(i => window.__tuesday.tache(i).statut === 'À faire'));
    await p.click('[data-geste="lot-responsable"]');
    await p.locator('.tu-menu [role^="menuitemcheckbox"]', { hasText: 'A. Petit' }).click();
    await p.waitForFunction(() => [8, 9, 10].every(i => window.__tuesday.tache(i).responsables.some(r => r.label === 'A. Petit')));
    await p.keyboard.press('Escape');
    await p.click('[data-geste="lot-supprimer"]');
    await p.waitForSelector('#pp-dialog-modal:not([hidden])');
    await p.click('#pp-dialog-modal .pp-modal-confirm-danger');
    await p.waitForFunction(() => [8, 9, 10].every(i => window.__tuesday.tache(i) === null) && !document.querySelector('.tu-lot')); // la barre part avec les tâches supprimées
    await p.keyboard.press('Control+z');
    await p.waitForFunction(() => [8, 9, 10].every(i => window.__tuesday.tache(i) !== null));
    await p.locator('[data-coche="1"]').click();
    await p.waitForSelector('.tu-lot');
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => !document.querySelector('.tu-lot'));
    await p.context().close();
  });

  await essai('actions groupées : en lecture seule, la case est là mais grisée avec sa raison, rien n\'est coché', async () => {
    const p = await page();
    await p.evaluate(() => { window.__tuesday.port.lectureSeule = true; window.__tuesday.emettre(); });
    await p.waitForSelector('.tu-btn-principal[aria-disabled="true"]');
    assert.equal(await p.getAttribute('[data-coche="8"]', 'aria-disabled'), 'true');
    assert.match(await p.getAttribute('[data-coche="8"]', 'title'), /lecture seule/i);
    await p.locator('[data-coche="8"]').click({ force: true });
    await p.waitForFunction(() => /lecture seule/i.test(document.querySelector('.tu-etat')?.textContent ?? ''));
    assert.equal(await p.locator('.tu-lot').count(), 0);
    assert.equal(await p.evaluate(() => window.__tuesday.coches.size), 0);
    await p.context().close();
  });

  await essai('fiche : « Voir dans Grist » place le curseur de Grist sur la ligne ; la fiche garde « Supprimer »', async () => {
    const p = await page();
    await p.locator('.tu-ligne[data-id="3"] .tu-titre').click();
    await p.waitForSelector('.tu-fiche');
    assert.equal(await p.getAttribute('[data-geste="voir-dans-grist"]', 'aria-disabled'), null);
    await p.click('[data-geste="voir-dans-grist"]');
    await p.waitForFunction(() => window.__tuesday.port._etat.curseur?.id === 3);
    assert.equal(await p.locator('.tu-fiche-tete [data-geste="supprimer"]').count(), 1);
    await p.context().close();
  });

  await essai('décaler les suivantes : la fiche de 7 le propose (8 attend sa fin), un clic décale, un Annuler remet ; grisé avec sa raison quand tout est en ordre', async () => {
    const p = await page();
    await p.click('[data-vue="chronologie"]');
    await p.locator('.tu-ch-ligne[data-id="7"] .tu-ch-label').click();
    await p.waitForSelector('.tu-fiche [data-geste="decaler-suivantes"]');
    const avant = await p.evaluate(() => { const t = window.__tuesday.tache(8); return [t.debut, t.fin]; });
    assert.match(await p.textContent('.tu-fiche [data-geste="decaler-suivantes"]'), /\(1\)/);
    await shot(p, 'decaler-fiche');
    await p.click('.tu-fiche [data-geste="decaler-suivantes"]');
    await p.waitForFunction(() => window.__tuesday.raisonDecaler(7) === 'dep.dejaEnOrdre');
    const apres = await p.evaluate(() => { const t = window.__tuesday.tache(8); return [t.debut, t.fin]; });
    assert.notDeepEqual(apres, avant);
    await p.waitForSelector('.tu-fiche [data-geste="decaler-suivantes"][aria-disabled="true"]');
    assert.match(await p.getAttribute('.tu-fiche [data-geste="decaler-suivantes"]', 'title'), /déjà après/);
    await p.keyboard.press('Control+z');
    await p.waitForFunction(() => window.__tuesday.raisonDecaler(7) === null);
    assert.deepEqual(await p.evaluate(() => { const t = window.__tuesday.tache(8); return [t.debut, t.fin]; }), avant);
    await p.context().close();
  });

  await essai('point d\'équipe : cinq rubriques, la date se règle, une tâche ouvre sa fiche, Copier et Imprimer répondent, sur papier la barre disparaît ; grisé sans tâche', async () => {
    const p = await page();
    await p.evaluate(() => { window.__imprime = 0; window.print = () => { window.__imprime += 1; }; });
    await p.click('.tu-projet');
    await p.locator('.tu-menu-item', { hasText: 'Point d\'équipe' }).click();
    await p.waitForSelector('.tu-point [data-rubrique]');
    assert.equal(await p.locator('[data-rubrique]').count(), 5);
    assert.match(await p.textContent('[data-chiffres="oui"]'), /12 tâches/);
    assert.ok((await p.locator('[data-rubrique="enRetard"] .tu-travail-tache').count()) >= 1);
    assert.ok((await p.locator('[data-rubrique="aVenir"] .tu-travail-tache').count()) >= 3);
    await shot(p, 'point-clair');
    const avant = await p.locator('[data-rubrique="termine"] .tu-travail-tache').count();
    await p.fill('[data-geste="point-depuis"]', await p.evaluate(() => window.__tuesday.aujourdhui.slice(0, 4) + '-01-01'));
    await p.waitForFunction(av => document.querySelectorAll('[data-rubrique="termine"] .tu-travail-tache').length >= av, avant);
    await p.click('[data-geste="point-imprimer"]');
    assert.equal(await p.evaluate(() => window.__imprime), 1);
    await p.click('[data-geste="point-copier"]');
    await p.waitForSelector('.tu-etat');
    await p.emulateMedia({ media: 'print' });
    // Trouvé et mesuré dans le même appel : un rendu entre les deux donnerait le style vide d'un élément retiré.
    assert.deepEqual(await p.evaluate(() => ['.tu-barre', '.tu-point-actions'].map(s => getComputedStyle(document.querySelector(s)).display)), ['none', 'none']);
    await p.emulateMedia({ media: 'screen' });
    await p.locator('[data-rubrique="aVenir"] .tu-travail-tache').first().click();
    await p.waitForSelector('.tu-fiche');
    assert.equal(await p.evaluate(() => window.__tuesday.ecran), 'projet');
    await p.context().close();
    const q = await page({ demo: 'vide', ouvrir: false });
    await q.keyboard.press('Escape');
    await q.click('.tu-projet');
    assert.equal(await q.getAttribute('.tu-menu-item:has-text("Point d\'équipe")', 'aria-disabled'), 'true');
    await q.context().close();
  });

  await essai('depuis la dernière visite : un autre change une tâche, le tableau et le kanban la marquent, la synthèse la liste, mon propre geste ne marque rien, Tout marquer comme vu éteint', async () => {
    const p = await page();
    await p.evaluate(() => window.__tuesday.port._exterieur([['UpdateRecord', 'Taches', 5, { Statut: 'Terminé' }], ['AddRecord', 'Taches', 77, { Titre: 'Venue d\'ailleurs', Statut: 'À faire' }]]));
    await p.waitForSelector('.tu-ligne[data-id="5"] [data-suivi="modifiee"]');
    assert.equal(await p.locator('.tu-ligne[data-id="77"] [data-suivi="nouvelle"]').textContent(), 'Nouveau');
    await shot(p, 'suivi-tableau');
    await p.click('[data-vue="kanban"]');
    await p.waitForSelector('.tu-carte[data-id="5"] [data-suivi="modifiee"]');
    await p.click('[data-vue="synthese"]');
    await p.waitForSelector('[data-bloc="depuis-visite"] .tu-synth-tache');
    assert.equal(await p.locator('[data-bloc="depuis-visite"] .tu-synth-tache').count(), 2);
    await p.click('[data-vue="tableau"]');
    await p.locator('.tu-ligne[data-id="8"] .tu-col-statut').click();
    await p.locator('.tu-menu-item', { hasText: 'En cours' }).click();
    await p.waitForFunction(() => window.__tuesday.tache(8).statut === 'En cours');
    assert.equal(await p.locator('.tu-ligne[data-id="8"] [data-suivi]').count(), 0, 'mon propre geste ne marque rien');
    await p.click('[data-vue="synthese"]');
    await p.click('[data-geste="suivi-tout-vu"]');
    await p.waitForFunction(() => document.querySelectorAll('[data-bloc="depuis-visite"] .tu-synth-tache').length === 0);
    await p.click('[data-vue="tableau"]');
    assert.equal(await p.locator('[data-suivi]').count(), 0);
    await p.context().close();
  });

  await essai('coller un tableur : trois lignes dans « Ajouter une tâche » → un aperçu, trois tâches en une demande, un Annuler ; une seule ligne se colle comme du texte', async () => {
    const p = await page();
    const coller = texte => p.evaluate(t => { const champ = document.querySelector('input[data-ajout]'); champ.focus(); const dt = new DataTransfer(); dt.setData('text/plain', t); champ.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }, texte);
    const avant = await p.evaluate(() => window.__tuesday.taches.length);
    await coller('Une seule ligne');
    await p.waitForTimeout(150);
    assert.equal(await p.locator('#pp-dialog-modal:not([hidden])', { hasText: 'collées' }).count(), 0, 'une ligne seule n\'ouvre pas d\'aperçu');
    await p.keyboard.press('Escape');
    await coller('Collée A\tEn cours\t24/12/2027\nCollée B\tStatut bizarre\nCollée C');
    await p.waitForSelector('#pp-dialog-modal:not([hidden]):has-text("collées")');
    assert.match(await p.textContent('#pp-dialog-modal'), /Ajouter 3 tâches collées/);
    assert.match(await p.textContent('#pp-dialog-modal'), /Laissé de côté/);
    await shot(p, 'collage-apercu');
    await p.click('#pp-dialog-modal .pp-modal-primary');
    await p.waitForFunction(n => window.__tuesday.taches.length === n + 3, avant);
    const collees = await p.evaluate(() => window.__tuesday.taches.filter(t => t.titre.startsWith('Collée')).map(t => [t.titre, t.statut, t.fin]));
    assert.deepEqual(collees.map(x => x[0]), ['Collée A', 'Collée B', 'Collée C']);
    assert.deepEqual(collees[0].slice(1), ['En cours', '2027-12-24']);
    assert.notEqual(collees[1][1], 'Statut bizarre', 'le statut inconnu est laissé de côté');
    await p.click('[data-geste="annuler"]');
    await p.waitForFunction(n => window.__tuesday.taches.length === n, avant);
    await p.context().close();
  });

  await essai('journal des changements : rien sans accord ; activé depuis la fiche, un changement de statut s\'y note avec avant et après, Annuler l\'enlève ; aperçu du dialogue', async () => {
    const p = await page();
    await p.locator('.tu-ligne[data-id="3"]').focus();
    await p.keyboard.press('Enter');
    await p.waitForSelector('[data-section="journal"] [data-geste="journal-activer"]');
    assert.equal(await p.evaluate(() => window.__tuesday.journal.actif), false);
    await p.click('[data-geste="journal-activer"]');
    await p.waitForSelector('#pp-dialog-modal:not([hidden]):has-text("journal")');
    await shot(p, 'journal-accord');
    await p.click('#pp-dialog-modal .pp-modal-primary');
    await p.waitForFunction(() => window.__tuesday.journal.actif);
    await p.waitForSelector('[data-section="journal"] .tu-vide');
    await p.click('.tu-fiche [data-champ="statut"]');
    await p.locator('.tu-menu-item', { hasText: 'Terminé' }).click();
    await p.waitForSelector('.tu-journal-entree[data-role="statut"]');
    assert.match(await p.textContent('.tu-journal-entree[data-role="statut"]'), /Statut : En revue → Terminé/);
    await p.locator('[data-section="journal"]').scrollIntoViewIfNeeded();
    await shot(p, 'journal-fiche');
    await p.click('[data-geste="annuler"]');
    await p.waitForFunction(() => window.__tuesday.tache(3).statut === 'En revue');
    await p.waitForSelector('.tu-journal-entree', { state: 'detached' });
    await p.context().close();
  });

  await essai('type de ligne : avec une colonne « Type », jalon, décision et risque se repèrent dans le tableau, la chronologie et le kanban ; la fiche le change ; le filtre ne garde que les risques', async () => {
    const p = await page();
    assert.equal(await p.locator('.tu-type').count(), 0, 'sans colonne, aucun repère');
    await p.evaluate(async () => {
      const app = window.__tuesday;
      await app.port.appliquer([['AddColumn', 'Taches', 'Type', { type: 'Choice', widgetOptions: JSON.stringify({ choices: ['Tâche', 'Jalon', 'Décision', 'Risque'] }) }], ['UpdateRecord', 'Taches', 1, { Type: 'Risque' }], ['UpdateRecord', 'Taches', 2, { Type: 'Décision' }], ['UpdateRecord', 'Taches', 3, { Type: 'Jalon' }]]);
      app.modele = await app.port.modele();
      await app.lire();
      app.emettre();
    });
    await p.waitForSelector('.tu-ligne[data-id="1"] .tu-type[data-sens="risque"]');
    assert.equal(await p.locator('.tu-ligne[data-id="2"] .tu-type').getAttribute('aria-label'), 'Décision');
    await p.locator('.tu-ligne[data-id="4"]').focus();
    await p.keyboard.press('Enter');
    await p.click('.tu-fiche [data-champ="type"] button');
    await p.locator('.tu-menu-item', { hasText: 'Risque' }).click();
    await p.waitForSelector('.tu-ligne[data-id="4"] .tu-type[data-sens="risque"]');
    await shot(p, 'type-fiche');
    await p.keyboard.press('Escape');
    await p.click('.tu-barre button[title="Filtres"]');
    await p.click('.tu-menu [data-repli="types"]'); await p.locator('.tu-menu-item', { hasText: 'Risque' }).click();
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => document.querySelectorAll('.tu-ligne[data-id]:not(.est-contexte)').length === 2);
    await shot(p, 'type-filtre');
    await p.click('.tu-etiquette-filtre');
    await p.evaluate(() => window.__tuesday.regler({ vue: 'chronologie' }));
    await p.waitForSelector('.tu-ch-ligne[data-id="3"] .tu-barre-tache.est-jalon');
    await shot(p, 'type-chrono');
    await p.evaluate(() => window.__tuesday.regler({ vue: 'kanban' }));
    await p.waitForSelector('.tu-carte[data-id="1"] .tu-type');
    await p.context().close();
  });

  await essai('feuille de route : phases avec dates et jalons, Imprimer répond, sur papier la barre disparaît, Échap revient', async () => {
    const p = await page();
    await p.evaluate(async () => {
      const app = window.__tuesday;
      window.__imprime = 0; window.print = () => { window.__imprime += 1; };
      await app.port.appliquer([['AddColumn', 'Taches', 'Type', { type: 'Choice', widgetOptions: JSON.stringify({ choices: ['Tâche', 'Jalon', 'Décision', 'Risque'] }) }], ['UpdateRecord', 'Taches', 1, { Type: 'Jalon' }], ['UpdateRecord', 'Taches', 3, { Type: 'Jalon' }]]);
      app.modele = await app.port.modele();
      await app.lire();
      app.emettre();
    });
    await p.click('.tu-projet');
    await p.locator('.tu-menu-item', { hasText: 'Feuille de route' }).click();
    await p.waitForSelector('.tu-route-phase .tu-route-jalon');
    assert.equal(await p.locator('.tu-barre-travail .tu-travail-nom').textContent(), 'Feuille de route');
    assert.equal(await p.locator('.tu-route-jalon').count(), 2);
    assert.equal(await p.locator('.tu-route button, .tu-route input').count(), 0, 'rien à modifier');
    await shot(p, 'route-clair');
    await p.click('[data-geste="route-imprimer"]');
    assert.equal(await p.evaluate(() => window.__imprime), 1);
    await p.emulateMedia({ media: 'print' });
    assert.deepEqual(await p.evaluate(() => ['.tu-barre', '[data-geste="route-imprimer"]'].map(s => getComputedStyle(document.querySelector(s)).display)), ['none', 'none']);
    await p.emulateMedia({ media: 'screen' });
    await p.keyboard.press('Escape');
    await p.waitForSelector('.tu-tableau');
    await p.context().close();
  });

  await essai('vues de l\'équipe : enregistrer garde d\'abord le projet, demande la colonne, la vue s\'applique d\'un clic et Annuler la retire', async () => {
    const p = await page();
    const affichage = () => p.click('.tu-barre button[title="Affichage"]');
    await p.evaluate(() => window.__tuesday.regler({ regroupement: 'statut', tri: 'echeance' }));
    await affichage();
    await p.locator('.tu-menu-item', { hasText: 'Enregistrer cette vue' }).click();
    await p.fill('#pp-dialog-modal input', 'Site');
    await p.click('#pp-dialog-modal .pp-modal-primary');
    await p.click('#pp-dialog-modal .pp-modal-primary');
    await p.waitForSelector('#pp-dialog-modal input');
    await p.fill('#pp-dialog-modal input', 'Par statut');
    await p.click('#pp-dialog-modal .pp-modal-primary');
    await p.waitForSelector('#pp-dialog-modal:not([hidden]):has-text("Views")');
    await shot(p, 'vues-accord');
    assert.equal(await p.evaluate(() => window.__tuesday.vues.colonneExiste), false);
    await p.click('#pp-dialog-modal .pp-modal-primary');
    await p.waitForFunction(() => window.__tuesday.vues.liste.length === 1);
    await p.evaluate(() => window.__tuesday.regler({ regroupement: 'aucun', tri: 'manuel' }));
    await affichage();
    await shot(p, 'vues-menu');
    await p.locator('.tu-menu-item', { hasText: 'Par statut' }).first().click();
    assert.deepEqual(await p.evaluate(() => [window.__tuesday.reglages.regroupement, window.__tuesday.reglages.tri]), ['statut', 'echeance']);
    await p.keyboard.press('Escape');
    await p.click('[data-geste="annuler"]');
    await p.waitForFunction(() => window.__tuesday.vues.liste.length === 0);
    await p.context().close();
  });

  await essai('modèles de départ : depuis le menu des projets, un projet avec comités naît garni, rangé par phases, avec ses jalons', async () => {
    const p = await page();
    await p.click('.tu-projet');
    await p.locator('.tu-menu-item', { hasText: 'depuis un modèle' }).click();
    await p.waitForSelector('[data-mep="modele"]');
    assert.equal(await p.inputValue('[data-mep="modele"]'), 'comites');
    assert.equal(await p.isChecked('[data-mep="exemples"]'), true);
    await shot(p, 'modeles-choix');
    await p.fill('[data-mep="nom"]', 'Comites');
    await p.click('[data-geste="mep-principal"]');
    await p.waitForFunction(() => window.__tuesday.source === 'Comites' && window.__tuesday.taches.length === 14);
    await p.press('body', 'Escape');
    await p.waitForSelector('.tu-type[data-sens="jalon"]');
    await shot(p, 'modeles-tableau');
    await p.evaluate(() => window.__tuesday.regler({ vue: 'chronologie' }));
    await p.waitForSelector('.tu-barre-tache.est-jalon');
    await shot(p, 'modeles-chrono');
    await p.context().close();
  });

  await essai('portefeuille : une ligne par projet (comptes, prochaine échéance), sans défilement de page en 700 × 400 ; un nom ouvre le projet, Échap revient', async () => {
    const p = await page();
    await p.evaluate(async () => {
      const { ajouterTableDemo } = await import('/test/support/demo.js');
      const app = window.__tuesday;
      ajouterTableDemo(app.port, 'Marketing', [{ id: 1, Titre: 'Plan de lancement du site public et de la campagne', Statut: 'En cours', Echeance: -3 }, { id: 2, Titre: 'Affiches', Echeance: 4 }, { id: 3, Titre: 'Bilan', Statut: 'Terminé' }]);
      app.modele = await app.port.modele();
      const mapping = app.mapping;
      await app.enregistrerProjet('Site');
      await app.ouvrir('Marketing', mapping, null);
      await app.enregistrerProjet('Marketing');
      await app.ouvrirProjet(app.projets.find(x => x.nom === 'Site'));
    });
    await p.click('.tu-projet');
    await p.locator('.tu-menu-item', { hasText: 'Portefeuille' }).click();
    await p.waitForSelector('.tu-porte-table tbody tr');
    assert.equal(await p.locator('.tu-barre-travail .tu-travail-nom').textContent(), 'Portefeuille');
    assert.equal(await p.locator('.tu-porte-table tbody tr').count(), 2);
    const marketing = p.locator('.tu-porte-table tbody tr', { hasText: 'Marketing' });
    assert.deepEqual(await marketing.locator('td[data-colonne]').allTextContents().then(l => l.slice(0, 3)), ['2', '1', '1']);
    assert.match(await marketing.locator('[data-colonne="prochaine"]').textContent(), /Affiches/);
    assert.deepEqual(await p.evaluate(() => [document.documentElement.scrollWidth > window.innerWidth, document.querySelector('.tu-porte-bloc').scrollWidth > document.querySelector('.tu-porte-bloc').clientWidth]), [false, false]);
    await shot(p, 'portefeuille-clair');
    await p.locator('.tu-porte-nom', { hasText: 'Marketing' }).click();
    await p.waitForSelector('.tu-tableau');
    assert.equal(await p.textContent('.tu-projet-nom'), 'Marketing');
    await p.click('.tu-projet');
    await p.locator('.tu-menu-item', { hasText: 'Portefeuille' }).click();
    await p.waitForSelector('.tu-porte');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.tu-tableau');
    await p.context().close();
  });

  await essai('mon travail : deux projets, mes tâches ouvertes par échéance, une tâche ouvre son projet sur sa fiche, Échap revient ; grisé sans personne reconnue', async () => {
    const p = await page();
    await p.evaluate(async () => {
      const { ajouterTableDemo } = await import('/test/support/demo.js');
      const app = window.__tuesday;
      ajouterTableDemo(app.port, 'Marketing', [{ id: 1, Titre: 'Plan de lancement', Statut: 'En cours', Responsable: [2], Echeance: -3 }, { id: 2, Titre: 'Affiches', Responsable: [2], Echeance: 4 }, { id: 3, Titre: 'Budget', Responsable: [3], Echeance: 1 }]);
      app.modele = await app.port.modele();
      const mapping = app.mapping;
      await app.enregistrerProjet('Site');
      await app.ouvrir('Marketing', mapping, null);
      await app.enregistrerProjet('Marketing');
      await app.ouvrirProjet(app.projets.find(x => x.nom === 'Site'));
      app.poserIdentite({ email: 'm.dupont@exemple.test' });
    });
    await p.click('.tu-projet');
    await p.locator('.tu-menu-item', { hasText: 'Mon travail' }).click();
    await p.waitForSelector('.tu-travail [data-plage]');
    assert.equal(await p.locator('.tu-barre-travail .tu-travail-nom').textContent(), 'Mon travail');
    assert.ok((await p.locator('[data-plage="retard"] .tu-travail-tache').count()) >= 2);
    assert.equal(await p.locator('[data-plage="semaine"] .tu-travail-tache', { hasText: 'Affiches' }).count(), 1);
    assert.equal(await p.locator('.tu-travail-tache', { hasText: 'Budget' }).count(), 0, 'la tâche d\'une autre personne n\'y est pas');
    await shot(p, 'mon-travail-clair');
    await p.locator('.tu-travail-tache', { hasText: 'Affiches' }).click();
    await p.waitForSelector('.tu-fiche');
    assert.equal(await p.evaluate(() => window.__tuesday.source), 'Marketing');
    assert.equal(await p.evaluate(() => window.__tuesday.ecran), 'projet');
    await p.click('.tu-projet');
    await p.locator('.tu-menu-item', { hasText: 'Mon travail' }).click();
    await p.waitForSelector('.tu-travail [data-plage]');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.tu-tableau');
    assert.equal(await p.evaluate(() => window.__tuesday.ecran), 'projet');
    await p.click('[data-geste="annuler"]', { force: true });
    await p.click('.tu-projet');
    await p.locator('.tu-menu-item', { hasText: 'Mon travail' }).click();
    await p.click('[data-geste="travail-retour"]');
    await p.waitForSelector('.tu-tableau');
    await p.context().close();
    const q = await page({ demo: 'vide', ouvrir: false });
    await q.keyboard.press('Escape');
    await q.click('.tu-projet');
    assert.equal(await q.getAttribute('.tu-menu-item:has-text("Mon travail")', 'aria-disabled'), 'true');
    assert.match(await q.getAttribute('.tu-menu-item:has-text("Mon travail")', 'title'), /Aucun projet/);
    await q.context().close();
  });

  await essai('synthèse : cinq tuiles et des comptes, « En retard » mène au tableau filtré, une tâche à rattraper ouvre sa fiche', async () => {
    const p = await page();
    await p.click('[data-vue="synthese"]');
    await p.waitForSelector('.tu-synth .tu-tuile');
    assert.equal(await p.locator('.tu-tuile').count(), 5);
    assert.equal(await p.textContent('[data-tuile="enRetard"] .tu-tuile-valeur'), '1');
    assert.ok(Number(await p.textContent('[data-tuile="faites"] .tu-tuile-valeur')) >= 1);
    assert.ok((await p.locator('[data-bloc="statuts"] .tu-synth-seg').count()) >= 3);
    assert.ok((await p.locator('[data-bloc="personnes"] .tu-synth-ligne').count()) >= 2);
    await shot(p, 'synthese-clair');
    await p.click('[data-bloc="enRetardListe"] .tu-synth-tache');
    await p.waitForSelector('.tu-fiche');
    await p.keyboard.press('Escape');
    await p.click('[data-tuile="enRetard"]');
    await p.waitForSelector('.tu-vue[data-vue="tableau"]');
    await p.waitForFunction(() => document.querySelectorAll('.tu-ligne[data-id]').length === 1);
    await p.context().close();
  });

  await essai('charge : une ligne par personne, une case par semaine ; une case liste ses tâches et ouvre la fiche ; les flèches changent de semaines', async () => {
    const p = await page();
    await p.click('[data-vue="charge"]');
    await p.waitForSelector('.tu-charge-grille');
    assert.equal(await p.locator('.tu-charge-sem').count(), 6);
    assert.ok((await p.locator('.tu-charge-ligne[data-personne]').count()) >= 3);
    assert.equal(await p.locator('.tu-charge-sem.est-courante').count(), 1);
    await shot(p, 'charge-clair');
    await p.locator('button.tu-charge-case[data-n]').first().click();
    await p.waitForSelector('.tu-menu [role^="menuitem"]');
    await p.locator('.tu-menu [role^="menuitem"]').first().click();
    await p.waitForSelector('.tu-fiche');
    await p.keyboard.press('Escape');
    const avant = await p.locator('.tu-charge-sem').first().getAttribute('data-debut');
    await p.click('[data-geste="charge-apres"]');
    await p.waitForFunction(a => document.querySelector('.tu-charge-sem').dataset.debut !== a, avant);
    assert.equal(await p.locator('.tu-charge-sem.est-courante').count(), 0);
    await p.click('[data-geste="charge-aujourdhui"]');
    await p.waitForFunction(a => document.querySelector('.tu-charge-sem').dataset.debut === a, avant);
    await p.context().close();
  });

  await essai('thème sombre et anglais : mêmes écrans, textes traduits', async () => {
    const p = await page({ sombre: true, locale: 'en-GB', ouvrir: false });
    assert.match(await p.textContent('#tu-mep h2'), /Where should your tasks go\?/);
    await shot(p, 'mise-en-place-sombre');
    await p.click('[data-geste="mep-principal"]');
    await passerMemoire(p);
    await p.waitForFunction(() => window.__tuesday.pret);
    await p.waitForSelector('.tu-tableau');
    await shot(p, 'tableau-sombre');
    assert.match(await p.textContent('[data-geste="nouvelle"]'), /New task/);
    await p.click('[data-vue="kanban"]'); await shot(p, 'kanban-sombre');
    await p.click('[data-vue="chronologie"]'); await shot(p, 'chronologie-sombre');
    await p.context().close();
  });

  await essai('largeur réelle d\'un grand cadre (1000 × 640) : fiche à côté de la vue', async () => {
    const p = await page({ largeur: 1000, hauteur: 640 });
    await p.locator('.tu-ligne[data-id="9"] .tu-titre').click();
    await p.waitForSelector('.tu-fiche');
    const [vue, fiche] = await p.evaluate(() => [document.querySelector('.tu-vue').getBoundingClientRect().right, document.querySelector('.tu-fiche').getBoundingClientRect().left]);
    assert.ok(vue <= fiche + 1, 'la vue ne passe pas sous la fiche');
    await shot(p, 'grand-cadre-clair');
    await p.context().close();
  });

  await essai('tout se fait au clavier : N crée une tâche et ouvre sa fiche sur le titre', async () => {
    const p = await page();
    await p.locator('body').click({ position: { x: 5, y: 5 } });
    await p.keyboard.press('n');
    await p.waitForSelector('.tu-fiche [data-focus="fiche:titre"]');
    assert.equal(await p.evaluate(() => document.activeElement?.dataset?.focus), 'fiche:titre');
    await p.context().close();
  });

  // L'ambiance de GFS (consigne 010) : le message d'exemple du kit (kit/test/ambiance-exemple.json, « Pop ») posé comme le fait `Ambiance.start()` (même pose, lien joué par l'essai) ; la page doit le montrer.
  const rgb = hex => { const n = parseInt(hex.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`; };
  const lireAmbiance = p => p.evaluate(() => {
    const css = (sel, prop) => getComputedStyle(document.querySelector(sel))[prop];
    return { fond: css('.tu-app', 'backgroundColor'), barre: css('.tu-barre', 'backgroundColor'), bouton: `${css('.tu-btn-principal', 'backgroundColor')} ${css('.tu-btn-principal', 'backgroundImage')}`, rondBouton: css('.tu-btn-principal', 'borderTopLeftRadius'), texte: css('.tu-app', 'color'), image: css('.tu-app', 'backgroundImage') };
  });
  async function poserAmbiance(p, message) {
    await p.evaluate(async cadeau => {
      const { createAmbiance } = await import('/kit/js/ambiance-pose.js');
      const { normalizeAmbiance } = await import('/kit/js/ambiance-message.js');
      const abonnes = new Set();
      let courant = normalizeAmbiance(cadeau);
      const lien = { ambiance: () => courant, onAmbiance: fn => { abonnes.add(fn); return () => abonnes.delete(fn); }, ready: Promise.resolve() };
      window.__ambiance = { demarre: createAmbiance({ link: lien, isDark: () => document.documentElement.getAttribute('data-theme') === 'dark' }).start(), dire: m => { courant = normalizeAmbiance(m); abonnes.forEach(fn => fn(courant)); } };
      await window.__ambiance.demarre.ready;
    }, message);
  }
  const exemple = JSON.parse(fs.readFileSync(path.join(racine, 'kit/test/ambiance-exemple.json'), 'utf8'));
  await essai('ambiance de GFS, clair : le fond de la page, la barre, le bouton plein, le texte, l\'arrondi du bouton et le décor suivent les jetons ; sans ambiance, la page reprend les siens', async () => {
    const p = await page();
    const avant = await lireAmbiance(p);
    await poserAmbiance(p, exemple);
    const apres = await lireAmbiance(p);
    assert.equal(apres.fond, rgb(exemple.clair['--bg']));
    assert.equal(apres.barre, rgb(exemple.clair['--surface']));
    assert.ok(apres.bouton.includes(rgb(exemple.clair['--accent-solid'])), `bouton plein : ${apres.bouton}`); // --fill est un dégradé de --accent-solid à --accent-end chez Pop
    assert.equal(apres.texte, rgb(exemple.clair['--text']));
    assert.notEqual(apres.fond, avant.fond);
    assert.notEqual(apres.bouton, avant.bouton);
    assert.equal(apres.rondBouton, '999px', 'jeton de forme --radius-btn');
    assert.match(apres.image, /gradient/, 'le décor --wash est posé en image de fond');
    await p.evaluate(() => window.__ambiance.dire(null));
    assert.deepEqual(await lireAmbiance(p), avant, 'GFS dit null : la page reprend ses couleurs et sa forme');
    await p.context().close();
  });
  await essai('ambiance de GFS : la coche d\'une tâche terminée se lit sur son vert, même quand l\'encre de l\'accent est noire (Brut)', async () => {
    const p = await page();
    await poserAmbiance(p, { ...exemple, clair: { ...exemple.clair, '--accent-solid': '#f7d000', '--on-accent': '#000000' } });
    const [coche, fond] = await p.evaluate(() => [getComputedStyle(document.querySelector('.tu-case.est-cochee')).color, getComputedStyle(document.querySelector('.tu-barre')).backgroundColor]);
    assert.equal(coche, fond);
    await p.context().close();
  });
  await essai('ambiance de GFS, sombre : les jetons du mode sombre ; le texte reste lisible (contraste 4,5 au moins) sur le fond et sur la barre', async () => {
    const p = await page({ sombre: true });
    await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    await poserAmbiance(p, exemple);
    const a = await lireAmbiance(p);
    assert.equal(a.fond, rgb(exemple.sombre['--bg']));
    assert.equal(a.barre, rgb(exemple.sombre['--surface']));
    assert.equal(a.texte, rgb(exemple.sombre['--text']));
    const lum = c => { const [r, g, bl] = c.match(/\d+/g).map(Number).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
    const contraste = (x, y) => (Math.max(lum(x), lum(y)) + 0.05) / (Math.min(lum(x), lum(y)) + 0.05);
    assert.ok(contraste(a.texte, a.fond) >= 4.5, `texte sur fond : ${contraste(a.texte, a.fond)}`);
    assert.ok(contraste(a.texte, a.barre) >= 4.5, `texte sur barre : ${contraste(a.texte, a.barre)}`);
    await p.context().close();
  });
  await essai('ambiance de GFS : le calendrier du kit lit aussi les jetons', async () => {
    const p = await page();
    await poserAmbiance(p, exemple);
    await p.click('[data-vue="calendrier"]');
    await p.waitForSelector('.cal-fond');
    const grille = await p.evaluate(() => [...document.querySelectorAll('.cal-fond')].map(el => getComputedStyle(el).backgroundColor));
    const permis = [rgb(exemple.clair['--surface']), rgb(exemple.clair['--surface-sunken']), rgb(exemple.clair['--bg']), 'rgba(0, 0, 0, 0)'];
    assert.ok(grille.every(c => permis.includes(c) || /^rgba?\(/.test(c)) && grille.some(c => c !== 'rgba(0, 0, 0, 0)'), `jours du calendrier : ${[...new Set(grille)]}`);
    assert.ok(!grille.includes('rgb(255, 255, 255)') || exemple.clair['--surface'] === '#ffffff', 'aucune couleur du kit écrite en dur');
    await p.context().close();
  });

  await essai('en-tête Grist Factory : la roue des Réglages puis le logo tout à droite de la barre, rien ne déborde à 700 × 400 ; la roue ouvre qui je suis, la langue, le thème, Automatiser grisé et Crédits', async () => {
    for (const largeur of [700, 560]) {
      const p = await page({ largeur });
      const m = await p.evaluate(() => {
        const r = sel => document.querySelector(sel).getBoundingClientRect();
        const barre = r('.tu-barre'); const roue = r('.tu-roue'); const logo = r('.tu-logo'); const image = document.querySelector('.tu-logo');
        return { barreDroite: barre.right, roueDroite: roue.right, logoGauche: logo.left, logoDroite: logo.right, logoLarg: logo.width, ok: image.complete && image.naturalWidth > 0, defile: document.documentElement.scrollWidth > window.innerWidth, opacite: getComputedStyle(image).opacity, rond: getComputedStyle(image).borderTopLeftRadius, bouton: image.closest('button') !== null, nouvelle: r('[data-geste="nouvelle"]').right };
      });
      assert.ok(m.ok, 'le logo est chargé'); assert.equal(m.logoLarg, 20); assert.equal(m.opacite, '0.85'); assert.equal(m.rond, '50%'); assert.equal(m.bouton, false, 'le logo n\'est pas un bouton');
      assert.ok(m.logoGauche >= m.roueDroite && m.logoGauche >= m.nouvelle, 'ordre : nouvelle tâche, roue, logo');
      assert.ok(m.logoDroite <= m.barreDroite + 0.5, `le logo reste dans la barre à ${largeur} px`);
      assert.equal(m.defile, false, `aucun défilement horizontal à ${largeur} px`);
      await p.context().close();
    }
    const p = await page();
    await p.click('[data-geste="reglages"]');
    const textes = await p.locator('.tu-menu-item, .tu-menu-titre').allTextContents();
    for (const attendu of ['Pour moi', 'Je suis', 'Langue', 'Thème', 'Pour ce document', 'Table et colonnes', 'Automatiser', 'Crédits']) assert.ok(textes.some(x => x.includes(attendu)), attendu);
    await p.click('.tu-menu [data-repli="langue"]');
    for (const langue of ['Français', 'English']) assert.equal(await p.locator('.tu-menu-item.est-enfant', { hasText: langue }).count(), 1, langue);
    assert.equal(await p.locator('.tu-menu-item').filter({ hasText: 'Automatiser' }).getAttribute('aria-disabled'), 'true');
    await p.locator('.tu-menu-item').filter({ hasText: 'Crédits' }).click();
    const credits = await p.textContent('#pp-dialog-message');
    assert.match(credits, /Grist Factory/); assert.match(credits, /grist-factory\.fr/); assert.match(credits, /GPL v3\.0/); assert.match(credits, /Version : 0\./);
    await p.keyboard.press('Escape');
    await p.click('.tu-barre .tu-projet');
    const menuProjet = await p.locator('.tu-menu-item, .tu-menu-titre').allTextContents();
    assert.ok(menuProjet.some(x => x.includes('autre table')), 'le menu du projet garde les projets et « Ouvrir une autre table »');
    assert.ok(!menuProjet.some(x => x.includes('Je suis')), 'les réglages ont quitté le menu du projet');
    await p.context().close();
  });
  await essai('en-tête Grist Factory, anglais et sombre : « Settings » et « Credits », roue et logo visibles', async () => {
    const p = await page({ locale: 'en-US', sombre: true });
    assert.equal(await p.getAttribute('[data-geste="reglages"]', 'aria-label'), 'Settings');
    await p.click('[data-geste="reglages"]');
    assert.ok((await p.locator('.tu-menu-item').allTextContents()).some(x => x.includes('Credits')));
    await p.context().close();
  });

  await essai('mise en place réussie : Tuesday propose de se souvenir de la table dans le document (accord demandé), « Plus tard » ne crée rien, « Se souvenir » crée Tuesday_Projects et garde le projet', async () => {
    const refus = await page({ ouvrir: false });
    await refus.click('[data-geste="mep-principal"]');
    await refus.waitForSelector('#pp-dialog-modal:not([hidden])');
    const texte = await refus.textContent('#pp-dialog-message');
    assert.ok(texte.split(' ').length <= 30, `trois phrases courtes : ${texte}`); assert.match(texte, /vos tables ne changent pas/);
    assert.equal(await refus.textContent('#pp-dialog-title'), 'Garder cette mise en place pour l\'équipe ?');
    assert.match(await refus.textContent('#pp-dialog-modal .gf-tables li'), /^Tuesday_Projects/, 'le nom de la table est dit avant d\'accepter');
    await refus.keyboard.press('Escape');
    await refus.waitForFunction(() => window.__tuesday.pret);
    assert.equal(await refus.evaluate(() => Boolean(window.__tuesday.modele.tables.Tuesday_Projects)), false, 'rien n\'est créé sans accord');
    assert.equal(await refus.evaluate(() => window.__tuesday.projet), null);
    await refus.context().close();
    const p = await page({ ouvrir: false });
    await p.click('[data-geste="mep-principal"]');
    await p.waitForSelector('#pp-dialog-modal:not([hidden])');
    await p.click('#pp-dialog-modal .pp-modal-primary');
    await p.waitForFunction(() => window.__tuesday.projet !== null);
    assert.equal(await p.evaluate(() => Boolean(window.__tuesday.modele.tables.Tuesday_Projects)), true);
    assert.equal(await p.evaluate(() => window.__tuesday.projet.source), 'Taches');
    await p.context().close();
  });

  // `fermer` de GFS (consigne 013) : la réponse de Tuesday, appelée comme le ferait le kit quand GFS veut laisser la place à une autre app.
  const fermer = p => p.evaluate(async () => (await import('/js/ui/fermeture.js')).reponseFermer(window.__tuesday));
  await essai('fermer : rien n\'attend → oui tout de suite ; une saisie dont on n\'est pas sorti est enregistrée par sa sortie, sans question', async () => {
    const p = await page();
    assert.deepEqual(await fermer(p), { ferme: true });
    await p.locator('.tu-ligne[data-id="1"] .tu-titre').click();
    await p.waitForSelector('.tu-fiche [data-focus="fiche:titre"]');
    await p.fill('.tu-fiche [data-focus="fiche:titre"]', 'Titre changé avant de partir');
    assert.deepEqual(await fermer(p), { ferme: true }, 'la saisie en cours est enregistrée, aucune question');
    assert.equal((await tache(p, 1)).titre, 'Titre changé avant de partir');
    assert.equal(await p.locator('#pp-dialog-modal').isVisible(), false, 'aucune question');
    await p.context().close();
  });
  await essai('fermer : un titre tapé sans Entrée est écrit par la sortie du champ, sans question (règle 16) ; rien n\'est ajouté deux fois', async () => {
    const p = await page();
    const avant = await p.evaluate(() => window.__tuesday.taches.length);
    await p.fill('.tu-ajout-champ', 'Appeler le client');
    assert.deepEqual(await fermer(p), { ferme: true });
    assert.equal(await p.locator('#pp-dialog-modal').isVisible(), false, 'aucune question : tout est écrit');
    assert.equal(await p.evaluate(() => window.__tuesday.taches.length), avant + 1, 'la tâche est écrite avant le oui');
    assert.equal(await p.evaluate(() => window.__tuesday.taches.filter(t => t.titre === 'Appeler le client').length), 1);
    await p.context().close();
  });
  await essai('toujours enregistré : un titre tapé dans un champ d\'ajout naît tout seul au bout de 2,5 s, la suite de la frappe le renomme, Entrée le finit', async () => {
    const p = await page();
    const avant = await p.evaluate(() => window.__tuesday.taches.length);
    const champ = p.locator('.tu-ajout-champ').first();
    await champ.click(); await p.keyboard.type('Prépar');
    assert.equal(await p.evaluate(() => window.__tuesday.taches.length), avant, 'pas écrit tout de suite');
    await p.waitForFunction(n => window.__tuesday.taches.length === n + 1, avant, { timeout: 5000 });
    assert.ok(await p.evaluate(() => window.__tuesday.taches.some(t => /^Prépar/.test(t.titre))));
    assert.equal(await p.evaluate(() => document.activeElement?.className), 'tu-ajout-champ', 'le champ garde le focus après l\'écriture');
    await p.keyboard.type('er la réunion');
    assert.equal(await p.locator('.tu-ajout-champ').first().inputValue(), 'Préparer la réunion', 'aucun caractère perdu pendant le rendu');
    await p.waitForFunction(() => window.__tuesday.taches.some(t => t.titre === 'Préparer la réunion'), null, { timeout: 5000 });
    assert.equal(await p.evaluate(() => window.__tuesday.taches.length), avant + 1, 'renommée, pas recréée');
    await p.keyboard.press('Enter');
    await p.waitForFunction(() => document.querySelector('.tu-ajout-champ').value === '');
    await p.keyboard.type('Autre'); await p.keyboard.press('Enter');
    await p.waitForFunction(() => window.__tuesday.taches.some(t => t.titre === 'Autre'));
    assert.equal(await p.evaluate(() => window.__tuesday.taches.length), avant + 2, 'la suivante est une nouvelle tâche');
    await p.context().close();
  });
  await essai('toujours enregistré : le titre de la fiche est écrit 2,5 s après la première touche, sans quitter le champ ; Échap revient à la dernière valeur écrite', async () => {
    const p = await page();
    await p.locator('.tu-ligne[data-id="9"] .tu-titre').click();
    await p.waitForSelector('.tu-fiche');
    const champ = p.locator('[data-focus="fiche:titre"]');
    await champ.click(); await p.keyboard.press('End'); await p.keyboard.type(' (suite)');
    await p.waitForFunction(() => /\(suite\)$/.test(window.__tuesday.tache(9).titre), null, { timeout: 5000 });
    assert.equal(await p.evaluate(() => document.activeElement?.dataset?.focus), 'fiche:titre', 'le focus reste dans le champ');
    await p.keyboard.type(' bis');
    assert.equal((await champ.inputValue()).endsWith('(suite) bis'), true, 'aucun caractère perdu pendant le rendu');
    await p.keyboard.press('Escape');
    assert.equal((await tache(p, 9)).titre.endsWith('(suite)'), true, 'Échap : la dernière valeur écrite');
    await p.context().close();
  });
  await essai('fermer : une tâche tapée avant la mise en place (rien ne peut l\'écrire) → seulement Abandonner ou Annuler', async () => {
    const p = await page({ ouvrir: false });
    await p.evaluate(() => { window.__tuesday.tacheEnAttente = { parRole: { titre: 'Brouillon' }, libelle: 'x' }; });
    const reponse = fermer(p);
    await p.waitForSelector('#pp-dialog-modal:not([hidden])');
    assert.equal(await p.locator('#pp-dialog-modal button:has-text("Ajouter")').count(), 0);
    await p.click('#pp-dialog-modal button:has-text("Abandonner")');
    assert.deepEqual(await reponse, { ferme: true });
    await p.context().close();
  });

  // ---- Audit de l'interface, lot 1 : la place au contenu (panneau de 700 × 400) ----
  await essai('tableau à 700 × 400 : les titres ont la place (colonne de 200 px au moins), les lignes font 30 px, « En retard » ne les grandit pas', async () => {
    const p = await page();
    const m = await p.evaluate(() => {
      const lignes = [...document.querySelectorAll('.tu-tableau .tu-ligne[data-id]')].map(l => l.getBoundingClientRect());
      const entete = document.querySelector('.tu-entete').getBoundingClientRect();
      return { colonne: document.querySelector('.tu-ligne[data-id] .tu-col-titre').getBoundingClientRect().width, hauteurs: [...new Set(lignes.map(r => Math.round(r.height)))], avant: Math.round(document.querySelector('.tu-barre').getBoundingClientRect().height + entete.height),
        retards: document.querySelectorAll('.tu-ligne .tu-date.est-retard').length, motsRetardVisibles: [...document.querySelectorAll('.tu-ligne .tu-retard-texte')].filter(e => e.getBoundingClientRect().width > 2).length,
        infobulle: document.querySelector('.tu-ligne .tu-date.est-retard')?.title, enteteResp: document.querySelector('.tu-entete .tu-col-resp')?.textContent, titreResp: document.querySelector('.tu-entete .tu-col-resp')?.title };
    });
    assert.ok(m.colonne >= 200, `colonne du titre : ${m.colonne} px`);
    assert.deepEqual(m.hauteurs, [30]);
    assert.ok(m.avant <= 62, `barre et en-tête : ${m.avant} px`);
    assert.ok(m.retards >= 1, 'la démonstration a une tâche en retard');
    assert.equal(m.motsRetardVisibles, 0);
    assert.equal(m.infobulle, 'Échéance : en retard');
    assert.equal(m.enteteResp, 'Resp.'); assert.equal(m.titreResp, 'Responsable');
    await shot(p, 'lot1-tableau');
    await p.context().close();
  });

  await essai('fiche : plus de pied ; « Voir dans Grist » et la corbeille sont dans l\'en-tête, nommés ; le corps gagne la place', async () => {
    const p = await page();
    await p.locator('.tu-ligne[data-id="3"]').focus(); await p.keyboard.press('Enter');
    await p.waitForSelector('.tu-fiche');
    assert.equal(await p.locator('.tu-fiche-pied').count(), 0);
    assert.equal(await p.getAttribute('.tu-fiche-tete [data-geste="supprimer"]', 'aria-label'), 'Supprimer la tâche');
    assert.equal(await p.getAttribute('.tu-fiche-tete [data-geste="voir-dans-grist"]', 'aria-label'), 'Voir dans Grist');
    const m = await p.evaluate(() => { const c = document.querySelector('.tu-fiche-corps').getBoundingClientRect(); const f = document.querySelector('.tu-fiche').getBoundingClientRect(); return { corps: c.height, basCorps: Math.round(c.bottom), basFiche: Math.round(f.bottom) }; });
    assert.ok(m.corps >= 320, `corps de la fiche : ${m.corps} px`);
    assert.equal(m.basCorps, m.basFiche);
    await shot(p, 'lot1-fiche');
    await p.context().close();
  });

  await essai('chronologie : une seule barre au-dessus des dates ; l\'échelle se choisit dans le coin, « Aujourd\'hui » y reste', async () => {
    const p = await page();
    await p.click('[data-vue="chronologie"]');
    await p.waitForSelector('.tu-chrono');
    assert.equal(await p.locator('.tu-chrono-tete').count(), 0);
    const m = await p.evaluate(() => { const e = document.querySelector('.tu-ch-entete').getBoundingClientRect(); const coin = document.querySelector('.tu-ch-coin'); return { avant: Math.round(document.querySelector('.tu-barre').getBoundingClientRect().height + e.height), deborde: coin.scrollWidth - coin.clientWidth, ligne: Math.round(document.querySelector('.tu-ch-ligne').getBoundingClientRect().height) }; });
    assert.ok(m.avant <= 84, `barre et en-tête des dates : ${m.avant} px`);
    assert.ok(m.deborde <= 0, `le coin déborde de ${m.deborde} px`);
    assert.equal(m.ligne, 30);
    await p.click('[data-geste="zoom"]');
    assert.equal(await p.locator('.tu-menu [role="menuitem"]').count(), 4);
    await p.click('.tu-menu [data-valeur="trimestre"]');
    await p.waitForFunction(() => window.__tuesday.reglages.zoom === 'trimestre');
    assert.ok((await p.evaluate(() => { const coin = document.querySelector('.tu-ch-coin'); return coin.scrollWidth - coin.clientWidth; })) <= 0, 'le coin tient aussi avec « Trimestre »');
    await p.click('.tu-ch-coin [data-geste="aujourdhui"]');
    await shot(p, 'lot1-chronologie');
    await p.context().close();
  });

  await essai('kanban à 700 × 400 : trois colonnes entières ; le responsable est sur la ligne du titre', async () => {
    const p = await page();
    await p.click('[data-vue="kanban"]');
    await p.waitForSelector('.tu-kanban .tu-carte');
    const m = await p.evaluate(() => ({ entieres: [...document.querySelectorAll('.tu-colonne')].filter(c => { const r = c.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }).length,
      respEnHaut: document.querySelectorAll('.tu-carte-haut .tu-carte-resp').length, respEnBas: document.querySelectorAll('.tu-carte-meta .tu-carte-resp').length, metaVides: [...document.querySelectorAll('.tu-carte-meta')].filter(x => !x.children.length).length }));
    assert.ok(m.entieres >= 3, `${m.entieres} colonnes entières`);
    assert.ok(m.respEnHaut >= 1); assert.equal(m.respEnBas, 0); assert.equal(m.metaVides, 0);
    await shot(p, 'lot1-kanban');
    await p.context().close();
  });

  // ---- Audit de l'interface, lot 2 et consigne 022 de GFS : un seul jeu de composants (ceux du kit) ----
  // Les boutons dont le fond est le bleu plein, parmi ceux qui se voient : un seul par écran.
  const bleus = p => p.evaluate(() => {
    const sonde = document.createElement('span'); sonde.style.setProperty('background-color', 'var(--accent-solid)'); document.body.append(sonde);
    const bleu = getComputedStyle(sonde).backgroundColor; sonde.remove();
    const fenetre = document.querySelector('#pp-dialog-modal'); const modale = fenetre?.getClientRects().length ? fenetre : null;
    return [...(modale ?? document).querySelectorAll('button')].filter(e => e.getClientRects().length && getComputedStyle(e).backgroundColor === bleu).map(e => e.textContent.trim() || e.getAttribute('aria-label') || e.className);
  });

  await essai('un seul bouton bleu plein par écran : le « + » de la barre ; les bandeaux, l\'écran vide et la fiche restent neutres', async () => {
    const p = await page();
    assert.equal((await bleus(p)).length, 1, `tableau : ${await bleus(p)}`);
    await p.locator('.tu-ligne[data-id="3"]').focus(); await p.keyboard.press('Enter'); await p.waitForSelector('.tu-fiche');
    assert.equal((await bleus(p)).length, 1, `fiche : ${await bleus(p)}`);
    await p.context().close();
    const q = await page({ demo: 'vide', ouvrir: false });
    await q.click('[data-geste="mep-plus-tard"]'); await q.waitForSelector('[data-bandeau="mise-en-place"]');
    assert.equal((await bleus(q)).length, 1, `bandeau et écran vide : ${await bleus(q)}`);
    await q.context().close();
  });

  await essai('supprimer : « Supprimer » en contour rouge puis « Annuler » à droite, aucun bleu plein dans la fenêtre', async () => {
    for (const sombre of [false, true]) {
      const p = await page({ sombre });
      await p.locator('.tu-ligne[data-id="3"]').focus(); await p.keyboard.press('Enter'); await p.waitForSelector('.tu-fiche');
      await p.click('.tu-fiche-tete [data-geste="supprimer"]'); await p.waitForSelector('#pp-dialog-modal:not([hidden])');
      assert.deepEqual(await bleus(p), []);
      const [sup, ann] = [await p.locator('#pp-dialog-modal button:has-text("Supprimer")').boundingBox(), await p.locator('#pp-dialog-modal button:has-text("Annuler")').boundingBox()];
      assert.ok(ann.x > sup.x, '« Annuler » est à droite');
      await shot(p, `lot2-supprimer-${sombre ? 'sombre' : 'clair'}`);
      await p.click('#pp-dialog-modal button:has-text("Annuler")'); await p.waitForSelector('#pp-dialog-modal', { state: 'hidden' });
      await p.context().close();
    }
  });

  await essai('un seul grisé : pointillé, sans transparence, partout où un contrôle n\'est pas disponible (barre, menu, fiche)', async () => {
    const p = await page();
    const releve = q => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => { const c = getComputedStyle(e); return { nom: e.textContent.trim() || e.getAttribute('aria-label'), bord: c.borderTopStyle, largeur: parseFloat(c.borderTopWidth), opacite: c.opacity, grise: e.classList.contains('gf-greyed') }; }), q);
    const controle = (liste, ou) => { assert.ok(liste.length > 0, `${ou} : aucun contrôle grisé à vérifier`); for (const e of liste) assert.deepEqual([e.grise, e.bord, e.largeur > 0, e.opacite], [true, 'dashed', true, '1'], `${ou} : ${e.nom}`); };
    controle(await releve('.tu-barre [aria-disabled="true"]'), 'barre'); // Rétablir : rien à rétablir
    await p.click('.tu-roue');
    controle(await releve('.tu-menu [aria-disabled="true"]'), 'menu');
    await p.keyboard.press('Escape');
    await p.evaluate(() => { window.__tuesday.port.lectureSeule = true; window.__tuesday.emettre(); });
    await p.locator('.tu-ligne[data-id="3"]').focus(); await p.keyboard.press('Enter'); await p.waitForSelector('.tu-fiche [aria-disabled="true"]');
    controle(await releve('.tu-fiche button[aria-disabled="true"]:not(.tu-pastille):not(.tu-cellule-bouton):not(.tu-case)'), 'fiche en lecture seule');
    assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.tu-fiche .tu-case[aria-disabled="true"]'), '::before').borderTopStyle), 'dashed', 'la case garde son dessin, en pointillé');
    await p.context().close();
  });

  await essai('zones de clic de 24 px au moins ; la case de sélection répond sur toute sa cellule', async () => {
    const p = await page();
    const petits = await p.evaluate(() => [...document.querySelectorAll('.tu-tableau .tu-case, .tu-tableau .tu-twist, .tu-tableau button.tu-pastille, .tu-tableau .tu-cellule-bouton, .tu-barre button, .tu-tableau .tu-col-sel:has(.tu-coche)')]
      .filter(e => e.getClientRects().length).map(e => ({ c: e.className, r: e.getBoundingClientRect() })).filter(({ r }) => r.height < 23.5 || r.width < 23.5).map(({ c, r }) => `${c} ${Math.round(r.width)}×${Math.round(r.height)}`));
    assert.deepEqual(petits, []);
    const cellule = await p.locator('.tu-ligne[data-id="3"] .tu-col-sel').boundingBox();
    await p.mouse.click(cellule.x + 2, cellule.y + 2); // à côté de la case dessinée
    assert.equal(await p.isChecked('.tu-ligne[data-id="3"] .tu-coche'), true);
    assert.equal(await p.locator('.tu-fiche').count(), 0, 'le clic à côté de la case n\'ouvre pas la fiche');
    await p.context().close();
  });

  await essai('écrans vides : icône, titre, phrase et bouton, au tableau, à la chronologie sans tâche et sous un filtre sans résultat', async () => {
    const q = await page({ demo: 'vide', ouvrir: false });
    await q.click('[data-geste="mep-plus-tard"]');
    for (const vue of ['tableau', 'chronologie']) {
      await q.click(`[data-vue="${vue}"]`); await q.waitForSelector(`.tu-vue[data-vue="${vue}"] .gf-empty`);
      assert.equal(await q.locator('.gf-empty-icon svg').count(), 1, vue);
      assert.equal(await q.textContent('.gf-empty-title'), 'Aucune tâche pour l\'instant.', vue);
      assert.match(await q.textContent('.gf-empty-text'), /toutes les vues/, vue);
      assert.equal(await q.locator('.gf-empty .gf-btn').count(), 1, vue);
      await shot(q, `lot2-vide-${vue}`);
    }
    await q.context().close();
    const p = await page({ locale: 'en-GB' });
    await p.click('.tu-recherche'); await p.keyboard.type('zzzz introuvable');
    await p.waitForSelector('.tu-tableau .gf-empty');
    assert.equal(await p.textContent('.gf-empty-title'), 'No task matches.');
    await p.click('.gf-empty .gf-btn'); await p.waitForSelector('.tu-ligne[data-id]');
    await p.context().close();
  });

  await essai('la vue ouverte dit son nom quand la barre a la place, jamais au prix du nom du projet ni d\'un débordement', async () => {
    const p = await page();
    const lire = () => p.evaluate(() => { const b = document.querySelector('.tu-barre'); const a = b.querySelector('.tu-onglet.est-actif .tu-onglet-texte'); const n = b.querySelector('.tu-projet-nom');
      return { nom: a.getClientRects().length ? a.textContent : null, deborde: b.scrollWidth - b.clientWidth, projetCoupe: n.scrollWidth > n.clientWidth, autres: [...b.querySelectorAll('.tu-onglet:not(.est-actif) .tu-onglet-texte')].filter(e => e.getClientRects().length).length }; });
    assert.deepEqual(await lire(), { nom: 'Tableau', deborde: 0, projetCoupe: false, autres: 0 });
    for (const vue of ['kanban', 'chronologie', 'calendrier', 'synthese', 'charge']) {
      await p.click(`.tu-onglet[data-vue="${vue}"]`); await p.waitForSelector(`.tu-vue[data-vue="${vue}"]`);
      const r = await lire(); assert.deepEqual([r.deborde, r.projetCoupe], [0, false], vue);
    }
    await p.click('.tu-onglet[data-vue="tableau"]'); await p.click('.tu-recherche'); await p.keyboard.type('a');
    await p.waitForSelector('.tu-recherche.est-remplie');
    assert.equal((await lire()).nom, null, 'la recherche ouverte prend la place');
    assert.equal((await lire()).deborde, 0);
    await p.context().close();
  });

  // ---- Audit de l'interface, lot 3 : des mots courts ----
  await essai('colonnes : seul le titre est marqué obligatoire ; « Autres colonnes » ouvert, le schéma s\'efface et les champs passent sur quatre colonnes', async () => {
    const p = await page({ ouvrir: false });
    await p.click('[data-mep="verifier"]'); await p.waitForSelector('.tu-roles');
    assert.equal(await p.locator('.tu-requis').count(), 1);
    assert.equal(await p.locator('.tu-role[data-role="titre"] .tu-requis').count(), 1);
    assert.equal(await p.textContent('.tu-mep-intro'), 'Tuesday a rempli ce qu\'il a reconnu. Seul le titre est nécessaire.');
    const bascule = p.locator('.tu-mep-texte button.tu-lien');
    assert.match(await bascule.textContent(), /reconnues : \d+ sur 11/);
    const ouvert = await p.evaluate(() => !document.querySelector('.tu-roles-autres').hidden);
    if (!ouvert) await bascule.click();
    assert.equal(await p.isVisible('.tu-fig'), false);
    assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.tu-roles-autres')).gridTemplateColumns.split(' ').length), 4);
    await shot(p, 'lot3-colonnes');
    await bascule.click();
    assert.equal(await p.isVisible('.tu-fig'), true, 'refermé : le schéma revient');
    await p.context().close();
  });

  await essai('en anglais, la table neuve est proposée sous le nom « Tasks » ; le résumé ne répète pas « Title : Title »', async () => {
    const p = await page({ demo: 'vide', ouvrir: false, locale: 'en-GB' });
    assert.equal(await p.inputValue('[data-mep="nom"]'), 'Tasks');
    assert.match(await p.textContent('[data-geste="mep-principal"]'), /"Tasks"/);
    await p.context().close();
    const q = await page({ ouvrir: false });
    const resume = await q.textContent('[data-carte="existante"]');
    assert.doesNotMatch(resume, /(Titre|Statut|Échéance) : \1/);
    await q.context().close();
  });

  // ---- Audit de l'interface, lot 4 : les parcours et les quatre défauts ----
  await essai('première ouverture : une seule fenêtre à la fois, sans message derrière ; « Plus tard » ne laisse pas de bandeau, même à la réouverture', async () => {
    const p = await page({ ouvrir: false });
    await p.click('[data-geste="mep-principal"]');
    await p.waitForSelector('#pp-dialog-modal:not([hidden])');
    assert.equal(await p.locator('.tu-etat').count(), 0, 'pas de message derrière la fenêtre');
    await p.keyboard.press('Escape'); await p.waitForFunction(() => window.__tuesday.pret); await p.waitForSelector('.tu-ligne[data-id]');
    assert.equal(await p.locator('.tu-bandeau').count(), 0);
    assert.equal(await p.evaluate(() => Object.keys(localStorage).some(k => k.endsWith('.plustard'))), true, 'retenu par ce navigateur');
    await p.context().close();
  });

  await essai('défaut : un clic sur une date du tableau ouvre la saisie de la date, pas la fiche', async () => {
    const p = await page();
    await p.click('.tu-ligne[data-id="3"] .tu-col-date .tu-date');
    await p.waitForSelector('.tu-ligne[data-id="3"] input[type="date"]');
    await p.click('.tu-ligne[data-id="3"] input[type="date"]');
    assert.equal(await p.locator('.tu-fiche').count(), 0);
    await p.context().close();
  });

  await essai('défaut : Échap dans la saisie de date de la fiche la referme sans erreur', async () => {
    const p = await page();
    const erreurs = []; p.on('pageerror', e => erreurs.push(e.message));
    await p.locator('.tu-ligne[data-id="3"]').focus(); await p.keyboard.press('Enter'); await p.waitForSelector('.tu-fiche');
    await p.click('.tu-fiche .tu-date >> nth=0'); await p.waitForSelector('.tu-fiche input[type="date"]');
    await p.locator('.tu-fiche input[type="date"]').press('Escape');
    if (await p.locator('.tu-fiche input[type="date"]').count()) await p.locator('.tu-fiche input[type="date"]').press('Escape'); // le sélecteur natif prend le premier Échap
    await p.waitForSelector('.tu-fiche input[type="date"]', { state: 'detached' });
    assert.equal(await p.locator('.tu-fiche').count(), 1, 'la fiche reste ouverte');
    assert.deepEqual(erreurs, []);
    await p.context().close();
  });

  await essai('défaut : l\'ajout rapide et le « + » donnent le même statut ; sous « Sans statut », la tâche y reste', async () => {
    const p = await page();
    const dernier = () => p.evaluate(() => { const a = window.__tuesday; return a.taches.reduce((m, x) => (x.id > m.id ? x : m)); });
    await p.fill('.tu-ligne-ajout [data-ajout]', 'Par le champ'); await p.press('.tu-ligne-ajout [data-ajout]', 'Enter');
    await p.waitForFunction(() => window.__tuesday.taches.some(x => x.titre === 'Par le champ'));
    const premier = await p.evaluate(() => window.__tuesday.premierStatut());
    assert.equal((await dernier()).statut, premier);
    await p.click('[data-geste="nouvelle"]'); await p.waitForSelector('.tu-fiche');
    assert.equal((await dernier()).statut, premier);
    await p.context().close();
  });

  await essai('défaut : sans accès, l\'écran dit qu\'il manque l\'accès et comment faire, pas « Aucune tâche »', async () => {
    const p = await page({ demo: 'vide', ouvrir: false });
    await p.click('[data-geste="mep-plus-tard"]');
    await p.evaluate(() => { window.__tuesday.attenteAcces = true; window.__tuesday.emettre(); });
    await p.waitForSelector('.gf-empty-title:has-text("accès")');
    await p.click('[data-geste="voir-acces"]'); await p.waitForSelector('.tu-mep-pas');
    await p.context().close();
  });

  await essai('onglet grisé : le message propose « Relier une colonne », qui ouvre l\'étape des colonnes', async () => {
    const p = await page();
    await p.evaluate(() => { window.__tuesday.mapping = { ...window.__tuesday.mapping, statut: null }; window.__tuesday.emettre(); });
    await p.waitForSelector('.tu-onglet[data-vue="kanban"][aria-disabled="true"]');
    await p.click('.tu-onglet[data-vue="kanban"]', { force: true });
    await p.click('.tu-etat [data-geste="relier"]');
    await p.waitForSelector('.tu-roles');
    assert.equal(await p.locator('.tu-role[data-role="statut"]').count(), 1);
    await p.context().close();
  });

  await essai('page : #grist-theme est un <template> posé avant le script de Grist', async () => {
    const source = fs.readFileSync(path.join(racine, 'index.html'), 'utf8');
    const cible = source.indexOf('<template id="grist-theme"></template>');
    assert.ok(cible > 0 && cible < source.indexOf('grist-plugin-api.js"></script>'));
  });

  await essai('menus : filtres et réglages tiennent dans le panneau de 400 px sans défiler, groupes repliés, un seul ouvert à la fois', async () => {
    const p = await page();
    const tient = () => p.evaluate(() => { const m = document.querySelector('.tu-menu'); const r = m.getBoundingClientRect(); return { defile: m.scrollHeight - m.clientHeight, dedans: r.top >= 0 && r.bottom <= innerHeight }; });
    await p.click('.tu-barre button[title="Filtres"]');
    assert.deepEqual(await tient(), { defile: 0, dedans: true }, 'filtres repliés');
    await p.click('.tu-menu [data-repli="priorites"]');
    await p.click('.tu-menu [data-repli="statuts"]');
    assert.equal(await p.locator('.tu-menu [aria-expanded="true"]').count(), 1);
    await p.locator('.tu-menu-item.est-enfant', { hasText: 'En cours' }).click();
    assert.equal(await p.textContent('.tu-menu [data-repli="statuts"] .tu-menu-aide'), '1', 'le nombre de cases cochées se lit sur la ligne repliée');
    await p.keyboard.press('Escape');
    await p.click('.tu-barre button[title="Affichage"]');
    assert.deepEqual(await tient(), { defile: 0, dedans: true }, 'affichage');
    await p.click('.tu-menu [data-repli="tri"]'); await p.locator('.tu-menu-item.est-enfant', { hasText: 'Échéance' }).click();
    await p.waitForFunction(() => window.__tuesday.reglages.tri === 'echeance');
    await p.keyboard.press('Escape');
    await p.click('.tu-roue');
    assert.deepEqual(await tient(), { defile: 0, dedans: true }, 'réglages');
    await p.click('.tu-menu .tu-menu-item:has-text("Table et colonnes")');
    await p.waitForSelector('#tu-mep .tu-mep-box', { state: 'visible' });
    await p.context().close();
  });

  await essai('dans GFS : le thème est grisé comme la langue, avec sa raison ; pas de titre « Je suis… » sans personne', async () => {
    const p = await page();
    const themes = await p.evaluate(async () => { const { elementsReglages } = await import('./js/ui/menu-reglages.js'); const groupe = elementsReglages(window.__tuesday, true).find(x => x.cle === 'theme');
      return groupe.enfants.map(e => [e.grise, /se choisit dans Grist Factory Suite/.test(e.raison.replace('{nom.suite}', 'Grist Factory Suite'))]); });
    assert.deepEqual(themes, [[true, true], [true, true], [true, true]]);
    await p.evaluate(() => { const a = window.__tuesday; a.mapping = { ...a.mapping, responsable: null }; a.emettre(); });
    await p.click('.tu-roue'); await p.waitForSelector('.tu-menu');
    assert.equal(await p.locator('.tu-menu [data-repli="moi"]').count(), 0);
    await p.context().close();
  });

  // ---- Passe d'agrément (recherche PM/PO : S12, S13, filtres à effacer d'un coup) ----
  await essai('kanban : changer de colonne sans glisser, au simple clic et au clavier, sans ouvrir la fiche', async () => {
    const p = await page();
    await p.click('.tu-onglet[data-vue="kanban"]'); await p.waitForSelector('.tu-carte');
    const carte = '.tu-carte[data-id="10"]';
    await p.hover(carte); await p.click(`${carte} [data-geste="deplacer"]`);
    await p.locator('.tu-menu-item', { hasText: 'En cours' }).click();
    await p.waitForFunction(() => window.__tuesday.tache(10).statut === 'En cours');
    assert.equal(await p.locator('.tu-fiche').count(), 0);
    await p.locator(`${carte} [data-geste="deplacer"]`).focus(); await p.keyboard.press('Enter'); await p.waitForSelector('.tu-menu');
    await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter');
    await p.waitForFunction(() => window.__tuesday.tache(10).statut !== 'En cours');
    assert.equal(await p.locator('.tu-fiche').count(), 0, 'Entrée sur le bouton n\'ouvre pas la fiche');
    await p.context().close();
  });

  await essai('filtres : « Tout effacer » apparaît dès deux filtres et les retire tous, la recherche comprise', async () => {
    const p = await page();
    await p.evaluate(() => window.__tuesday.regler({ filtres: { ...window.__tuesday.reglages.filtres, retard: true } }));
    await p.waitForSelector('.tu-etiquette-filtre');
    assert.equal(await p.locator('.tu-effacer-tout').count(), 0, 'un seul filtre : sa croix suffit');
    await p.click('.tu-recherche'); await p.keyboard.type('er');
    await p.click('.tu-effacer-tout');
    await p.waitForSelector('.tu-etiquette-filtre', { state: 'detached' });
    await p.context().close();
  });

  await essai('la fiche s\'anime à son ouverture, pas à chaque changement qu\'on y fait', async () => {
    const p = await page();
    await p.locator('.tu-ligne[data-id="3"]').focus(); await p.keyboard.press('Enter'); await p.waitForSelector('.tu-fiche.est-nouvelle');
    await p.evaluate(() => window.__tuesday.emettre()); await p.waitForFunction(() => document.querySelector('.tu-fiche') && !document.querySelector('.tu-fiche.est-nouvelle'));
    await p.context().close();
  });

  await essai('barre du haut : à toute largeur, avec un long nom de projet et deux filtres, rien n\'est coupé ; au large, tout a son nom', async () => {
    for (const lang of ['fr', 'en']) {
      const p = await page({ largeur: 1500 });
      await p.evaluate(async langue => { (await import('../../kit/js/i18n.js')).I18n.setLanguage(langue); const a = window.__tuesday; a.projet = { id: 1, nom: 'Déploiement du nouveau portail des agents', source: a.source }; a.regler({ filtres: { ...a.reglages.filtres, statut: ['À faire'], priorite: ['Haute'] } }); }, lang);
      const coupes = () => p.evaluate(() => { const bord = document.querySelector('.tu-barre').getBoundingClientRect().right + 0.5; return [...document.querySelectorAll('.tu-barre button, .tu-barre .tu-logo, .tu-recherche')].filter(e => e.getBoundingClientRect().right > bord).map(e => e.dataset.vue || e.dataset.geste || e.className); });
      const caches = () => p.evaluate(() => [...document.querySelectorAll('.tu-barre .tu-onglet-texte, .tu-barre .tu-btn-texte')].filter(e => !e.offsetParent).length);
      await p.waitForTimeout(150);
      assert.equal(await caches(), 0, `${lang} : au large, chaque contrôle dit son nom`);
      for (const largeur of [1366, 1280, 1150, 1060, 990, 900, 800, 761, 700, 560, 1500]) {
        await p.setViewportSize({ width: largeur, height: 400 });
        await p.waitForTimeout(150);
        assert.deepEqual(await coupes(), [], `${lang} à ${largeur} px`);
      }
      assert.equal(await caches(), 0, `${lang} : la barre reprend ses mots en s'élargissant`);
      await p.context().close();
    }
  });

  await essai('300 tâches à 700 × 400 : chaque vue s\'affiche en moins de 1,5 s, la recherche trouve en deux frappes, rien ne déborde à 560 ni à 700 px', async () => {
    for (const largeur of [560, 700]) {
      const p = await page({ largeur });
      await p.evaluate(async () => { const a = window.__tuesday; const n = 300; const statuts = a.choix('statut').map(c => c.valeur);
        await a.port.appliquer([['BulkAddRecord', 'Taches', Array.from({ length: n }, (_, i) => 1000 + i), { Titre: Array.from({ length: n }, (_, i) => `Dossier ${String(i).padStart(3, '0')}${i === 217 ? ' zèbre' : ''}`), Statut: Array.from({ length: n }, (_, i) => statuts[i % statuts.length]) }]]); await a.lire(); a.emettre(); });
      for (const vue of ['kanban', 'chronologie', 'synthese', 'charge', 'tableau']) {
        const debut = Date.now();
        await p.click(`.tu-onglet[data-vue="${vue}"]`); await p.waitForSelector(`.tu-vue[data-vue="${vue}"]`);
        await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
        assert.ok(Date.now() - debut < 1500, `${vue} à ${largeur} px : ${Date.now() - debut} ms`);
        assert.equal(await p.evaluate(() => { const b = document.querySelector('.tu-barre'); return b.scrollWidth - b.clientWidth; }), 0, `${vue} à ${largeur} px : la barre déborde`);
      }
      await p.click('.tu-recherche'); await p.keyboard.type('zè');
      await p.waitForFunction(() => document.querySelectorAll('.tu-ligne[data-id]').length === 1);
      await shot(p, `agrement-volume-${largeur}`);
      await p.context().close();
    }
  });

  await essai('budgets (cahier 9.4 et 10.4) : 5 000 lignes s\'affichent, se filtrent et se modifient sans attente', async () => {
    const p = await page(); p.setDefaultTimeout(30000);
    const m = await p.evaluate(async () => { const a = window.__tuesday; const statuts = a.choix('statut').map(c => c.valeur); const n = 5000 - a.taches.length;
      await a.port.appliquer([['BulkAddRecord', 'Taches', Array.from({ length: n }, (_, i) => 10000 + i), { Titre: Array.from({ length: n }, (_, i) => `Dossier ${i}`), Statut: Array.from({ length: n }, (_, i) => statuts[i % statuts.length]) }]]);
      await a.lire();
      const chrono = async fn => { const t0 = performance.now(); await fn(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); document.body.offsetHeight; return Math.round(performance.now() - t0); };
      return { affichage: await chrono(() => a.emettre()), modification: await chrono(() => a.modifier(3, { statut: statuts[0] }, 'x')), kanban: await chrono(() => a.regler({ vue: 'kanban' })) };
    });
    process.stdout.write(`     ${JSON.stringify(m)}\n`);
    assert.ok(m.affichage < 1500 && m.modification < 1500 && m.kanban < 1500, JSON.stringify(m));
    await p.context().close();
  });

  // ---- Suite du cahier (23/12) : suivi du prévu et du temps, copie, ligne liée, renommer sur place, champs affichés, couloirs, structure ----
  const app = (p, fn, arg) => p.evaluate(fn, arg);

  await essai('suivi : les colonnes du prévu et du temps s\'ajoutent après un accord qui les nomme, puis l\'écart se voit ; Annuler les retire', async () => {
    const p = await page();
    await p.click('.tu-ligne[data-id="3"] .tu-col-titre'); await p.waitForSelector('.tu-fiche');
    await p.click('[data-geste="colonnes-suivi"]'); await p.waitForSelector('#tu-options .pp-modal-box', { state: 'visible' });
    assert.match(await p.locator('.tu-options-liste').innerText(), /Taches.*Début prévu, Échéance prévue, Temps passé/);
    await p.uncheck('[data-groupe="temps"]');
    assert.doesNotMatch(await p.locator('.tu-options-liste').innerText(), /Temps/);
    await p.check('[data-groupe="temps"]');
    await shot(p, 'suivi-accord');
    await p.click('[data-geste="colonnes-ok"]');
    await p.waitForFunction(() => window.__tuesday.mapping.tempsPasse);
    await p.click('[data-geste="reprendre-prevu"]');
    await p.waitForFunction(() => window.__tuesday.tache(3).finPrevue);
    await p.evaluate(async () => { const a = window.__tuesday; const t = a.tache(3); const d = new Date(`${t.fin}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 4); await a.modifier(3, { echeance: d.toISOString().slice(0, 10) }, 'x'); });
    await p.waitForSelector('.tu-ligne[data-id="3"] .tu-glisse');
    assert.equal(await p.locator('.tu-ligne[data-id="3"] .tu-glisse').innerText(), '+4 j');
    await p.fill('.tu-previsions input[type="number"]', '2.5'); await p.press('.tu-previsions input[type="number"]', 'Enter');
    await p.waitForFunction(() => window.__tuesday.tache(3).tempsPasse === 2.5);
    await shot(p, 'suivi-fiche');
    await p.context().close();
  });

  await essai('copie et ligne liée : dupliquer ouvre la copie ; le responsable mène à sa ligne avec un fil d\'Ariane, et on revient', async () => {
    const p = await page();
    await p.click('.tu-ligne[data-id="3"] .tu-col-titre'); await p.waitForSelector('.tu-fiche');
    await p.click('[data-geste="liee-responsable"]');
    await p.waitForSelector('.tu-liee');
    assert.match(await p.locator('.tu-liee').innerText(), /S\. Martin/);
    await shot(p, 'ligne-liee');
    await p.click('[data-fil="0"]'); await p.waitForSelector('.tu-liee', { state: 'detached' });
    await p.click('.tu-fiche [data-geste="dupliquer"]');
    await p.waitForFunction(() => window.__tuesday.selection > 12);
    assert.match(await app(p, () => window.__tuesday.tache(window.__tuesday.selection).titre), /\(copie\)$/);
    await p.context().close();
  });

  await essai('tableau au clavier : flèches entre les lignes, F2 renomme sur place, Entrée écrit, Échap annule ; le crayon fait de même', async () => {
    const p = await page();
    await p.focus('.tu-ligne[data-id="1"]');
    await p.keyboard.press('ArrowDown');
    const suivante = await app(p, () => Number(document.activeElement.dataset.id));
    assert.ok(suivante && suivante !== 1);
    await p.keyboard.press('F2'); await p.waitForSelector('.tu-titre-champ');
    await p.keyboard.type('Titre revu'); await p.keyboard.press('Enter');
    await p.waitForFunction(id => window.__tuesday.tache(id).titre === 'Titre revu', suivante);
    await p.waitForSelector('.tu-titre-champ', { state: 'detached' });
    await p.hover('.tu-ligne[data-id="1"]'); await p.click('.tu-ligne[data-id="1"] [data-geste="renommer"]');
    await p.waitForSelector('.tu-titre-champ');
    await p.keyboard.type('zzz'); await p.keyboard.press('Escape');
    await p.waitForSelector('.tu-titre-champ', { state: 'detached' });
    assert.equal(await app(p, () => window.__tuesday.tache(1).titre), 'Cadrer le projet');
    assert.equal(await p.locator('.tu-fiche').count(), 0, 'renommer n\'ouvre pas la fiche');
    await p.context().close();
  });

  await essai('champs affichés : cacher le statut l\'ôte du tableau, le remettre le rend', async () => {
    const p = await page();
    await p.click('.tu-barre [aria-haspopup="menu"][title="Affichage"]');
    await p.click('.tu-menu [data-repli="champs"]');
    await p.locator('.tu-menu-item.est-enfant', { hasText: 'Statut' }).click();
    await p.waitForSelector('.tu-ligne .tu-col-statut', { state: 'detached' });
    await p.locator('.tu-menu-item.est-enfant', { hasText: 'Statut' }).click();
    await p.waitForSelector('.tu-ligne .tu-col-statut');
    await p.context().close();
  });

  await essai('kanban par personne : un couloir par responsable ; glisser dans un autre couloir change la personne', async () => {
    const p = await page();
    await p.evaluate(() => window.__tuesday.regler({ vue: 'kanban', regroupement: 'responsable' }));
    await p.waitForSelector('.tu-couloir');
    assert.ok(await p.locator('.tu-couloir').count() >= 4);
    await shot(p, 'kanban-couloirs');
    await p.evaluate(() => {
      const carte = document.querySelector('.tu-couloir[data-couloir="3"] .tu-carte[data-id="5"]');
      const cible = document.querySelector('.tu-couloir[data-couloir="1"] .tu-colonne[data-statut="En cours"]');
      const dataTransfer = new DataTransfer();
      for (const [el, type] of [[carte, 'dragstart'], [cible, 'dragover'], [cible, 'drop']]) el.dispatchEvent(new DragEvent(type, { dataTransfer, bubbles: true, cancelable: true }));
    });
    await p.waitForFunction(() => window.__tuesday.tache(5).responsables.map(r => r.id).join() === '1');
    await p.context().close();
  });

  await essai('structure : une colonne renommée dans Grist est suivie ; supprimée, un bandeau propose de la relier', async () => {
    const p = await page();
    await p.evaluate(async () => { const a = window.__tuesday; a.port.renommerColonne('Taches', 'Statut', 'Etat'); await a.rafraichir(); });
    await p.waitForFunction(() => window.__tuesday.mapping.statut === 'Etat');
    assert.ok(await p.locator('.tu-ligne[data-id="3"] .tu-col-statut').count());
    await p.evaluate(async () => { const a = window.__tuesday; await a.port.appliquer([['RemoveColumn', 'Taches', 'Echeance']]); await a.rafraichir(); });
    await p.waitForSelector('[data-bandeau="relier"]');
    await shot(p, 'structure-colonne-perdue');
    await p.click('[data-geste="relier"]');
    await p.waitForSelector('#tu-mep .tu-mep-box', { state: 'visible' });
    await p.context().close();
  });

  await essai('beaucoup de projets : la liste a une recherche, Entrée ouvre le premier trouvé', async () => {
    const p = await page();
    await p.evaluate(async () => { const a = window.__tuesday; for (let i = 1; i <= 10; i++) await a.enregistrerProjet(`Chantier ${String(i).padStart(2, '0')}`); await a.ouvrirProjet(a.projets[0]); });
    await p.click('.tu-projet');
    await p.waitForSelector('.tu-menu-recherche:focus');
    await p.keyboard.type('07 chantier');
    await p.waitForFunction(() => document.querySelectorAll('.tu-menu [data-cherche]').length === 1);
    await shot(p, 'projets-recherche');
    await p.keyboard.press('Enter');
    await p.waitForFunction(() => window.__tuesday.projet?.nom === 'Chantier 07');
    await p.context().close();
  });

  await essai('aucune violation de la politique de sécurité, aucune erreur de page', async () => {
    assert.deepEqual(violations, []);
  });

  await b.close();
  s.close();
  const ratees = resultats.filter(r => !r[0]);
  process.stdout.write(`\n${resultats.length - ratees.length}/${resultats.length} essais du navigateur\n`);
  process.exit(ratees.length ? 1 : 0);
})();
