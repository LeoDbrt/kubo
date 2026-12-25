import { applyAlg, B, D, F, L, movePerm, R, solved, stickerPos, U, type State } from './cube.ts';
import { invertAlg, parseMove } from './moves.ts';

/**
 * Ce qu'un set d'algorithmes résout :
 * - oll    : oriente la couche du haut (F2L intact)
 * - ll     : résout toute la couche du haut
 * - coll   : résout les coins du haut (arêtes déjà orientées)
 * - f2l    : range une paire avant-droite
 * - vls    : range la paire avant-droite ET oriente le haut (Winter / Summer Variation)
 * - face2  : 2×2, oriente le haut sans se soucier des côtés
 * - pbl    : 2×2, permute les deux couches
 * - l2c    : deux derniers centres (U et F)
 * - l2e    : deux dernières arêtes, apparie les pièces en UF et UB
 */
export type GoalId = 'oll' | 'll' | 'coll' | 'f2l' | 'vls' | 'face2' | 'pbl' | 'l2c' | 'l2e';
export type Slot = 'FR' | 'FL' | 'BR' | 'BL';
/** Rotation qui amène la position avant-droite vers la position voulue. */
export const SLOT_ROTATION: Record<Slot, string> = { FR: '', FL: 'y', BL: 'y2', BR: "y'" };

type Geo = {
  /** indices des autocollants de la même pièce */
  piece: number[][];
  kind: ('corner' | 'edge' | 'center')[];
  top: boolean[];
};
const geoCache = new Map<number, Geo>();

export function geometry(n: number): Geo {
  const hit = geoCache.get(n);
  if (hit) return hit;
  const byCubie = new Map<string, number[]>();
  const pos = Array.from({ length: 6 * n * n }, (_, i) => stickerPos(i, n).p);
  pos.forEach((p, i) => byCubie.set(p.join(), [...(byCubie.get(p.join()) ?? []), i]));
  const piece = pos.map((p) => byCubie.get(p.join())!);
  const geo: Geo = {
    piece,
    kind: piece.map((s) => (s.length === 3 ? 'corner' : s.length === 2 ? 'edge' : 'center')),
    top: pos.map((p) => p[1] === n - 1),
  };
  geoCache.set(n, geo);
  return geo;
}

const OPPOSITE = [D, L, B, U, R, F];
export const homeFace = (i: number, n: number) => Math.floor(i / (n * n));

/** Renomme les couleurs pour que le cube soit « tenu à l'endroit », quel que soit le côté pris en main. */
export function normalize(state: State, n: number): State {
  const map = new Uint8Array(6);
  if (n === 2) {
    // Pas de centre : le coin DBL sert de référence.
    for (const i of geometry(2).piece[D * 4 + 2]) {
      map[state[i]] = homeFace(i, 2);
      map[OPPOSITE[state[i]]] = OPPOSITE[homeFace(i, 2)];
    }
  } else {
    const c = Math.floor(n / 2) * n + Math.floor(n / 2);
    for (let f = 0; f < 6; f++) map[state[f * n * n + c]] = f;
  }
  return state.map((v) => map[v]);
}

/** L'état du cube juste avant d'exécuter `alg`. */
export const caseState = (alg: string, n: number): State => normalize(applyAlg(solved(n), invertAlg(alg), n), n);

const colorsOf = (state: State, i: number, n: number) => geometry(n).piece[i].map((j) => state[j]);

