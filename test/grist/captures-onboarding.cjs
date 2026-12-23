// Refait les captures du panneau d'accès de Grist montrées par la mise en place (assets/onboarding/acces-fr.png et acces-en.png), dans le vrai Grist du labo.
// Lancer d'abord `./test/grist/lancer-grist.sh`, puis `node test/grist/captures-onboarding.cjs`. À refaire quand Grist change ce panneau.
const path = require('node:path');
const { demarrer, creerDocument, ouvrir } = require('./labo.cjs');

const dossier = path.resolve(__dirname, '../../assets/onboarding');
const MARGE = 10;

(async () => {
  for (const locale of ['fr-FR', 'en-US']) {
    const labo = await demarrer({ largeur: 1280, hauteur: 720, locale, echelle: 2 });
    const { page } = labo;
    const doc = await creerDocument(labo, { acces: 'none', tables: [{ id: 'Table1', colonnes: [{ id: 'A', type: 'Any' }] }] });
    await ouvrir(labo, doc);
    await page.locator('.test-right-opener').first().click();
    const liste = page.locator('.test-config-widget-access');
    const accepter = page.locator('.test-config-widget-access-accept');
    await accepter.waitFor();
    await page.waitForTimeout(1000); // le panneau finit de glisser
    const a = await liste.boundingBox();
    const b = await accepter.boundingBox();
    const haut = a.y - 26; // le libellé « Niveau d'accès » est au-dessus de la liste
    await page.screenshot({ path: path.join(dossier, `acces-${locale.slice(0, 2)}.png`), clip: { x: a.x - MARGE, y: haut, width: a.width + 2 * MARGE, height: b.y + b.height + 14 - haut } });
    process.stdout.write(`acces-${locale.slice(0, 2)}.png : ${await page.locator('.test-config-widget-access').innerText()}\n`);
    await liste.click();
    await page.waitForTimeout(500);
    process.stdout.write(`  choix de la liste : ${(await page.locator('.test-select-menu li, .test-select-row').allInnerTexts()).join(' | ')}\n`);
    await labo.fermer();
  }
})();
