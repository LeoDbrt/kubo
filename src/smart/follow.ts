import { applyAlg, equal, FACE_NAMES, isSolved, solved, type State } from '../cube/cube.ts';
import { caseKey, geometry, homeFace, inDomain, normalize, type GoalId } from '../cube/goals.ts';
import { invertAlg, simplify } from '../cube/moves.ts';

/**
 * Le cube connecté parle toujours dans son repère : blanc en haut, vert devant, même si on le tourne dans ses mains.
 * Les cas se travaillent jaune en haut, bleu devant : le même cube, vu après un x2.
 */
const FLIP: Record<string, string> = { U: 'D', D: 'U', F: 'B', B: 'F' };
export const heldMove = (move: string, cases: boolean): string => (cases ? (FLIP[move[0]] ?? move[0]) + move.slice(1) : move);
export const heldState = (state: State, cases: boolean): State => (cases ? normalize(applyAlg(state, 'x2', 3), 3) : state);

/** Renomme les autocollants de `from` pour que `to` devienne le cube résolu : résoudre le résultat mène de l'un à l'autre. */
export function relabel(from: State, to: State): State {
  const { piece } = geometry(3);
  const name = (s: State, i: number) => `${s[i]}:${piece[i].map((j) => s[j]).sort().join('')}`;
  const home = new Map(Array.from(to, (_, i) => [name(to, i), homeFace(i, 3)]));
  return from.map((_, i) => home.get(name(from, i))!);
}

/** Un mélange en cours : où on en est, et ce qu'il faut défaire. */
export type Track = {
  steps: string[];
  /** l'état attendu avant chaque étape, puis l'état final */
  states: State[];
  /** étapes faites */
  at: number;
  /** ce qui est déjà tourné sur la couche de l'étape en cours */
  half: string;
  /** mouvements de trop depuis le dernier point juste */
  wrong: string;
};

export function track(from: State, steps: string[]): Track {
  const states = [from];
  for (const m of steps) states.push(applyAlg(states.at(-1)!, m, 3));
  return { steps, states, at: 0, half: '', wrong: '' };
}

/** `now` : l'état du cube après `move`. On compare des états, pas des lettres : U U vaut U2, L R vaut R L. */
export function follow(t: Track, move: string, now: State): Track {
  const order = t.states.map((_, k) => k).sort((a, b) => Math.abs(a - t.at) - Math.abs(b - t.at));
  const at = order.find((k) => equal(t.states[k], now));
  if (at !== undefined) return { ...t, at, half: '', wrong: '' };
  const face = t.steps[t.at]?.[0];
  if (face) for (const turn of [face, `${face}'`, `${face}2`]) if (equal(applyAlg(t.states[t.at], turn, 3), now)) return { ...t, half: turn, wrong: '' };
  return { ...t, wrong: simplify(`${t.wrong} ${move}`) };
}

/** Les mouvements qui ramènent au dernier point juste. */
export const undo = (t: Track): string => invertAlg(t.wrong);
/** Ce qu'il reste à tourner pour finir l'étape en cours. */
export const left = (t: Track): string => (t.at < t.steps.length ? simplify(`${invertAlg(t.half)} ${t.steps[t.at]}`) : '');

const done = new Map<GoalId, string>();
/** Le but d'un set de cas est-il atteint ? Le dernier tour du haut ne compte que pour finir le cube. */
export function caseDone(goal: GoalId, state: State): boolean {
  if (goal === 'll') return isSolved(state, 3);
  if (goal === 'vls') goal = 'oll'; // paire rangée et haut orienté : le même résultat
  if (!done.has(goal)) done.set(goal, caseKey(goal, solved(3), 3));
  return inDomain(goal, state, 3) && caseKey(goal, state, 3) === done.get(goal);
}

/** Lit l'état envoyé par le cube (54 lettres, faces U R F D L B). Null si ce n'est pas un 3×3 entier. */
export function readFacelets(text: string): State | null {
  if (text.length !== 54) return null;
  const s = Uint8Array.from(text, (c) => FACE_NAMES.indexOf(c));
  return s.every((v, i) => v < 6 && (i % 9 !== 4 || v === Math.floor(i / 9))) && [0, 1, 2, 3, 4, 5].every((f) => s.filter((v) => v === f).length === 9) ? s : null;
}