/** Les pièces hors de portée du set sont-elles à leur place ? */
export function inDomain(goal: GoalId | 'eo', state: State, n: number): boolean {
  const { piece, kind, top } = geometry(n);
  const home = (i: number) => state[i] === homeFace(i, n);
  const inSlot = (i: number) => {
    const faces = piece[i].map((j) => homeFace(j, n));
    return faces.length >= 2 && faces.includes(F) && faces.includes(R) && !faces.includes(U);
  };
  const every = (test: (i: number) => boolean) => state.every((_, i) => test(i));
  const edgesUp = () => every((i) => !(top[i] && kind[i] === 'edge' && homeFace(i, n) === U) || state[i] === U);

  switch (goal) {
    case 'oll':
    case 'll': return every((i) => (top[i] && kind[i] !== 'center') || home(i));
    case 'eo':
    case 'coll': return every((i) => (top[i] && kind[i] !== 'center') || home(i)) && edgesUp();
    case 'f2l': return every((i) => (top[i] && kind[i] !== 'center') || inSlot(i) || home(i));
    case 'vls': {
      if (!every((i) => (top[i] && kind[i] !== 'center') || inSlot(i) || home(i))) return false;
      // Une insertion simple doit laisser les arêtes du haut déjà orientées.
      return ["R U' R'", "R U R'"].some((insert) =>
        ['', 'U', 'U2', "U'"].some((auf) => inDomain('eo', applyAlg(state, `${auf} ${insert}`, n), n)));
    }
    case 'face2': return every((i) => homeFace(i, n) !== D || state[i] === D);
    case 'pbl': return every((i) => homeFace(i, n) % 3 !== 0 || home(i));
    case 'l2c': return every((i) => kind[i] !== 'center' || [U, F].includes(homeFace(i, n)) || home(i));
    case 'l2e': {
      if (!every((i) => kind[i] !== 'center' || home(i))) return false;
      return edgeSlots(n).every((slot, k) => k < 2 || isPaired(state, slot));
    }
  }
}

/** Les 12 arêtes : UF et UB d'abord, puis les autres. Chaque entrée liste des paires [autocollant 1, autocollant 2]. */
const edgeCache = new Map<number, [number, number][][]>();
export function edgeSlots(n: number): [number, number][][] {
  const hit = edgeCache.get(n);
  if (hit) return hit;
  const { piece, kind } = geometry(n);
  const slots = new Map<string, [number, number][]>();
  kind.forEach((k, i) => {
    if (k !== 'edge' || piece[i][0] !== i) return;
    const [a, b] = piece[i];
    const key = `${homeFace(a, n)}${homeFace(b, n)}`;
    slots.set(key, [...(slots.get(key) ?? []), [a, b]]);
  });
  const first = [`${U}${F}`, `${U}${B}`];
  const out = [...first, ...[...slots.keys()].filter((k) => !first.includes(k))].map((k) => slots.get(k)!);
  edgeCache.set(n, out);
  return out;
}

export const isPaired = (state: State, slot: [number, number][]) =>
  slot.every(([a, b]) => state[a] === state[slot[0][0]] && state[b] === state[slot[0][1]]);

const turn = (state: State, move: string, n: number): State => {
  const perm = movePerm(parseMove(move, n), n);
  return state.map((_, i) => state[perm[i]]);
};

/** Tourne la couche du haut « après » l'algo : décale les couleurs latérales des pièces jaunes. */
function shiftTopColors(state: State, n: number): State {
  const next = [U, F, L, D, B, R]; // R→F→L→B→R
  return state.map((v, i) => (colorsOf(state, i, n).includes(U) ? next[v] : v));
}

function mask(goal: GoalId, state: State, n: number): string {
  const { kind, top } = geometry(n);
  const char = (v: number) => String.fromCharCode(97 + v);
  let out = '';
  for (let i = 0; i < state.length; i++) {
    const v = state[i];
    let c = '.';
    switch (goal) {
      case 'll':
      case 'pbl': c = char(v); break;
      case 'oll': if (top[i]) c = v === U ? 'u' : '-'; break;
      case 'face2': if (v === U) c = 'u'; break;
      case 'coll': if (kind[i] === 'corner') c = char(v); break;
      case 'f2l':
      case 'vls': {
        const colors = colorsOf(state, i, n);
        if (colors.length > 1 && !colors.includes(U) && !colors.includes(L) && !colors.includes(B)
          && colors.includes(F) && colors.includes(R)) c = char(v);
        else if (goal === 'vls' && v === U) c = 'u';
        break;
      }
      case 'l2c': if (kind[i] === 'center') c = char(v); break;
      case 'l2e': break;
    }
    out += c;
  }
  return out;
}

