// Consigne 020 de GFS : les tables et les colonnes que Tuesday crée sont en anglais dès le départ (une seule version de chaque nom), annoncées dans gfs.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TABLE_PROJETS, COLONNES_PROJETS, colonneDuRole, versLigne, depuisLigne } from '../js/core/projet.js';
import { TABLE_LIENS, COLONNES_LIENS, lienDepuisLigne, versLigneLien } from '../js/core/liens.js';
import { ROLES } from '../js/core/mapping.js';

const manifeste = JSON.parse(readFileSync(new URL('../gfs.json', import.meta.url), 'utf8'));
const ids = colonnes => colonnes.map(c => c[0]);

test('les deux tables portent des noms anglais sous le préfixe Tuesday_', () => {
  assert.equal(TABLE_PROJETS, 'Tuesday_Projects');
  assert.equal(TABLE_LIENS, 'Tuesday_Links');
  for (const t of [TABLE_PROJETS, TABLE_LIENS]) assert.ok(t.startsWith(manifeste.tables.prefixe));
});

test('Tuesday_Projects : les colonnes de la liste donnée à GFS, une colonne de texte par rôle', () => {
  assert.deepEqual(ids(COLONNES_PROJETS).slice(0, 5), ['Name', 'ProjectType', 'Folder', 'ModifiedAt', 'Source']);
  assert.deepEqual(ids(COLONNES_PROJETS).slice(-2), ['Settings', 'Schema']);
  assert.deepEqual(ROLES.map(colonneDuRole), ['ColTitle', 'ColStatus', 'ColAssignee', 'ColPredecessors', 'ColStart', 'ColDue', 'ColPriority', 'ColLabels', 'ColParent', 'ColGroup', 'ColProgress', 'ColOrder', 'ColDescription']);
});

test('Tuesday_Links : Row, File, Name, CreatedAt ; Table, App et Type étaient déjà anglais', () => {
  assert.deepEqual(ids(COLONNES_LIENS), ['Table', 'Row', 'App', 'File', 'Type', 'Name', 'CreatedAt']);
  assert.deepEqual(versLigneLien({ table: 'T', ligne: 2, choix: { app: 'a', id: '9', nom: 'N', type: 'document' }, jour: 5 }), { Table: 'T', Row: 2, App: 'a', File: '9', Type: 'document', Name: 'N', CreatedAt: 5 });
  assert.equal(lienDepuisLigne({ id: 1, Table: 'T', Row: 2, App: 'a', File: '9', Type: 'document', Name: 'N' }).fichier, '9');
});

test('une ligne de projet s\'écrit et se relit avec les seuls noms anglais', () => {
  const mapping = Object.fromEntries(ROLES.map(r => [r, null])); mapping.titre = 'Titre';
  const ligne = versLigne({ nom: 'P', source: 'T', mapping }, 10);
  assert.deepEqual(Object.keys(ligne).sort(), ids(COLONNES_PROJETS).sort());
  assert.equal(depuisLigne({ id: 1, ...ligne }).nom, 'P');
});

test('gfs.json annonce les noms anglais de la table des projets, et ce sont ceux que le code crée', () => {
  const f = manifeste.fichiers[0];
  assert.equal(f.table, TABLE_PROJETS);
  const colonnes = ids(COLONNES_PROJETS);
  for (const nom of Object.values(f.colonnes)) assert.ok(nom === 'id' || colonnes.includes(nom), nom);
  assert.deepEqual(f.colonnes, { id: 'id', nom: 'Name', type: 'ProjectType', dossier: 'Folder', date: 'ModifiedAt' });
});

test('aucun ancien nom français de table ou de colonne ne reste dans le code ni dans gfs.json', () => {
  const sources = ['js/core/projet.js', 'js/core/liens.js', 'js/liens-fichiers.js', 'js/app.js', 'js/data/grist.js', 'gfs.json'];
  for (const f of sources) assert.doesNotMatch(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), /Tuesday_(Projets|Liens)|TypeProjet|DateModif|\bCol(Titre|Statut|Debut|Echeance|Priorite|Ordre)\b/, f);
});

// Calendrier+ (0.87.0, GFS-ETAT.md de son dépôt) lit `Tuesday_Projects` par ces noms pour déplacer les tâches dans son Gantt ; les renommer fait repasser ses tâches en lecture seule, sans erreur.
test('contrat avec Calendrier+ : les noms de Tuesday_Projects qu\'il lit ne changent pas', () => {
  assert.equal(TABLE_PROJETS, 'Tuesday_Projects');
  const attendus = { titre: 'ColTitle', statut: 'ColStatus', responsable: 'ColAssignee', debut: 'ColStart', echeance: 'ColDue', groupe: 'ColGroup', description: 'ColDescription' };
  for (const [role, nom] of Object.entries(attendus)) {
    assert.equal(colonneDuRole(role), nom, `rôle ${role}`);
    assert.ok(COLONNES_PROJETS.some(([id]) => id === nom), `${nom} fait partie des colonnes de la table`);
  }
  assert.ok(['Name', 'Source'].every(nom => COLONNES_PROJETS.some(([id]) => id === nom)));
  const ligne = versLigne({ nom: 'P', source: 'Taches', mapping: { titre: 'Titre', echeance: 'Echeance' } });
  assert.equal(ligne.Source, 'Taches'); assert.equal(ligne.ColDue, 'Echeance'); assert.equal(ligne.ColTitle, 'Titre');
});

test('gfs.json : la version est celle de package.json, et le préfixe couvre Tuesday_Comments', async () => {
  const { readFileSync } = await import('node:fs');
  const { TABLE_COMMENTAIRES } = await import('../js/core/commentaires.js');
  const lire = nom => JSON.parse(readFileSync(new URL(`../${nom}`, import.meta.url), 'utf8'));
  assert.equal(lire('gfs.json').version, lire('package.json').version);
  assert.ok(TABLE_COMMENTAIRES.startsWith(lire('gfs.json').tables.prefixe));
});
