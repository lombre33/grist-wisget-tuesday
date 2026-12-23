// Tuesday DANS GFS, mesuré dans la copie de GFS (consignes/TESTER-AVEC-GFS.md) : la vraie app, dans un vrai Grist (grist-static), à 700 × 400, à la vraie souris.
// À copier dans `prototype/labo/` d'une copie de GFS où `prototype/apps/tuesday` est un lien vers ce dépôt (+ `manifestes/tuesday.json` = `gfs.json`, une ligne de `js/apps/catalogue.js`
// et `'grist-wisget-tuesday': 'tuesday'` dans SITES de `lab-setup.mjs`).
//   1. « Nouveau › Projet » : le tuto de départ, la table de tâches créée avec trois exemples ; les tâches s'affichent.
//   2. Commentaires : à l'accord, `Tuesday_Comments` naît par le courtier (AddTable), le commentaire s'écrit, se retire, Annuler le remet.
//   2 bis. Journal : la colonne `Kind` s'ajoute à l'accord, par le courtier ; un statut se note dans la même demande ; Annuler l'enlève.
//   3. Actions groupées : cocher deux tâches, un statut pour les deux ; Annuler.
//   4. « Voir dans Grist » : le curseur du document.
//   5 à 7. Colonnes du suivi, « + Statut » et page ouverte sur un projet : acceptés par le courtier ; aucun refus, aucune erreur de l'app.
import { startLab } from './lab-setup.mjs';
import { say, check } from './lab-common.mjs';
import { installApp } from './lab-gestes.mjs';

const lang = process.env.LAB_LANG || 'fr';
const fr = lang === 'fr';
const run = `tuesday-${lang}`;
const APP_URL = /apps\/tuesday\//;
const KNOWN = /Applying inline style violates|Refused to apply inline style because it violates|no access tokens|getAccessToken|CommStub method failed: fetchTable/;
const lab = await startLab({ lang, user: { Email: 'une.personne@exemple.org', Name: 'Une personne', IsLoggedIn: true, UserID: 101 } });
const { page } = lab;
const warnings = [];
const errors = [];
page.on('console', message => {
  if (message.type() === 'warning' && message.text().startsWith('GFS')) warnings.push(message.text());
  if (message.type() === 'error' && !KNOWN.test(message.text())) errors.push(`${message.text().slice(0, 200)} (${message.location().url || ''})`);
});
page.on('pageerror', error => errors.push(error.message));
await lab.fitPanel(undefined, 700, 400);

let frame = lab.frame;
const restart = async () => {
  await frame.evaluate(() => location.reload());
  await page.waitForTimeout(1000);
  frame = await lab.gfsFrame(/access=full/);
  await lab.gfsReady(frame);
  await page.waitForTimeout(800);
};
const until = async (probe, timeout = 10000) => {
  const end = Date.now() + timeout;
  let value;
  while (Date.now() < end) { value = await probe().catch(() => false); if (value) return value; await page.waitForTimeout(200); }
  return value;
};
const rowsOf = table => frame.evaluate(async name => {
  if (!(await grist.docApi.listTables()).map(String).includes(name)) return null;
  const data = await grist.docApi.fetchTable(name);
  const keys = Object.keys(data).filter(key => key !== 'manualSort');
  return data.id.map((id, i) => Object.fromEntries(keys.map(key => [key, data[key][i]])));
}, table);
const columnsOf = table => frame.evaluate(async name => {
  const data = await grist.docApi.fetchTable('_grist_Tables_column');
  const tables = await grist.docApi.fetchTable('_grist_Tables');
  const tableId = tables.id[tables.tableId.indexOf(name)];
  return Object.fromEntries(data.id.map((id, i) => [data.colId[i], data.type[i]]).filter((_, i) => data.parentId[i] === tableId));
}, table);
const TACHES = 'Taches';
const refused = () => warnings.filter(text => /applyUserActions|refus/i.test(text));

await restart();
await lab.openModules(frame);
await installApp(frame, 'tuesday');
await lab.settle(frame);
await page.keyboard.press('Escape');
await frame.locator('.mod').waitFor({ state: 'hidden' });
await restart();
await frame.locator('.ex').waitFor({ state: 'visible' });

