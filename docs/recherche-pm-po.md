# Attentes des chefs de projet et de l'UI/UX : recherche PM/PO pour Tuesday

Version du 23/12/2026, sur Tuesday 0.1.18. Complète `etude-existant.md` (ce qui existe), `sources/besoins-forum-gfs.md` (ce que demande le forum Grist) et le cahier (`cahier-des-charges.md`, sections 2, 3, 11). Recherche seule : aucun code. Chaque recommandation hors cahier passe par une carte de décision d'Antoine avant d'être codée.

## 1. L'essentiel en sept points

1. **Le chef de projet n'achète pas des vues, il achète trois réponses** : « où en est-on ? », « qui fait quoi pour quand ? », « qu'est-ce que je dis au point de jeudi ? ». Tuesday couvre bien les deux premières ; la troisième (préparer et rendre compte) est son plus grand trou.
2. **Les outils sont abandonnés pour trois raisons récurrentes** : trop de choses à configurer, un système parallèle qui reste à côté (le tableur), du bruit (notifications, champs inutiles). La donnée qui reste dans Grist supprime déjà le système parallèle : c'est l'argument n° 1 de Tuesday, à ne pas gâcher par de la configuration.
3. **Ce qui manque presque partout, ce sont les dépendances et la vue d'ensemble** (PMI 2026 : la planification de scénarios est utilisée par une personne sur cinq seulement ; Capterra : Gantt et flux automatisés sont les fonctions les plus souhaitées par les insatisfaits). Tuesday a déjà les dépendances ; il lui manque de les rendre **actionnables** (décaler les successeurs avec aperçu).
4. **Le secteur public ajoute trois besoins que les outils grand public couvrent mal** : la trace (qui a changé quoi, quand), le registre des décisions et des risques, et le rapport pour une instance (COPIL) ou pour des personnes extérieures à l'équipe.
5. **Côté interface, les attentes sont stables et connues** : changer une valeur sans ouvrir de formulaire, filtres qui restent et se voient, compteurs partout, actions groupées dans le contexte, un nouvel arrivant qui comprend le tableau en une minute. Tuesday en a déjà la plupart ; les écarts sont listés en section 5.
6. **Une exigence d'accessibilité s'applique au kanban** : le glisser-déposer doit avoir une alternative au simple clic (WCAG 2.2, critère 2.5.7, niveau AA). À vérifier dans le kanban de Tuesday.
7. **Ce qu'il faut refuser** reste ce que le cahier refuse déjà (workflow à la Ultra Kanban, tableaux blancs, IA, chat). La recherche le confirme : la complexité est la première plainte contre monday et ClickUp.

## 2. Ce que vaut cette recherche (à lire avant de s'en servir)

C'est une recherche **documentaire**, pas une enquête de terrain : aucun entretien avec des chefs de projet n'a été fait.

