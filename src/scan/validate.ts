import type { State } from '../cube/cube.ts';
import { geometry, homeFace, normalize } from '../cube/goals.ts';
import { solve2 } from '../cube/solve2.ts';

export type Validation = { ok: boolean; reason?: string; /** faces remises dans le bon sens */ fixed?: State };

const COLOR = ['blanc', 'rouge', 'vert', 'jaune', 'orange', 'bleu'];
const parity = (p: number[]) => {
  let odd = 0;
  for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) if (p[i] > p[j]) odd ^= 1;
  return odd;
};

function clockwise(c: number[], n: number): number[] {
  const u = c.find((i) => homeFace(i, n) % 3 === 0)!;
  const ring = homeFace(u, n) === 0 ? [2, 4, 5, 1] : [2, 1, 5, 4];
  const [a, b] = c.filter((i) => i !== u);
  return ring[(ring.indexOf(homeFace(a, n)) + 1) % 4] === homeFace(b, n) ? [u, a, b] : [u, b, a];
}

/** Pourquoi ce cube est impossible, ou null s'il peut exister. */
function problem(s: State, n: number): string | null {
  const count = new Array(6).fill(0);
  s.forEach((v) => count[v]++);
  const bad = count.findIndex((c) => c !== n * n);
  if (bad >= 0) return `Il y a ${count[bad]} autocollants ${COLOR[bad]}${COLOR[bad] === 'orange' ? '' : 's'} au lieu de ${n * n}.`;
  const { piece, kind } = geometry(n);
  const corners = piece.filter((c, i) => c.length === 3 && c[0] === i).map((c) => clockwise(c, n));
  const homes = corners.map((c) => c.map((i) => homeFace(i, n)));
  const perm: number[] = [];
  let twist = 0;
  for (const c of corners) {
    const v = c.map((i) => s[i]);
    const id = homes.findIndex((h) => [0, 1, 2].some((k) => h.every((x, j) => x === v[(j + k) % 3])));
    if (id < 0 || perm.includes(id)) return 'Un coin a des couleurs impossibles.';
    twist += v.findIndex((x) => x % 3 === 0);
    perm.push(id);
  }
  if (n === 2) return solve2(s) === null ? 'Un coin est tourné sur lui-même.' : null;
  if (n > 3) return null; // Grands cubes : centres et arêtes interchangeables, rien de plus à vérifier simplement.
  if (twist % 3) return 'Un coin est tourné sur lui-même.';
  const edges = piece.filter((c, i) => c.length === 2 && c[0] === i && kind[i] === 'edge');
  const eperm: number[] = [];
  let flip = 0;
  for (const e of edges) {
    const v = e.map((i) => s[i]);
    const same = edges.findIndex((h) => homeFace(h[0], n) === v[0] && homeFace(h[1], n) === v[1]);
    const turned = edges.findIndex((h) => homeFace(h[0], n) === v[1] && homeFace(h[1], n) === v[0]);
    const id = same >= 0 ? same : turned;
    if (id < 0 || eperm.includes(id)) return 'Une arête a des couleurs impossibles.';
    if (same < 0) flip ^= 1;
    eperm.push(id);
  }
  if (flip) return 'Une arête est retournée.';
  if (parity(perm) !== parity(eperm)) return 'Deux pièces sont échangées.';
  return null;
}

const rotateFace = (s: State, f: number, times: number, n: number): State => {
  let out = s;
  for (let t = 0; t < times; t++) {
    const next = out.slice(), o = f * n * n;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) next[o + c * n + (n - 1 - r)] = out[o + r * n + c];
    out = next;
  }
  return out;
};

/** Vérifie un cube scanné. S'il est impossible, essaie de retourner les faces mal présentées. */
export function validate(raw: State, n: number): Validation {
  const s = n === 2 ? tryNormalize(raw) : raw;
  const reason = problem(s, n);
  if (!reason) return { ok: true };
  if (n > 3 || reason.startsWith('Il y a')) return { ok: false, reason };
  // D'abord une seule face tournée, puis deux.
  const turns = [0, 1, 2, 3, 4, 5].flatMap((f) => [1, 2, 3].map((t) => [f, t] as const));
  for (const combos of [turns.map((a) => [a]), turns.flatMap((a) => turns.filter((b) => b[0] > a[0]).map((b) => [a, b]))]) {
    const found = new Map<string, State>();
    for (const combo of combos) {
      let t = raw;
      for (const [f, k] of combo) t = rotateFace(t, f, k, n);
      if (!problem(n === 2 ? tryNormalize(t) : t, n)) found.set(t.join(''), t);
    }
    if (found.size === 1) return { ok: false, reason: 'Une face a été scannée de travers.', fixed: [...found.values()][0] };
    if (found.size > 1) break;
  }
  return { ok: false, reason };
}

/** Un 2×2 n'a pas de centre : on accepte qu'il soit tenu n'importe comment. */
function tryNormalize(s: State): State {
  const t = normalize(s, 2);
  const count = new Array(6).fill(0);
  t.forEach((v) => count[v]++);
  return count.every((c) => c === 4) ? t : s;
}
