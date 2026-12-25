# Apprendre les mouvements : plan d'implémentation

> **Pour les agents :** sous-skill requis : superpowers:subagent-driven-development ou superpowers:executing-plans, tâche par tâche. Les cases `- [ ]` servent au suivi.

**But :** un parcours de petites leçons, façon Duolingo, pour savoir sans réfléchir dans quel sens tourne chaque mouvement.

**Architecture :** la logique (sens d'un mouvement, leçons, déroulé d'une séance, geste du doigt) est faite de fonctions pures dans `src/learn/` et `src/render/swipe.ts`, testées sans navigateur. Deux écrans l'utilisent : le parcours et la leçon. Le cube 3D existant apprend à reconnaître un glissement du doigt.

**Technos :** celles de l'app (TypeScript, Preact, three.js, Vitest). Aucune dépendance nouvelle.

**Spec :** la demande de l'utilisateur, « un menu (ou autre, il faut que ce soit propre) pour apprendre les différents mouvements, parce que je ne sais jamais dans quel sens tel mouvement se fait. Une sorte de Duolingo pour apprendre les mouvements », précisée ci-dessous.

## Spec

### Où

- Pas de sixième onglet. En haut de l'onglet **Mouvements**, une carte « Apprendre les mouvements » montre l'avancée et ouvre le parcours. La liste actuelle reste dessous.
- Adresses : `#/learn` (parcours) et `#/learn/<id>` (leçon). L'onglet Mouvements reste allumé.

### Les huit leçons (cube 3×3)

| id | Nom | Mouvements interrogés | Exercices |
|---|---|---|---|
| `cotes` | Droite et gauche | R R' L L' | name, pick, turn |
| `etages` | Haut et bas | U U' D D' | name, pick, turn |
| `profondeur` | Avant et arrière | F F' B B' | name, pick, turn |
| `demi` | Demi-tours | R2 L2 U2 D2 F2 B2, plus les 12 quarts de tour | name, pick |
| `tranches` | Tranches | M M' E E' S S' | name, pick, turn |
| `larges` | Larges | r r' l l' u u' d d' f f' b b' | name, pick |
| `rotations` | Rotations | x x' y y' z z' | name, pick |
| `suites` | Enchaînements | `R U R' U'`, `R' F R F'`, `U R U' R'`, `L' U' L U`, `F R U R' U' F'` | turn |

Toutes les leçons sont ouvertes. La première non réussie est mise en avant.

### Une leçon

1. **Découverte** : une carte par lettre nouvelle. Le cube joue le mouvement, puis l'inverse, avec une phrase : « R : la face droite monte. » « R' : elle descend. »
2. **12 questions** (5 pour `suites`) de trois sortes :
   - `name` : le cube joue un mouvement, on choisit son nom parmi quatre.
   - `pick` : on lit un nom, on choisit le bon dessin parmi quatre.
   - `turn` : on lit un nom, **on tourne la couche avec le doigt** sur le cube 3D.
3. **Correction immédiate** : juste ou faux, puis le bon mouvement joué avec sa phrase. Une question ratée revient à la fin. On ne perd pas de vies.
4. **Fin** : 3 étoiles sans faute, 2 jusqu'à deux questions ratées, 1 au-delà. Le meilleur résultat est gardé.

**Révision** : dès une leçon réussie, un bouton lance 12 questions, d'abord sur les mouvements les plus ratés.

### Sens de référence, vu de face (vérifié par calcul sur le cube 3D)

| Sens | Mouvements |
|---|---|
| monte | R M' L' r l' x |
| descend | L M R' l r' x' |
| le devant part à gauche | U D' E' u d' y |
| le devant part à droite | D E U' d u' y' |
| le dessus part à droite | F S B' f b' z |
| le dessus part à gauche | B F' S' b f' z' |

### Hors périmètre

Vies, monnaie, classement, rappels, sons, série de jours, leçons sur les cubes 4×4 et plus.

## Contraintes globales