| Source | Ce qu'elle apporte | Réserve |
|---|---|---|
| Capterra, enquête utilisateurs de logiciels de gestion de projet (mars 2021, 422 chefs de projet aux États-Unis) | Complexité ou apprentissage 43 %, intégration difficile 38 %, manque de personnel formé 36 % ; 59 % des équipes sont transverses ; 92 % de satisfaits | Ancienne, américaine |
| PMI, Pulse of the Profession 2026 | 81 % jugent les projets plus complexes ; 31 % des projets complexes n'atteignent pas leurs bénéfices ; avec un cadre méthodologique : 72 % de réussite contre 61 % ; 35 % n'en ont pas utilisé ; alignement du commanditaire au départ : 39 % des meilleurs contre 30 % des moins bons | Chiffres de l'éditeur de l'enquête, formation PMI |
| Avis Capterra de monday.com et ClickUp (décembre 2026, environ 35 et 25 avis lus) | Plaintes : apprentissage, lenteur sur gros volume, notifications, prix, mobile ; atouts : facilité, vues personnalisables, visibilité en temps réel | Échantillon des premières pages, pas la totalité |
| Asana, Anatomy of Work | 60 % du temps de travail passé à « travailler sur le travail » (relances, points d'avancement) ; plus de 10 000 personnes interrogées | Source d'un éditeur concurrent ; année non donnée |
| CIO, Breeze, The Digital Project Manager (secteur public) | Raisons d'abandon, critères d'achat publics | Articles de conseil, pas des mesures |
| W3C, WCAG 2.2 | Critère 2.5.7 sur le glisser | Norme, fait foi |

À **revérifier** (connaissance générale, non relu ici) : tout ce qui est dit de la hiérarchie interne de ClickUp et des types de colonnes de monday. L'exigence exacte du RGAA sur ce critère n'a pas été lue : le RGAA suit WCAG, la version 2.2 est plus récente.

Recommandation : cinq entretiens de vingt minutes avec des chefs de projet de l'instance DINUM (voir section 7) valent plus que tout ce document pour trier les priorités ci-dessous.

## 3. Ce que les chefs de projet attendent d'un outil

### 3.1 Les six tâches à accomplir

| Tâche | Ce que la personne fait | Ce qu'elle attend de l'outil | Tuesday aujourd'hui |
|---|---|---|---|
| **Savoir où on en est** | Ouvre le projet, cherche le retard | Retard et avancement visibles sans cliquer | Synthèse, étiquettes de retard, compteurs : bien couvert |
| **Répartir et équilibrer** | Regarde qui a quoi, qui déborde | Charge par personne, sans accuser | Vue Charge ; attention au ton (forum, Gestion de projet 14 : un indicateur de surcharge fait peur) |
| **Préparer le point** | Prépare un COPIL ou un point d'équipe | Une page à montrer ou imprimer : fait, en retard, à venir, décisions à prendre | **Trou** : aucun export ni vue « point » |
| **Anticiper** | Se demande ce qui glisse si une tâche glisse | Dépendances, jalons, effet sur les suivants | Dépendances et flèches faites ; décaler les suivants **absent** |
| **Garder la trace** | Retrouve qui a décidé quoi | Commentaires, journal des changements, registre des décisions et risques | Commentaires faits ; journal et registre **absents** |
| **Rendre compte** | Montre l'avancement à la direction ou à un partenaire | Vue épurée, en lecture, sans boutons | Lecture seule grisée existe ; pas de vue « feuille de route » |

### 3.2 Contributeurs et lecteurs

- **Contributeur** : veut ses tâches (« Mon travail », fait en 0.1.18), changer un statut en un geste, savoir **ce qui a bougé depuis sa dernière visite**. Le cahier le dit déjà (3.1) sans que rien ne le serve aujourd'hui. Les avis ClickUp rappellent le revers : trop de notifications fait fuir.
- **Lecteur** (direction, partenaire) : comprendre en dix secondes, ne rien casser. Les outils publics demandent « partager une vue avec des personnes hors de l'équipe » (Digital Project Manager, secteur public).
- **Équipes transverses** : 59 % des équipes le sont (Capterra) et une minorité seulement travaille à plein temps sur le projet. Conséquence : la saisie doit tenir en dix secondes, sinon elle ne se fait pas.

### 3.3 Pourquoi un outil est abandonné

Réunis depuis Capterra, CIO, Breeze et les avis :

1. **Complexité de départ** (43 % chez Capterra ; « overwhelming » chez ClickUp).
2. **Le système parallèle** : si on suit les tâches ailleurs, l'outil n'est plus la référence. Pour Tuesday, le tableur et Grist sont **le même endroit** : à dire.
3. **Le déploiement en bloc** : toutes les fonctions à tous dès le premier jour. Tuesday suit la bonne pratique (quatre vues puis la suite) ; la barre à sept contrôles du cahier (principe 0) la protège. Elle compte maintenant six onglets de vue : à surveiller.
4. **Le bruit** : notifications, champs, statuts en trop.
5. **La lenteur sur gros volume** : cité sur les deux outils. Les forums Grist parlent de 200 à 400 projets (Gestion 26 et 53).
6. **L'attente irréaliste** : l'outil ne remplace pas la méthode. D'où l'intérêt d'un modèle de départ **facultatif** qui porte une méthode simple (voir F7).

## 4. Attentes d'interface (UI/UX)

Tirées de The Digital Project Manager, de l'étude d'un tableau de tâches (Cegid Compose), de Cutlefish et de la norme WCAG. À prendre comme **checklist d'audit**.

- **Un état avant un calendrier.** Les gens pensent en « où en est la tâche », pas en grille de dates : le kanban et le tableau groupé par statut restent les vues d'entrée.
- **Changer une valeur sans ouvrir de formulaire.** Statut, priorité, échéance, responsable : en place, sur la carte ou la ligne.
- **Compteurs visibles** sur chaque colonne ou groupe, **replier** une colonne, tout replier d'une commande.
- **Filtres en puces** (on voit ce qui est actif), un « tout effacer » visible, et ils **restent** à la réouverture (7 personnes sur le forum).
- **Actions groupées dans le contexte** : une barre qui apparaît dans la vue quand on coche (fait en 0.1.17).
- **Couleur cohérente** pour la priorité et le statut, **jamais seule** : un texte ou une icône doublent la couleur (lecture sans couleur, daltonisme).
- **Retard et nouveauté signalés** : une étiquette pour l'échéance dépassée, un repère bref pour ce qui vient d'arriver.
- **Un nouvel arrivant comprend le tableau en une minute** (Cutlefish). C'est un test d'acceptation à ajouter (S8, section 6).
- **Tester à volume réaliste** : un dessin qui marche à cinq tâches casse à cinquante (Cegid). Le cahier fixe des budgets (9.4) ; viser aussi un projet de 300 tâches à 700 × 400.
- **Gantt** : l'outil le plus demandé et le plus ignoré à la fois. Ses limites sont connues : dépendances illisibles au-delà d'une centaine, ressources invisibles, mise à jour quotidienne indispensable (LogRocket). Garder la **Chronologie simple** (nom du responsable sur la barre, dépendances en repère), ne pas courir après le critical path.
- **Accessibilité du glisser** : WCAG 2.2 critère 2.5.7 (AA) exige qu'une action de glisser soit faisable « par un seul pointeur sans glisser » ; le clavier seul ne suffit pas. Exemple du W3C : cliquer la carte, puis un bouton pour la déplacer. Le menu « Déplacer vers » ou le changement de statut dans la fiche peuvent suffire : **à vérifier** dans `js/ui/kanban.js` (aucune alternative n'y apparaît à la lecture rapide du code).

