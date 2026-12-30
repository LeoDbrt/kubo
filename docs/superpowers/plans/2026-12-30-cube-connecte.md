# Cube connecté : plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Exécution ici même (choix déjà fait par l'utilisateur), une relecture complète à la fin.

**Goal:** Kubo suit un vrai cube 3×3 Bluetooth dans le chrono et les leçons.

**Architecture:** `follow.ts` : calculs purs (mélange suivi, but atteint). `link.ts` : état de la connexion, au-dessus d'un `Driver` remplaçable. L'interface ne connaît que `link.ts`.

**Spec:** docs/superpowers/specs/2026-12-30-cube-connecte-design.md

## Global Constraints
- Français simple, zones tactiles de 44 px, clair et sombre, rien ne déborde à 375×667.
- Repère du cube : blanc en haut, vert devant. Cas par cas : le même, vu après `x2`.
- Aucune régression sans cube connecté.

## Review Focus
1. Deux mouvements reçus presque ensemble : aucun perdu, ni dans le chrono ni dans une suite.
2. Demi-tour fait en deux quarts, dans un sens ou dans l'autre : pas une erreur.
3. Connexion perdue en plein chrono : on peut arrêter à la main, le temps reste juste.
4. État reçu en retard sur les mouvements : il n'efface pas le mouvement le plus récent.
5. Toucher l'écran pendant un chrono lancé par le cube, cube pas résolu : DNF, pas un faux temps.

### Task 1: Calculs (`src/smart/follow.ts`, `tests/smart.test.ts`)
Produces: `heldMove(move, cases): string`, `heldState(state, cases): State`, `relabel(from, to): State` (résoudre le résultat mène de `from` à `to`), `type Track = { steps: string[]; states: State[]; at: number; half: boolean; wrong: string }`, `track(from, steps): Track`, `follow(t, move, now): Track`, `undo(t): string`, `caseDone(goal, state): boolean`.
- [ ] Tests : mélange entier ; `U2` en `U U` et `U' U'` ; erreur puis annulation ; retour en arrière ; `relabel` + `solve3` mène au but ; `caseDone` pour tous les cas 3×3 (faux avant l'algo, vrai après) ; `heldMove` = `x2` du moteur.

### Task 2: Connexion (`src/smart/link.ts`, `tests/smart.test.ts`)
Produces: `type Driver = (o: { askMac(name): Promise<string|null>; onStatus?(s): void }) => Promise<DriverLink>` ; `type DriverLink = { name; battery; reset(): Promise<void>; close(): Promise<void>; listen(f: (e: LinkEvent) => void): void }` ; `LinkEvent = move | facelets(+serial) | battery | lost` ; `link`, `useLink()`, `onCubeMove(f)`, `connect(driver)`, `disconnect()`, `cubeIsSolved()`.
- [ ] Tests : mouvements appliqués dans l'ordre ; état en retard ignoré, état à jour adopté ; 2×2 refusé ; perte ; annulation sans message d'erreur ; adresse invalide.

### Task 3: Feuille de connexion et chrono (`SmartSheet.tsx`, `LiveCube.tsx`, `TimerPad.tsx`, `TimerPage.tsx`)
- [ ] `TimerPad` : prop `remote` = `{ begin(at), finish(at), running() }`. Lancé par le cube puis touché : DNF tant que le cube est connecté.

### Task 4: Leçons (`LessonPage.tsx`, `LearnPage.tsx`)
- [ ] File d'attente des mouvements reçus ; tranches laissées au doigt.

### Task 5: Vraie bibliothèque (`src/smart/driver.ts`)
- [ ] Demande l'accord de l'utilisateur : le mode auto a bloqué sa construction. Essai avec un GoCube simulé au niveau Bluetooth.

### Task 6: Relecture, puis mise en ligne