- Textes en français simple. Pas de « horaire » sans dire ce qu'on voit bouger.
- Boutons de 44 px au moins. Aucun débordement horizontal à 375 px. Une question et ses réponses tiennent sans défiler sur 375×667.
- La couleur ne porte jamais seule l'information : juste et faux ont une icône et un mot.
- Un seul cube 3D monté par leçon, gardé d'une question à l'autre : iOS limite le nombre de contextes 3D.
- Fichiers en LF. Commits terminés par `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- Tests : `npx vitest run`. Types : `npx tsc --noEmit`.

## Review Focus

1. Double appui rapide sur une réponse : elle compte une seule fois (tâche 3).
2. Glissement pendant qu'une animation joue : ignoré, sans décaler le cube (tâche 5).
3. Cube déjà orienté avec le doigt avant le geste : le mouvement reconnu suit ce qu'on voit (tâche 2).
4. Sauvegarde ancienne sans `learn`, ou `learn` abîmé : l'ancienne s'importe, l'abîmée est refusée sans rien effacer (tâche 4).
5. Leçon quittée au milieu : aucune étoile donnée, et les étoiles déjà gagnées restent (tâche 4).

---

### Tâche 1 : le sens d'un mouvement en mots

**Fichiers :** créer `src/learn/words.ts`, `tests/learn.test.ts` ; modifier `src/ui/MovesPage.tsx`.

**Interfaces :** produit
- `type Way = 'monte' | 'descend' | 'gauche' | 'droite'`
- `wayOf(text: string): Way | null` (null pour un demi-tour)
- `sentence(text: string): string`

- [ ] **Étape 1 : test qui échoue.** `it.each` sur les six lignes du tableau « Sens de référence » : `expect(wayOf(m)).toBe(sens)`. Puis :

```ts
expect(wayOf('R2')).toBeNull();
expect(sentence('R')).toBe('La face droite monte.');
expect(sentence("L'")).toBe('La face gauche monte.');
expect(sentence('U')).toBe('Le devant de la face du haut part à gauche.');
expect(sentence('F')).toBe('Le dessus de la face avant part à droite.');
expect(sentence('R2')).toBe('La face droite fait un demi-tour.');
```

Un second test compare `wayOf` à l'image réelle, pour les 36 quarts de tour : une case de la couche, prise sur F (axes 0 et 1) ou U (axe 2), est déplacée par `turnMatrix(move, 0.02)` ; le signe de son déplacement en y (axe 0) ou en x doit donner le même sens.

- [ ] **Étape 2 :** `npx vitest run tests/learn.test.ts` échoue (module absent).
- [ ] **Étape 3 : implémenter** à partir de `parseMove(text, 3)` : `turns` 1 donne monte, gauche, droite pour les axes 0, 1, 2 ; `turns` 3 donne l'opposé. Noms de couche : « La face droite », « La tranche du milieu », « Les deux couches de droite », « Tout le cube ».
- [ ] **Étape 4 :** dans `MovesPage`, `sentence(...)` remplace « quart de tour horaire » sous le nom du mouvement choisi. Seulement si `n === 3` ou si le nom est une face ou une rotation ; sinon le texte actuel reste.
- [ ] **Étape 5 :** tests verts, types propres, commit « Mouvements : dit dans quel sens ça tourne ».

### Tâche 2 : tourner une couche avec le doigt

**Fichiers :** créer `src/render/swipe.ts`, `tests/swipe.test.ts` ; modifier `src/render/cube3d.ts`, `src/ui/CubeView.tsx`.

**Interfaces :** produit
- `swipeMove(sticker: number, dx: number, dy: number, yaw: number, pitch: number): string | null` (3×3, dy vers le bas de l'écran)
- `Cube3D.hit(clientX: number, clientY: number): number | null` (numéro de l'autocollant touché)
- `CubeView` reçoit `onTurn?: (move: string) => void`

- [ ] **Étape 1 : test qui échoue**, avec la vue de départ `HOME_VIEW` :

| Case | Geste (dx, dy) | Attendu |
|---|---|---|
| 23 (F, droite) | 0, -1 | `R` |
| 23 | 0, 1 | `R'` |
| 21 (F, gauche) | 0, 1 | `L` |
| 22 (F, centre) | 0, 1 | `M` |
| 19 (F, haut) | -1, 0 | `U` |
| 25 (F, bas) | 1, 0 | `D` |
| 7 (U, rangée avant) | 1, 0.3 | `F` |
| 1 (U, rangée arrière) | -1, -0.3 | `B` |

Et pour une vue tournée (`yaw = 0.62`) : case 21 vers le bas donne encore `L`. Un geste nul donne `null`.

- [ ] **Étape 2 :** le test échoue (module absent).
- [ ] **Étape 3 : implémenter.** Le signe se trompe facilement ; formule vérifiée :

```ts
// Quart de tour horaire autour de l'axe a : la face glisse selon normale × a.
const dir = new Vector3().crossVectors(normal, axis).applyMatrix4(view); // view : Euler(pitch, yaw, 0, 'XYZ')
const dot = (dir.x * dx - dir.y * dy) / Math.hypot(dir.x, dir.y);
// Parmi les deux axes non portés par la normale, garder le plus grand |dot|.
const base = [['R', 'M', 'L'], ['U', 'E', 'D'], ['F', 'S', 'B']][a][2 - p[a]];
const move = base + ((dot > 0) === (parseMove(base, 3).turns === 1) ? '' : "'");
```