## 5. Écarts et recommandations

Priorité : **P1** = écart qui change l'adoption ou une exigence ; **P2** = valeur nette, effort modéré ; **P3** = plus tard. « Carte » = décision d'Antoine d'abord (hors cahier). Deux fils de développement travaillent sur le dépôt : **Fonctions** (5.1) et **Interface** (5.2).

### 5.1 Pour le fil des fonctionnalités

| N° | Recommandation | Pourquoi | Priorité | Carte |
|---|---|---|---|---|
| F1 | **Vue ou export « Point d'équipe »** : retard, terminé depuis la date choisie, à venir sur 14 jours, décisions à prendre ; impression propre (ou PDF / Markdown) | Tâche « préparer le point » : aucune réponse aujourd'hui ; Asana : 60 % du temps passe en relances et points | P1 | Oui (export hors V1 du cahier) |
| F2 | **Décaler les suivants** avec aperçu et un seul Annuler | Les dépendances existent mais n'agissent pas ; c'est déjà dans les idées | P1 | Non (dans le cahier V2) |
| F3 | **« Depuis ma dernière visite »** : repère sur ce qui a bougé, mémorisé dans le navigateur | Le contributeur fuit « ne pas savoir ce qui a bougé » ; remplace des notifications que le widget ne peut pas envoyer | P1 | Non |
| F4 | **Journal des changements** par tâche (dans la fiche, à côté des commentaires) | Trace publique : « qui a fait quoi et quand » | P2 | Oui (table ou colonne de plus) |
| F5 | **Avancement du parent** lu depuis une colonne Grist (formule de la personne ; modèle de formule proposé) | 11 personnes réclament les sous-tâches ; le calcul reste dans Grist | P2 | Non |
| F6 | **Type de ligne** (tâche, jalon, décision, risque) comme simple valeur d'une colonne Choix, avec filtre par type, pour un registre sans nouvelle table | Le secteur public tient un journal de risques et de décisions ; le modèle 1414 du forum le montre | P2 | Oui |
| F7 | **Modèle de départ « projet »** facultatif : statuts, jalons de COPIL, colonne type | PMI : 72 % de réussite avec un cadre contre 61 % ; 35 % n'en utilisent pas | P2 | Oui (déjà « avec l'accord ») |
| F8 | **Dates prévues et réelles** en colonnes facultatives, écart affiché | Demandes isolées du forum ; « prévu contre réel » est un besoin de pilotage public | P3 | Oui |
| F9 | **Coller depuis un tableur** (V2 du cahier) | Réduit le système parallèle, premier frein d'adoption | P2 | Non |
| F10 | **Vue « Feuille de route » en lecture** : phases et jalons seuls, sans boutons | Rendre compte à la direction ou à un partenaire | P2 | Oui |
| F11 | **Ton de la Charge** : jauge neutre (jours disponibles), jamais de rouge alarmiste ni de classement | Gestion de projet 14 | P2 | Non |

