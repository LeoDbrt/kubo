import { movePerm, solved, type State } from './cube.ts';
import { geometry, homeFace, normalize } from './goals.ts';
import { invertAlg, parseMove } from './moves.ts';

/** Solveur 2×2 : le coin arrière-bas-gauche reste fixe, on tourne R, U, F. */
const MOVES = ['R', 'R2', "R'", 'U', 'U2', "U'", 'F', 'F2', "F'"];
type Tables = {
  corners: number[][];
  permIndex: Map<string, number>; permMove: Uint16Array[]; permDist: Uint8Array;
  oriIndex: Map<string, number>; oriMove: Uint16Array[]; oriDist: Uint8Array;
};
let tables: Tables | null = null;

const turn = (s: State, m: string): State => {
  const p = movePerm(parseMove(m, 2), 2);
  return s.map((_, i) => s[p[i]]);
};

/** Pièce présente et torsion, pour chaque position de coin. */
function read(state: State, corners: number[][]): { perm: string; ori: string } | null {
  let perm = '', ori = '';
  for (const c of corners) {
    const colors = c.map((i) => state[i]);
    const twist = colors.findIndex((v) => v === 0 || v === 3);
    const id = corners.findIndex((d) => colors.every((v) => d.some((i) => homeFace(i, 2) === v)));
    if (twist < 0 || id < 0) return null;
    perm += id;
    ori += twist;
  }
  return { perm, ori };
}

function build(): Tables {
  const { piece } = geometry(2);
  const corners: number[][] = [];
  piece.forEach((c, i) => {
    if (c[0] !== i && !(c.includes(i) && homeFace(i, 2) === 3 && !c.some((j) => homeFace(j, 2) === 0))) return;
    if (homeFace(i, 2) % 3) return;
    // Sens horaire à partir de l'autocollant U ou D.
    const ring = homeFace(i, 2) === 0 ? [2, 4, 5, 1] : [2, 1, 5, 4];
    const [a, b] = c.filter((j) => j !== i);
    const next = ring[(ring.indexOf(homeFace(a, 2)) + 1) % 4] === homeFace(b, 2);
    corners.push(next ? [i, a, b] : [i, b, a]);
  });
  const explore = (pick: 'perm' | 'ori') => {
    const index = new Map<string, number>(), move = MOVES.map(() => new Uint16Array(5040)), dist = new Uint8Array(5040);
    let layer = [solved(2)];
    index.set(read(layer[0], corners)![pick], 0);
    for (let d = 1; layer.length; d++) {
      const next: State[] = [];
      for (const s of layer) {
        const from = index.get(read(s, corners)![pick])!;
        MOVES.forEach((m, k) => {
          const t = turn(s, m), key = read(t, corners)![pick];
          if (!index.has(key)) { index.set(key, index.size); dist[index.size - 1] = d; next.push(t); }
          move[k][from] = index.get(key)!;
        });
      }
      layer = next;
    }
    return { index, move, dist };
  };
  const p = explore('perm'), o = explore('ori');
  return { corners, permIndex: p.index, permMove: p.move, permDist: p.dist, oriIndex: o.index, oriMove: o.move, oriDist: o.dist };
}

/** Solution la plus courte, ou null si le cube est impossible. */
export function solve2(raw: State): string | null {
  const t = (tables ??= build());
  const r = read(normalize(raw, 2), t.corners);
  const p0 = r && t.permIndex.get(r.perm), o0 = r && t.oriIndex.get(r.ori);
  if (p0 == null || o0 == null) return null;
  const path: number[] = [];
  const search = (p: number, o: number, left: number, last: number): boolean => {
    if (!left) return p === 0 && o === 0;
    if (Math.max(t.permDist[p], t.oriDist[o]) > left) return false;
    for (let m = 0; m < 9; m++) {
      if (Math.floor(m / 3) === last) continue;
      path.push(m);
      if (search(t.permMove[m][p], t.oriMove[m][o], left - 1, Math.floor(m / 3))) return true;
      path.pop();
    }
    return false;
  };
  for (let d = 0; d <= 11; d++) if (search(p0, o0, d, -1)) return path.map((m) => MOVES[m]).join(' ');
  return null;
}

export function random2(rand = Math.random): string {
  const t = (tables ??= build());
  for (;;) {
    let p = 0, o = 0;
    for (let i = 0; i < 60; i++) {
      const m = Math.floor(rand() * 9);
      p = t.permMove[m][p]; o = t.oriMove[m][o];
    }
    const perm = [...t.permIndex.keys()][p], ori = [...t.oriIndex.keys()][o];
    const s = solved(2);
    t.corners.forEach((c, k) => {
      const from = t.corners[Number(perm[k])], twist = Number(ori[k]);
      c.forEach((i, j) => (s[i] = homeFace(from[(j - twist + 3) % 3], 2)));
    });
    const sol = solve2(s);
    if (sol && sol.split(' ').length >= 4) return invertAlg(sol);
  }
}