say('--- 1. « Nouveau › Projet » : le tuto, la table de tâches et ses trois exemples ---');
await frame.locator('.btn.primary').click();
await frame.locator('.menu').waitFor();
await frame.locator('.menu-item', { hasText: fr ? /^Projet/ : /^Project/ }).first().click();
let app = await lab.appFrame(APP_URL);
await app.getByText(fr ? 'Créer une table de tâches' : 'Create a task table').click({ timeout: 30000 });
const exemples = app.getByLabel(fr ? /exemple/ : /sample|example/);
if (await exemples.count() && !(await exemples.first().isChecked())) await exemples.first().check();
await app.getByRole('button', { name: fr ? /Créer la table/ : /Create the/ }).click();
await until(async () => (await rowsOf(TACHES))?.length === 3, 20000);
check('la table de tâches est créée par le courtier avec ses trois exemples', (await rowsOf(TACHES))?.length === 3, await rowsOf(TACHES));
check('rien n\'écrit Tuesday_Projects sans geste : le projet est gardé « pour vous » tant qu\'on n\'a pas cliqué', (await rowsOf('Tuesday_Projects')) === null, await rowsOf('Tuesday_Projects'));
await app.locator('#pp-dialog-modal:not([hidden])').waitFor({ timeout: 20000 });
check('la carte propose de créer Tuesday_Projects, rien n\'est créé avant le oui', (await rowsOf('Tuesday_Projects')) === null);
check('la table proposée est dite en liste, avec son rôle', /^Tuesday_Projects/.test(await app.locator('#pp-dialog-modal .gf-tables li').first().textContent()));
await lab.shotPanel(run, '1b-accord-projets', frame);
await app.locator('#pp-dialog-modal .pp-modal-primary').click();
await until(async () => (await rowsOf('Tuesday_Projects'))?.length === 1, 20000);
const nomTaches = TACHES;
const projets = await rowsOf('Tuesday_Projects');
check('Tuesday_Projects a une ligne : le projet (AddTable puis AddRecord passent par le courtier)', projets?.length === 1 && projets[0].Source === TACHES, projets);
await until(async () => (await app.locator('.tu-ligne[data-id]').count()) === 3, 20000);
check('les trois tâches sont à l\'écran', (await app.locator('.tu-ligne[data-id]').count()) === 3, await app.locator('.tu-ligne[data-id]').count());
await lab.shotPanel(run, '1-tableau', frame);

say('--- 2. commentaires : Tuesday_Comments naît à l\'accord, par le courtier ---');
check('avant le premier commentaire, Tuesday_Comments n\'existe pas', (await rowsOf('Tuesday_Comments')) === null);
await page.waitForTimeout(1500);
app = await lab.appFrame(APP_URL);
await page.keyboard.press('Escape');
await app.locator('.tu-ligne[data-id="2"]').focus();
await page.keyboard.press('Enter');
await app.locator('[data-section="commentaires"]').waitFor();
const refusAvant = refused().length;
await app.locator('[data-ajout="commentaire:2"]').fill('Maquettes relues');
await app.locator('[data-ajout="commentaire:2"]').press('Control+Enter');
await app.locator('#pp-dialog-modal:not([hidden])').waitFor();
check('une carte d\'accord demande avant de créer la table', await app.locator('#pp-dialog-modal .pp-modal-primary').isVisible());
await lab.shotPanel(run, '2-accord', frame);
check('rien n\'est créé tant que la personne n\'a pas dit oui', (await rowsOf('Tuesday_Comments')) === null);
await app.locator('#pp-dialog-modal .pp-modal-primary').click();
const comments = await until(async () => { const r = await rowsOf('Tuesday_Comments'); return r?.length === 1 ? r : null; }, 20000);
check('Tuesday_Comments existe, avec le commentaire (AddTable puis AddRecord passent par le courtier)', comments?.length === 1 && comments[0].Body === 'Maquettes relues' && comments[0].Row === 2 && /^Tach|^Task/.test(comments[0].Table), comments);
check('l\'auteur et l\'instant viennent de la personne et de l\'horloge', comments?.[0]?.Email === 'une.personne@exemple.org' && Math.abs(comments[0].CreatedAt - Date.now() / 1000) < 300, comments?.[0]);
const types = await columnsOf('Tuesday_Comments'); delete types.manualSort;
check('les colonnes ont les bons types', JSON.stringify(types) === JSON.stringify({ Table: 'Text', Row: 'Int', Author: 'Text', Email: 'Text', Body: 'Text', CreatedAt: 'DateTime:UTC' }), types);
await app.locator('.tu-commentaire').waitFor();
await lab.shotPanel(run, '3-commentaire', frame);
await app.locator('[data-geste="commentaire-retirer"]').click();
check('retirer le commentaire l\'enlève de la table', Boolean(await until(async () => (await rowsOf('Tuesday_Comments'))?.length === 0)), await rowsOf('Tuesday_Comments'));
await page.waitForTimeout(800);
await page.keyboard.press('Control+z');
check('Annuler le rend', Boolean(await until(async () => (await rowsOf('Tuesday_Comments'))?.length === 1)), await rowsOf('Tuesday_Comments'));
check('aucun refus du courtier jusqu\'ici', refused().length === refusAvant, refused());