- [ ] **Étape 4 :** `hit` utilise un `Raycaster` sur `stickers` (`instanceId`). Un rayon qui touche d'abord un corps noir garde l'autocollant le plus proche derrière, à moins de 0,1.
- [ ] **Étape 5 :** dans `CubeView`, si `onTurn` est donné et que le doigt part d'un autocollant, un glissement de 18 px appelle `onTurn` une seule fois et n'oriente pas le cube. Partir à côté du cube l'oriente comme avant. Sans `onTurn`, rien ne change.
- [ ] **Étape 6 :** tests verts, types propres, commit « Cube 3D : tourne une couche au doigt ».

### Tâche 3 : leçons et séance

**Fichiers :** créer `src/learn/lessons.ts`, `src/learn/session.ts` ; compléter `tests/learn.test.ts`.

**Interfaces :** produit
- `type Kind = 'name' | 'pick' | 'turn'`
- `type Lesson = { id: string; name: string; goal: string; teach: string[]; pool: string[]; kinds: Kind[] }` et `LESSONS: Lesson[]`
- `type Question = { kind: 'name' | 'pick'; move: string; options: string[] } | { kind: 'turn'; moves: string[] }`
- `type Session = { queue: Question[]; total: number; done: number; missed: number; retry: Question[]; log: [move: string, ok: boolean][] }` (`retry` : questions déjà ratées)
- `makeSession(lesson: Lesson, random?: () => number): Session`
- `reviewSession(doneIds: string[], score: Record<string, [good: number, bad: number]>, random?: () => number): Session`
- `answer(s: Session, question: Question, ok: boolean): Session`
- `stars(s: Session): 1 | 2 | 3`

- [ ] **Étape 1 : tests qui échouent**, sur 200 séances par leçon :
  - 12 questions, 5 pour `suites` ; seules les sortes et les mouvements de la leçon apparaissent ;
  - chaque mouvement du `pool` apparaît au moins une fois s'il y en a 12 ou moins, et les six demi-tours apparaissent toujours dans `demi` ;
  - jamais deux fois de suite le même mouvement ;
  - 4 options différentes, dont la bonne et son inverse (pour un demi-tour : le quart de tour et son inverse) ;
  - `parseMove` accepte chaque mouvement, et deux options ne font jamais la même chose (axe, couches, tours).

```ts
const s = makeSession(LESSONS[0]), q = s.queue[0];
const ko = answer(s, q, false);
expect(ko.queue.at(-1)).toBe(q);
expect([ko.done, ko.missed]).toEqual([0, 1]);
expect(answer(ko, q, true)).toBe(ko);          // q n'est plus la question en cours : double appui ignoré
expect(answer(s, q, true).done).toBe(1);
expect(stars({ ...s, missed: 0 })).toBe(3);
expect(stars({ ...s, missed: 2 })).toBe(2);
expect(stars({ ...s, missed: 3 })).toBe(1);
```

  - une question ratée deux fois compte une seule fois dans `missed` ;
  - `reviewSession(['cotes'], { "L'": [1, 5] })` : `L'` apparaît au moins deux fois, et rien hors de `cotes`.

- [ ] **Étape 2 :** ils échouent.
- [ ] **Étape 3 : implémenter.** Une question `turn` à un mouvement a `moves: [move]` ; `suites` découpe chaque suite en mouvements. `log` note la première réponse de chaque question, pour chacun de ses mouvements.
- [ ] **Étape 4 :** tests verts, types propres, commit « Leçons de mouvements ».

### Tâche 4 : garder les progrès

**Fichiers :** modifier `src/store/store.ts` ; créer `src/learn/progress.ts` ; compléter `tests/logic.test.ts`.

