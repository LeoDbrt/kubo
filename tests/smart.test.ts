import { describe, expect, it, test } from 'vitest';
import { applyAlg, equal, isSolved, solved } from '../src/cube/cube.ts';
import { caseState, normalize } from '../src/cube/goals.ts';
import { invertAlg, simplify, tokenize } from '../src/cube/moves.ts';
import { solve3 } from '../src/cube/solve3.ts';
import { SETS } from '../src/data/library.ts';
import { caseDone, follow, heldMove, heldState, left, relabel, readFacelets, track, undo, type Track } from '../src/smart/follow.ts';

const S = solved(3);
/** Joue des mouvements comme un cube : un quart de tour à la fois. */
function play(t: Track, from: Uint8Array, moves: string): { t: Track; state: Uint8Array } {
  let state = from;
  for (const m of tokenize(moves)) { state = applyAlg(state, m, 3); t = follow(t, m, state); }
  return { t, state };
}

describe('suivre un mélange', () => {
  const steps = tokenize("R U2 F' L D2 B");
  it('avance jusqu’au bout, demi-tours dans un sens ou dans l’autre', () => {
    const { t } = play(track(S, steps), S, "R U U F' L D' D' B");
    expect([t.at, t.half, left(t), undo(t)]).toEqual([6, '', '', '']);
  });
  it('un demi-tour à moitié fait n’est pas une erreur', () => {
    const { t } = play(track(S, steps), S, "R U'");
    expect([t.at, undo(t), left(t)]).toEqual([1, '', "U'"]);
  });
  it('une erreur dit comment la défaire, puis on reprend', () => {
    const a = play(track(S, steps), S, 'R U L F F');
    expect([a.t.at, undo(a.t)]).toEqual([1, "F2 L'"]);
    const b = play(a.t, a.state, "F F L' U");
    expect([b.t.at, undo(b.t)]).toEqual([2, '']);
  });
  it('tourner la bonne couche dans le mauvais sens : on dit ce qu’il reste', () => {
    const { t } = play(track(S, ['R', 'U']), S, "R U'");
    expect([t.at, undo(t), left(t)]).toEqual([1, '', 'U2']);
  });
  it('revenir en arrière recule', () => {
    const { t } = play(track(S, steps), S, "R U U U U R'");
    expect([t.at, undo(t)]).toEqual([0, '']);
  });
  it('deux couches opposées dans l’autre ordre arrivent au même point', () => {
    const { t } = play(track(S, ['R', 'L', 'U']), S, 'L R');
    expect([t.at, undo(t)]).toEqual([2, '']);
  });
});

test('mélange recalculé depuis un cube pas résolu', () => {
  const from = applyAlg(S, "R U R' F2 D L' B", 3), to = applyAlg(S, "F' L2 U B' R D2", 3);
  const path = solve3(relabel(from, to));
  expect(equal(applyAlg(from, path, 3), to)).toBe(true);
  expect(isSolved(relabel(to, to), 3)).toBe(true);
}, 30_000);

test('cas par cas : jaune en haut, bleu devant', () => {
  for (const m of ['R', "U'", 'F2', 'D', "L'", 'B']) {
    const cube = applyAlg(applyAlg(S, "R U F' L", 3), m, 3), held = applyAlg(heldState(applyAlg(S, "R U F' L", 3), true), heldMove(m, true), 3);
    expect(equal(heldState(cube, true), held), m).toBe(true);
  }
  expect([heldMove("U'", true), heldMove('F2', true), heldMove('R', true), heldMove('U', false)]).toEqual(["D'", 'B2', 'R', 'U']);
});

test('chaque cas du 3×3 est fini après son algo, pas avant', () => {
  let n = 0;
  for (const set of SETS.filter((s) => s.n === 3)) for (const c of set.cases) for (const a of c.algs) {
    const start = caseState(a.alg, 3), end = normalize(applyAlg(start, a.alg, 3), 3);
    if (caseDone(set.goal, start) || !caseDone(set.goal, end)) throw new Error(`${set.id} ${c.id} ${a.alg}`);
    n++;
  }
  expect(n).toBeGreaterThan(700);
});

test('état envoyé par le cube', () => {
  const text = Array.from(applyAlg(S, "R U F'", 3), (v) => 'URFDLB'[v]).join('');
  expect(equal(readFacelets(text)!, applyAlg(S, "R U F'", 3))).toBe(true);
  for (const bad of ['', text.slice(1), 'U'.repeat(54), text.replace('U', 'X')]) expect(readFacelets(bad)).toBeNull();
});

test('un but de cas ne demande que ce qu’il doit', () => {
  const pll = "R U R' U' R' F R2 U' R' U' R U R' F'";
  expect(caseDone('oll', applyAlg(S, pll, 3))).toBe(true);
  expect(caseDone('f2l', applyAlg(S, "R U R' U R U2 R'", 3))).toBe(true);
  expect(caseDone('ll', applyAlg(S, 'U', 3))).toBe(false); // le dernier tour du haut compte
  expect(caseDone('coll', applyAlg(S, 'U', 3))).toBe(true);
  expect(caseDone('oll', applyAlg(S, `${pll} R`, 3))).toBe(false);
  expect(simplify(`${pll} ${invertAlg(pll)}`)).toBe('');
});