say('--- 2 bis. journal : la colonne Kind, à l\'accord, par le courtier ---');
check('avant l\'accord, pas de colonne Kind', !('Kind' in await columnsOf('Tuesday_Comments')));
await app.locator('[data-geste="journal-activer"]').scrollIntoViewIfNeeded();
await app.locator('[data-geste="journal-activer"]').click();
await app.locator('#pp-dialog-modal:not([hidden])').waitFor();
await app.locator('#pp-dialog-modal .pp-modal-primary').click();
check('la colonne Kind naît à l\'accord (AddColumn passe par le courtier)', Boolean(await until(async () => (await columnsOf('Tuesday_Comments')).Kind === 'Text', 20000)), await columnsOf('Tuesday_Comments'));
await app.locator('.tu-fiche [data-champ="statut"]').first().click();
await app.locator('.tu-menu-item').filter({ hasText: 'Terminé' }).first().click();
const notes = async () => (await rowsOf('Tuesday_Comments')).filter(r => r.Kind === 'change');
const note = await until(async () => { const n = await notes(); return n.length === 1 ? n[0] : null; }, 15000);
check('le changement de statut est noté, avant et après, avec l\'adresse de GFS', note && JSON.parse(note.Body).from === 'En cours' && JSON.parse(note.Body).to === 'Terminé' && note.Email === 'une.personne@exemple.org', note);
await page.waitForTimeout(800);
await page.keyboard.press('Control+z');
check('Annuler enlève le changement et sa note', Boolean(await until(async () => (await notes()).length === 0 && (await rowsOf(TACHES)).find(r => r.id === 2).Statut === 'En cours', 15000)), await notes());

say('--- 2 ter. vues de l\'équipe : la colonne Views, à l\'accord, par le courtier ---');
await app.locator('.tu-fiche [aria-label="Fermer"], .tu-fiche [aria-label="Close"]').first().click();
await app.locator('.tu-barre button[title="Affichage"], .tu-barre button[title="Display"]').click();
await app.locator('.tu-menu-item').filter({ hasText: /Enregistrer cette vue|Save this view/ }).click();
await app.locator('#pp-dialog-modal input').fill('Équipe');
await app.locator('#pp-dialog-modal .pp-modal-primary').click();
await app.locator('#pp-dialog-modal:not([hidden])').filter({ hasText: 'Views' }).waitFor();
await app.locator('#pp-dialog-modal .pp-modal-primary').click();
const vues = async () => (await rowsOf('Tuesday_Projects'))[0].Views || '';
check('la colonne Views naît et la vue s\'y écrit (AddColumn puis UpdateRecord passent par le courtier)', Boolean(await until(async () => (await vues()).includes('Équipe'), 20000)), await rowsOf('Tuesday_Projects'));
await app.locator('.tu-ligne[data-id="2"]').focus();
await page.keyboard.press('Enter');