/** Signature d'un cas. Deux positions qui se résolvent avec le même algo (à un tour du haut près) ont la même. */
export function caseKey(goal: GoalId, state: State, n: number): string {
  if (goal === 'l2e') return l2eKey(state, n);
  const post = goal === 'll' || goal === 'coll' || goal === 'pbl' ? 4 : 1;
  const pre = goal === 'l2c' ? ['U', 'F'] : goal === 'pbl' ? ['U', 'D'] : ['U'];
  let best = '';
  let shifted = state;
  for (let j = 0; j < post; j++) {
    let s = shifted;
    for (let a = 0; a < 4; a++) {
      for (let b = 0; b < (pre.length > 1 ? 4 : 1); b++) {
        const k = mask(goal, goal === 'pbl' ? normalize(s, n) : s, n);
        if (!best || k < best) best = k;
        if (pre.length > 1) s = turn(s, pre[1], n);
      }
      s = turn(s, pre[0], n);
    }
    shifted = shiftTopColors(shifted, n);
  }
  return best;
}

/** Comme caseKey, mais sans autoriser de tour préalable : même cas ET même façon de tenir le cube. */
export function heldKey(goal: GoalId, state: State, n: number): string {
  if (goal === 'l2e') return l2eKey(state, n, false);
  let best = '', s = state;
  for (let j = 0; j < (goal === 'll' || goal === 'coll' || goal === 'pbl' ? 4 : 1); j++) {
    const k = mask(goal, s, n);
    if (!best || k < best) best = k;
    s = shiftTopColors(s, n);
  }
  return best;
}

/** L2E : seule compte la façon dont les morceaux des deux arêtes sont mélangés, pas la position des arêtes. */
function l2eKey(state: State, n: number, halfTurn = true): string {
  const [a, b] = edgeSlots(n);
  // Lit chaque arête de gauche à droite, face U en premier.
  const side = (slot: [number, number][]) =>
    slot
      .map((p) => (homeFace(p[0], n) === U ? p : ([p[1], p[0]] as [number, number])))
      .sort((p, q) => p[0] - q[0])
      .map((p) => [state[p[0]], state[p[1]]]);
  const [ea, eb] = [side(a), side(b)];
  let best = '';
  // Le cube peut être retourné d'un demi-tour (y2) : UF et UB s'échangent.
  for (const e of halfTurn ? [[ea, eb], [[...eb].reverse(), [...ea].reverse()]] : [[ea, eb]]) {
    // Renomme les couleurs par ordre d'apparition : le cas ne dépend pas des couleurs réelles.
    const names = new Map<string, [number, number]>();
    const k = e.flat().map(([p, q]) => {
      const id = p < q ? `${p}${q}` : `${q}${p}`;
      if (!names.has(id)) names.set(id, [names.size, p]);
      const [idx, first] = names.get(id)!;
      return idx + (first === p ? '+' : '-');
    }).join('');
    if (!best || k < best) best = k;
  }
  return best;
}

/** Ramène un algo F2L écrit pour une autre position à la position avant-droite. */
export const toFrontRight = (alg: string, slot: Slot = 'FR') =>
  slot === 'FR' ? alg : `${SLOT_ROTATION[slot]} ${alg} ${invertAlg(SLOT_ROTATION[slot])}`;

/** Clé du cas résolu par un algo, ou null s'il casse le reste du cube. */
export function algKey(goal: GoalId, alg: string, n: number, slot: Slot = 'FR'): string | null {
  const state = caseState(toFrontRight(alg, slot), n);
  return inDomain(goal, state, n) ? caseKey(goal, state, n) : null;
}