À ne pas faire dans Tuesday : alertes par courriel (Automation+ ou n8n), synchronisation avec les agendas extérieurs (le Calendrier+ s'en occupe, voir le backlog), objectifs, tableaux de bord riches, chat.

### 5.2 Pour le fil de l'interface

| N° | Recommandation | Pourquoi | Priorité |
|---|---|---|---|
| U1 | **Alternative au glisser dans le kanban** (menu « Déplacer vers » ou boutons, au clic) | WCAG 2.5.7 AA | P1 |
| U2 | **Couleur doublée** d'un texte ou d'une icône partout (statut, priorité, retard) | Lecture sans couleur ; la charte limite déjà les couleurs | P1 |
| U3 | **Filtres en puces** avec « tout effacer » visible ; filtres qui restent par projet | 7 personnes ; Cegid | P2 |
| U4 | **Compteurs et repli** : colonne du kanban, groupe du tableau, « tout replier » | Cegid | P2 |
| U5 | **Changer en place** : statut, priorité, échéance, responsable sur la carte et la ligne, sans fiche | Cegid ; geste emblématique de monday | P2 |
| U6 | **Test de volume** : 300 tâches, 40 projets dans la liste, à 700 × 400, avec recherche dans la liste des projets | Lenteur citée sur monday et ClickUp ; forum 200 à 400 projets | P2 |
| U7 | **Test du nouvel arrivant** : une personne qui n'a jamais vu l'outil comprend l'état du projet en une minute | Cutlefish | P2 |
| U8 | **Garder sept contrôles visibles** malgré les six onglets : mesurer à 560 et 700 px, regrouper sous « Plus » ce qui sert rarement | Principe 0 du cahier | P1 |
| U9 | **Aperçu avant une action en bloc ou un décalage** (« 12 tâches changent ») avec Annuler | Principe 6 du cahier ; confiance | P2 |
| U10 | **Vue impression** des écrans principaux (tableau, chronologie) sans le chrome | Prépare F1 | P3 |

## 6. Scénarios d'acceptation proposés

À ajouter à S1 à S7 du cahier (section 3.2).

| N° | Scénario | Critère de réussite |
|---|---|---|
| S8 | Une personne qui n'a jamais vu l'outil ouvre un projet de 40 tâches. | Elle dit, en une minute, ce qui est en retard et qui fait quoi |
| S9 | La cheffe de projet prépare le point du jeudi. | Retard, terminé de la semaine et à venir tiennent sur une page imprimable, en moins de cinq minutes |
| S10 | Un contributeur revient après une semaine. | Il voit sans chercher ce qui a bougé depuis sa dernière visite |
| S11 | Une tâche glisse de cinq jours. | Un aperçu montre les suivants touchés, un clic les décale, un Ctrl+Z défait tout |
| S12 | Une personne sans souris veut changer un statut dans le kanban. | C'est possible au clavier et au simple clic, sans glisser |
| S13 | Un projet de 300 tâches s'ouvre à 700 × 400. | Chaque vue reste fluide et lisible ; la recherche retrouve une tâche en deux frappes |

## 7. Ce qui reste à apprendre

- **Entretiens** : cinq chefs de projet de l'instance DINUM, vingt minutes chacun : « montre-moi ton dernier point d'avancement et l'outil que tu as utilisé ». Question clé : le point part-il en PDF, en diaporama ou en courriel ? La réponse décide F1 et F10. Antoine ou le fil de recherche utilisateur peut les mener ; je ne peux pas.
- **Usage de la Charge** : demander si les équipes veulent voir la charge ou si elle gêne (le forum le signale).
- **Le Gantt dans un service public** : l'utilise-t-on, ou seulement des jalons ?
- **RGAA** : lire l'exigence exacte sur le glisser-déposer pour savoir si U1 est obligatoire à la DINUM.

## 8. Sources

- Capterra, Project Management Software User Research (2021) : https://www.capterra.com/resources/project-management-software-user-research/
- PMI, Pulse of the Profession 2026 : https://www.pmi.org/about/press-media/2026/pulse-why-complex-projects-fail-best-practices-are-not-enough-system-thinking
- Avis monday.com sur Capterra : https://www.capterra.com/p/147657/monday-com/reviews/ ; avis ClickUp : https://www.capterra.com/p/158833/ClickUp/reviews/
- Breeze, ce que les gens détestent dans les outils : https://www.breeze.pm/articles/what-people-hate-most-about-popular-project-management-tools
- CIO, conseils d'adoption : https://www.cio.com/article/246982/10-tips-to-get-the-most-out-of-your-project-management-system.html
- The Digital Project Manager, outils pour le secteur public : https://thedigitalprojectmanager.com/fr/tools/meilleurs-logiciels-gestion-projet-gouvernement/
- Asana, Work about work : https://asana.com/resources/why-work-about-work-is-bad
- W3C, WCAG 2.2, critère 2.5.7 : https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements
- Cegid Compose, UX d'un tableau de tâches : https://composedesign.ila.cegid.com/blog/time-was-never-the-point-the-truth-about-task-board-ux/
- Cutlefish, les kanbans sont un défi de conception : https://cutle.fish/blog/kanban-boards-are-a-design-challenge
- LogRocket, repenser les Gantt : https://blog.logrocket.com/ux-design/reimagining-gantt-charts-ux-project-management
- Acteurs publics, le mode projet dans la fonction publique (janvier 2026) : https://acteurspublics.fr/articles/la-gestion-en-mode-projet-est-au-milieu-du-gue-dans-la-fonction-publique/ (contexte organisationnel seulement, aucun chiffre sur les outils)