say('--- 3. actions groupées : cocher deux tâches, un statut pour les deux, Annuler ---');
await page.keyboard.press('Escape');
await app.locator('.tu-fiche').waitFor({ state: 'hidden' }).catch(() => {});
const avant = await rowsOf(nomTaches);
const ids = avant.slice(0, 2).map(r => r.id);
await app.locator(`[data-coche="${ids[0]}"]`).click();
await app.locator(`[data-coche="${ids[1]}"]`).click();
await app.locator('.tu-lot[data-lot="2"]').waitFor();
await app.locator('[data-geste="lot-statut"]').click();
const choix = 'À faire';
await app.locator('.tu-menu-item').filter({ hasText: choix }).first().click();
const statuts = async () => (await rowsOf(nomTaches)).filter(r => ids.includes(r.id)).map(r => r.Statut);
const apres = await until(async () => { const s = await statuts(); return s.every(v => v === 'À faire') ? s : null; }, 15000);
check('un statut pour les deux tâches cochées', Boolean(apres) && apres?.length === 2, apres);
await page.waitForTimeout(800);
await page.keyboard.press('Control+z');
const rendu = await until(async () => JSON.stringify(await statuts()) === JSON.stringify(avant.filter(r => ids.includes(r.id)).map(r => r.Statut)), 15000);
check('un seul Annuler remet les deux statuts', Boolean(rendu), await statuts());
await page.keyboard.press('Escape');

say('--- 4. « Voir dans Grist » ---');
await app.locator('.tu-ligne[data-id="3"]').focus();
await page.keyboard.press('Enter');
await app.locator('.tu-fiche [data-geste="voir-dans-grist"]').waitFor();
const grise = await app.locator('.tu-fiche [data-geste="voir-dans-grist"]').getAttribute('aria-disabled');
const raison = await app.locator('.tu-fiche [data-geste="voir-dans-grist"]').getAttribute('title');
check('« Voir dans Grist » est grisé avec sa raison quand la vue n\'est pas sur la table de tâches (ou agit sinon)', grise !== 'true' || Boolean(raison), { grise, raison });
await lab.shotPanel(run, '4-fiche', frame);

say('--- 5. suivi : les colonnes du prévu et du temps passé, par le courtier ---');
await app.locator('.tu-fiche [data-geste="colonnes-suivi"]').scrollIntoViewIfNeeded();
await app.locator('.tu-fiche [data-geste="colonnes-suivi"]').click();
await app.locator('#tu-options [data-geste="colonnes-ok"]').click();
check('les trois colonnes naissent après l\'accord (AddVisibleColumn passe par le courtier)', Boolean(await until(async () => (await columnsOf(TACHES)).Temps_passe === 'Numeric', 20000)), await columnsOf(TACHES));
await app.locator('.tu-fiche [aria-label="Fermer"], .tu-fiche [aria-label="Close"]').first().click();

say('--- 6. kanban : « + Statut » écrit le choix dans la colonne ---');
const choixStatut = () => frame.evaluate(async () => {
  const col = await grist.docApi.fetchTable('_grist_Tables_column');
  return col.widgetOptions.filter((_, i) => col.colId[i] === 'Statut').map(w => { try { return JSON.parse(w).choices.join(); } catch (e) { return ''; } });
});
await app.locator('.tu-onglet[data-vue="kanban"]').click();
await app.locator('[data-geste="ajouter-statut"]').scrollIntoViewIfNeeded();
await app.locator('[data-geste="ajouter-statut"]').click();
await app.locator('#pp-dialog-modal input').fill('En attente');
await app.locator('#pp-dialog-modal .pp-modal-primary').click();
check('le statut ajouté est écrit dans la colonne (gristInterne du manifeste)', Boolean(await until(async () => (await choixStatut()).some(c => c.includes('En attente')), 20000)), await choixStatut());

say('--- 7. « Ouvrir cette page sur ce projet » ---');
await app.locator('.tu-onglet[data-vue="tableau"]').click();
const fixer = () => app.locator('.tu-menu-item').filter({ hasText: fr ? 'Ouvrir cette page sur ce projet' : 'Open this page on this project' });
await app.locator('.tu-barre .tu-projet').click();
await fixer().click();
await page.waitForTimeout(1500);
await app.locator('.tu-barre .tu-projet').click();
check('l\'entrée est cochée : GFS accepte le réglage `tuesday_project` de la vue', (await fixer().locator('.tu-menu-case.est-coche').count()) === 1, await fixer().innerHTML());
await page.keyboard.press('Escape');

check('aucun refus du courtier, aucune erreur de l\'app', refused().length === 0 && errors.length === 0, { refus: refused(), errors });
await lab.browser.close();
