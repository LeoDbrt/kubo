import { identity, movePerm, stickerPos } from '../src/cube/cube.ts';
import { edgeSlots, geometry, homeFace } from '../src/cube/goals.ts';
import { invertToken, parseMove } from '../src/cube/moves.ts';

/** Développe R → R, R', R2. */
export const gens = (s: string) => s.split(' ').flatMap((m) => (m.endsWith('2') ? [m] : [m, m + "'", m + '2']));

/** Deux mouvements qui se suivent sur les mêmes couches, ou parallèles dans le mauvais ordre, sont inutiles. */
function redundant(a: string, b: string, n: number) {
  const x = parseMove(a, n), y = parseMove(b, n);
  if (x.axis !== y.axis) return false;
  return (x.from === y.from && x.to === y.to) || a > b;
}

/**
 * Recherche bidirectionnelle. `key` doit donner la même valeur à tous les états « terminés ».
 * L'arbre inverse (depuis l'état résolu) est partagé entre les cibles.
 */
export class Searcher<T extends Uint8Array | Uint16Array> {
  private back = new Map<string, string>();
  private n: number;
  private moves: string[];
  private key: (s: T) => string;
  constructor(n: number, moves: string[], goal: T[], key: (s: T) => string, depth: number, limit = 600_000) {
    this.n = n; this.moves = moves; this.key = key;
    let layer: [T, string[]][] = goal.map((g) => [g, []]);
    for (const [g] of layer) this.back.set(key(g), '');
    for (let d = 0; d < depth && this.back.size < limit; d++) {
      const next: typeof layer = [];
      for (const [s, path] of layer)
        for (const m of moves) {
          if (path.length && redundant(path.at(-1)!, m, n)) continue;
          const t = this.apply(s, m);
          const k = key(t);
          if (this.back.has(k)) continue;
          const p = [...path, m];
          this.back.set(k, p.slice().reverse().map(invertToken).join(' '));
          next.push([t, p]);
        }
      layer = next;
    }
  }
  apply(s: T, m: string): T {
    const perm = movePerm(parseMove(m, this.n), this.n);
    const o = s.slice() as T;
    for (let i = 0; i < perm.length; i++) o[i] = s[perm[i]];
    return o;
  }
  /** Solutions les plus courtes (jusqu'à `want`) avec au plus `depth` mouvements côté cible. */
  solve(target: T, depth: number, want = 1, extra = 0): string[] {
    const found = new Map<string, number>();
    let best = Infinity;
    const seen = new Set<string>([this.key(target)]);
    let layer: [T, string[]][] = [[target, []]];
    const test = (s: T, path: string[]) => {
      const tail = this.back.get(this.key(s));
      if (tail === undefined) return;
      const alg = [...path, ...tail.split(' ').filter(Boolean)];
      best = Math.min(best, alg.length);
      found.set(alg.join(' '), alg.length);
    };
    test(target, []);
    for (let d = 0; d < depth; d++) {
      if (found.size >= want && d > extra) break;
      const next: typeof layer = [];
      for (const [s, path] of layer)
        for (const m of this.moves) {
          if (path.length && redundant(path.at(-1)!, m, this.n)) continue;
          const t = this.apply(s, m), k = this.key(t);
          if (seen.has(k)) continue;
          seen.add(k);
          const p = [...path, m];
          test(t, p);
          next.push([t, p]);
        }
      layer = next;
    }
    return [...found].sort((a, b) => a[1] - b[1]).slice(0, want).map(([a]) => a);
  }
}

/** Centres d'un grand cube, par couleur. */
export function centerKey(n: number) {
  const idx = geometry(n).kind.flatMap((k, i) => (k === 'center' ? [i] : []));
  return (s: ArrayLike<number>) => String.fromCharCode(...idx.map((i) => 97 + homeFace(s[i], n)));
}

/**
 * Clé « réduction » : centres résolus et, pour chaque morceau d'arête, l'endroit où se trouve le milieu assorti.
 * Tourner les faces extérieures d'un cube réduit ne la change pas.
 */
export function pairingKey(n: number) {
  const centers = centerKey(n), slots = edgeSlots(n);
  const mid = (n - 1) / 2;
  const isMid = (i: number) => stickerPos(i, n).p.filter((v) => v === mid).length === 1;
  const mids = slots.map((s) => s.find(([a]) => isMid(a))!);
  const wings = slots.flatMap((s) => s.filter(([a]) => !isMid(a)));
  const code = (a: number, b: number) => homeFace(a, n) * 6 + homeFace(b, n);
  return (s: ArrayLike<number>) => {
    const at = new Uint8Array(36);
    mids.forEach(([a, b], k) => { at[code(s[a], s[b])] = 2 * k + 1; at[code(s[b], s[a])] = 2 * k + 2; });
    return centers(s) + String.fromCharCode(...wings.map(([a, b]) => 48 + at[code(s[a], s[b])]));
  };
}

export { identity };
