import { parseAlg, type Move } from './moves.ts';

/**
 * État d'un cube N×N : une couleur (0-5) par autocollant, faces dans l'ordre U R F D L B,
 * chaque face lue ligne par ligne comme sur un patron (U vue avec F en bas, D avec F en haut).
 */
export type State = Uint8Array;
export const U = 0, R = 1, F = 2, D = 3, L = 4, B = 5;
export const FACE_NAMES = 'URFDLB';

export type V3 = [number, number, number];

/** Position (x,y,z) de chaque autocollant : cubie 0..n-1 sur les axes R, U, F, et sa normale. */
export function stickerPos(i: number, n: number): { p: V3; normal: V3 } {
  const face = Math.floor(i / (n * n)), r = Math.floor((i % (n * n)) / n), c = i % n, m = n - 1;
  switch (face) {
    case U: return { p: [c, m, r], normal: [0, 1, 0] };
    case R: return { p: [m, m - r, m - c], normal: [1, 0, 0] };
    case F: return { p: [c, m - r, m], normal: [0, 0, 1] };
    case D: return { p: [c, 0, m - r], normal: [0, -1, 0] };
    case L: return { p: [0, m - r, c], normal: [-1, 0, 0] };
    default: return { p: [m - c, m - r, 0], normal: [0, 0, -1] };
  }
}

export function stickerIndex(p: V3, normal: V3, n: number): number {
  const m = n - 1, [x, y, z] = p, nn = n * n;
  if (normal[1] === 1) return U * nn + z * n + x;
  if (normal[0] === 1) return R * nn + (m - y) * n + (m - z);
  if (normal[2] === 1) return F * nn + (m - y) * n + x;
  if (normal[1] === -1) return D * nn + (m - z) * n + x;
  if (normal[0] === -1) return L * nn + (m - y) * n + z;
  return B * nn + (m - y) * n + (m - x);
}

/** Quart de tour horaire vu depuis la face positive de l'axe. `m` = 0 pour un vecteur. */
function quarter([x, y, z]: V3, axis: number, m: number): V3 {
  if (axis === 0) return [x, z, m - y];
  if (axis === 1) return [m - z, y, x];
  return [y, m - x, z];
}

const permCache = new Map<string, Uint16Array>();

/** perm[i] = indice d'où vient l'autocollant qui arrive en i. */
export function movePerm(mv: Move, n: number): Uint16Array {
  const key = `${n}:${mv.axis}:${mv.from}:${mv.to}:${mv.turns}`;
  const hit = permCache.get(key);
  if (hit) return hit;
  const perm = new Uint16Array(6 * n * n);
  for (let i = 0; i < perm.length; i++) {
    let { p, normal } = stickerPos(i, n);
    const depth = n - 1 - p[mv.axis];
    if (depth < mv.from || depth > mv.to) { perm[i] = i; continue; }
    for (let t = 0; t < mv.turns; t++) {
      p = quarter(p, mv.axis, n - 1);
      normal = quarter(normal, mv.axis, 0);
    }
    perm[stickerIndex(p, normal, n)] = i;
  }
  permCache.set(key, perm);
  return perm;
}

export function solved(n: number): State {
  const s = new Uint8Array(6 * n * n);
  for (let f = 0; f < 6; f++) s.fill(f, f * n * n, (f + 1) * n * n);
  return s;
}

/** Cube où chaque autocollant porte son propre numéro : sert à suivre les pièces. */
export const identity = (n: number): Uint16Array => Uint16Array.from({ length: 6 * n * n }, (_, i) => i);

export function applyMoves<T extends Uint8Array | Uint16Array>(state: T, moves: Move[], n: number): T {
  let s = state;
  for (const mv of moves) {
    const perm = movePerm(mv, n);
    const next = new (state.constructor as { new (l: number): T })(s.length);
    for (let i = 0; i < perm.length; i++) next[i] = s[perm[i]];
    s = next;
  }
  return s;
}

export const applyAlg = <T extends Uint8Array | Uint16Array>(state: T, alg: string, n: number): T =>
  applyMoves(state, parseAlg(alg, n), n);

export const equal = (a: ArrayLike<number>, b: ArrayLike<number>): boolean => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};

/** Résolu, quelle que soit la façon dont on tient le cube. */
export function isSolved(state: ArrayLike<number>, n: number): boolean {
  for (let f = 0; f < 6; f++)
    for (let i = 1; i < n * n; i++) if (state[f * n * n + i] !== state[f * n * n]) return false;
  return true;
}