**Interfaces :** produit
- `Data.learn: { stars: Record<string, 1 | 2 | 3>; moves: Record<string, [good: number, bad: number]> }`, vide par défaut
- `finish(learn: Data['learn'], lessonId: string | null, s: Session): Data['learn']` (null pour une révision : pas d'étoiles)

- [ ] **Étape 1 : tests qui échouent :**
  - `finish` garde le meilleur nombre d'étoiles (3 puis 1 donne 3) et additionne `log` dans `moves` ;
  - `finish` sur une séance dont la `queue` n'est pas vide renvoie `learn` inchangé ;
  - une sauvegarde sans `learn` s'importe, avec `learn` vide ;
  - `learn: { stars: { cotes: 9 }, moves: {} }` est refusé avec « Cette sauvegarde est incomplète ou abîmée. », et les données en place ne changent pas ;
  - exporter puis importer rend le même `learn`.
- [ ] **Étape 2 :** ils échouent.
- [ ] **Étape 3 :** implémenter ; `importBackup` vérifie `learn` seulement s'il est présent.
- [ ] **Étape 4 :** tests verts, types propres, commit « Garde les progrès des leçons ».

### Tâche 5 : l'écran de leçon

**Fichiers :** créer `src/ui/LessonPage.tsx` ; modifier `src/ui/App.tsx`, `src/styles.css`.

**Interfaces :** utilise tout ce qui précède, plus `CubeView`, `MoveIcon`, `Confirm`, `go`. Produit `LessonPage({ id }: { id: string })`, avec `id = 'revision'` pour la révision.

- [ ] **Étape 1 :** route `learn/<id>` dans `App`, onglet Mouvements allumé. Un `id` inconnu renvoie à `#/learn`.
- [ ] **Étape 2 :** en haut, croix pour quitter (`Confirm`, texte « Quitter ? », dès la première réponse) et barre `done / total` avec `role="progressbar"`.
- [ ] **Étape 3 :** découverte : le cube joue la lettre, deux gros boutons `R` et `R'` pour rejouer, la phrase dessous, « Continuer ». Pour les leçons avec `turn`, une dernière carte invite à essayer le geste : « Glisse ton doigt sur le cube pour tourner une couche. »
- [ ] **Étape 4 :** questions :
  - `name` : « Quel est ce mouvement ? », l'animation se joue seule, bouton « Revoir », quatre noms en grille 2×2 ;
  - `pick` : « Lequel est R' ? », quatre `MoveIcon` en grille 2×2, sans lettre dessous ;
  - `turn` : « Fais R' », cube actif au doigt. Pour une suite, les lettres faites se cochent une à une.
- [ ] **Étape 5 :** correction dans un bandeau en bas (`role="status"`) : « Juste » ou « Raté, c'était R' », la phrase, « Continuer ». Après une erreur, le cube revient au départ et joue le bon mouvement. Les réponses et les gestes sont inactifs tant que le bandeau est là ou qu'une animation joue.
- [ ] **Étape 6 :** fin : étoiles, « 10 sur 12 du premier coup », mouvements ratés avec leur phrase, « Leçon suivante » et « Retour au parcours ».
- [ ] **Étape 7 : vérifier dans Edge** (`edge.mjs` du dossier de travail), un essai à la fois, à 375×667, clair et sombre :
  - leçon `cotes` finie sans faute, avec de vrais glissements (`Input.dispatchMouseEvent`) : 3 étoiles, gardées après rechargement ;
  - une erreur volontaire : la question revient à la fin ;
  - geste pendant l'animation : l'état du cube ne change pas ;
  - aucun débordement, réponses visibles sans défiler, aucune erreur de page ; captures relues à l'œil.
- [ ] **Étape 8 :** commit « Écran de leçon ».

### Tâche 6 : le parcours et la mise en ligne

**Fichiers :** créer `src/ui/LearnPage.tsx` ; modifier `src/ui/MovesPage.tsx`, `src/ui/App.tsx`, `src/ui/icons.tsx` (étoile), `src/styles.css`, `README.md`.

**Interfaces :** produit `LearnPage()` et `nextLesson(stars: Record<string, number>): Lesson | null` dans `src/learn/lessons.ts`.

- [ ] **Étape 1 : test** de `nextLesson` : `{}` donne `cotes` ; `{ cotes: 1 }` donne `etages` ; les huit réussies donnent `null`.
- [ ] **Étape 2 :** parcours : titre « Apprendre », retour vers Mouvements, huit étapes reliées par un trait. Chacune montre un `MoveIcon`, le nom, les lettres et les étoiles. La suivante porte le bouton « Commencer ». « Réviser » est en haut, dès une leçon réussie.
- [ ] **Étape 3 :** carte en haut de Mouvements : « Apprendre les mouvements », « 2 leçons sur 8 », « Continuer » (ou « Commencer », ou « Réviser » quand tout est fait).
- [ ] **Étape 4 :** suite de tests et types ; captures à 375×667 et 375×812, clair et sombre ; ligne dans le README.
- [ ] **Étape 5 :** commit « Parcours pour apprendre les mouvements », push, attendre la mise en ligne, puis refaire la leçon `cotes` sur https://leodbrt.github.io/kubo/.
