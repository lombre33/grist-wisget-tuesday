# Tuesday

Un widget de gestion de projet pour [Grist](https://www.getgrist.com), fait pour [Grist Factory Suite (GFS)](https://github.com/lombre33/grist-widget-GFS). Inspiré de monday.com pour sa clarté, volontairement bien plus simple : **on le branche sur une table Grist existante** et on voit son travail comme un projet (tableau, kanban, calendrier, chronologie), sans rien recréer.

> État : version 0.1.33 (23/12/2026) : tableau, kanban, chronologie, calendrier du kit (Calendar+), synthèse, charge, fiche, premier lancement. **Pour l'essayer : [`docs/a-tester.md`](docs/a-tester.md).**

## Lire

| Quoi | Où |
|---|---|
| Cahier des charges | [`docs/cahier-des-charges.md`](docs/cahier-des-charges.md) |
| Étude de l'existant (widgets Grist, Monday, ClickUp) | [`docs/etude-existant.md`](docs/etude-existant.md) |
| Intégration à la suite (calendrier à part, tables, liens entre apps) | [`docs/integration-suite.md`](docs/integration-suite.md) |
| **Essayer Tuesday** | [`docs/a-tester.md`](docs/a-tester.md) |
| Mise en place au premier lancement | [`docs/onboarding.md`](docs/onboarding.md) |
| État de la V1 (historique) | [`docs/etat-v1.md`](docs/etat-v1.md) |
| Maquette V1 (page à ouvrir, captures) | [`maquettes/`](maquettes/LISEZ-MOI.md) |

## Principes

- **UX d'abord** : quatre vues au premier jour, une action principale par écran, aucun réglage inutile.
- **Avec la donnée, pas à la place** : une correspondance de colonnes choisie dans l'interface ; statuts, couleurs et personnes viennent de Grist.
- **Dans la suite GFS** : un projet est un fichier de l'explorateur ; kit commun, langue et barre de GFS, grisé jamais masqué.
- **Pas de calcul dans le widget** ; pas de formulaires, d'automatisations ni de tableaux de bord riches (ils sont dans Form+, Automation+, Grist-BI).

## Essayer

Dans Grist : ajouter un widget personnalisé, adresse `https://lombre33.github.io/grist-wisget-tuesday/`, accès complet au document. Hors de Grist, la page dit seulement comment l'ouvrir.

```
node --test "test/*.test.mjs"      # essais unitaires (cœur, app, textes, hygiène)
node test/navigateur/essais.cjs    # essais dans Chromium à 700 × 400 (Playwright)
./test/grist/lancer-grist.sh       # un vrai Grist (docker), puis : node test/grist/essais.cjs
node outils/versionner.mjs         # après tout changement de JS ou de CSS (importmap, ?v=, CSP)
```

## Déploiement

Pages statiques sur GitHub Pages (`.nojekyll` à la racine), sans étape de construction. Utilisé surtout sur l'instance Grist de la DINUM.

## Stockage du navigateur

Tuesday garde des choix d'affichage dans `localStorage` (jamais le contenu d'un document, ni de tâche) : `tuesday_theme` et `tuesday_lang` (thème et langue), `tuesday.<document>.src.<table>` (la correspondance de colonnes de la dernière table choisie), `tuesday.<document>.derniere` (la dernière table ouverte), `tuesday.<document>.vu.<projet>` (une empreinte courte par tâche, pour le repère « depuis votre dernière visite » : aucun titre, aucun contenu) et `tuesday.<document>.<projet>` (les réglages de la vue). Dans GFS, ces choix partent chez GFS, qui héberge l'app. Tuesday n'écrit ni `sessionStorage`, ni IndexedDB, ni cookie. Tout accès est dans un `try/catch` : l'app marche sans.

## Sécurité

Voir [`SECURITY.md`](SECURITY.md). La page n'appelle que son propre site et le script d'API de Grist ; sa politique de sécurité ferme le reste (règles S1 à S9 de GFS : `GFS-ETAT.md`).

## Dépôt

`kit/` est un sous-module : le kit commun de GFS (`lombre33/grist-factory-kit`, commit `324cf77`, v0.55.0). Après un clone : `git submodule update --init`.

Licence : GNU GPL 3.0 (voir `LICENSE`).
