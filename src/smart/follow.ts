import { applyAlg, equal, FACE_NAMES, isSolved, solved, type State } from '../cube/cube.ts';
import { caseKey, geometry, homeFace, inDomain, normalize, type GoalId } from '../cube/goals.ts';
import { invertAlg, simplify } from '../cube/moves.ts';

/**
 * Le cube connecté parle toujours dans son repère : blanc en haut, vert devant, même si on le tourne dans ses mains.
 * Une tenue est la rotation qui mène de là à la façon dont on le tient. Les cas se travaillent jaune en haut, bleu devant : x2.
 */
export const HOLDS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap((a) => ['', 'y', 'y2', "y'"].map((b) => `${a} ${b}`.trim()));
/** Les couleurs de centre vues en U R F D L B dans chaque tenue. */
const centres = new Map(HOLDS.map((hold) => [hold, [4, 13, 22, 31, 40, 49].map((i) => applyAlg(solved(3), hold, 3)[i])]));
export const heldMove = (move: string, hold: string): string => FACE_NAMES[centres.get(hold)!.indexOf(FACE_NAMES.indexOf(move[0]))] + move.slice(1);
export const heldState = (state: State, hold: string): State => (hold ? normalize(applyAlg(state, hold, 3), 3) : state);
const COLOURS = ['blanc', 'rouge', 'vert', 'jaune', 'orange', 'bleu'];
export const holdText = (hold: string): string => { const c = centres.get(hold)!; return `${COLOURS[c[0]]} en haut, ${COLOURS[c[2]]} devant`; };
/** Le mouvement que l'on a voulu faire : juste s'il l'est pour les couleurs du cube ou pour la façon dont il est tenu. */
export const asMeant = (want: string | undefined, move: string, hold: string | null): string => (hold === null || move === want ? move : heldMove(move, hold));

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

/** Le même mélange, si le cube était tenu autrement depuis le début. Null si sa position ne colle pas. */
export function regrip(start: State, steps: string[], state: State, hold: string): Track | null {
  const t = track(heldState(start, hold), steps), now = heldState(state, hold);
  for (let at = steps.length; at >= 0; at--) {
    if (equal(t.states[at], now)) return { ...t, at };
    const face = steps[at]?.[0];
    if (face) for (const half of [face, `${face}'`, `${face}2`]) if (equal(applyAlg(t.states[at], half, 3), now)) return { ...t, at, half };
  }
  return null;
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
