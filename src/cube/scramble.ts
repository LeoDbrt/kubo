import type { AlgSet, Alg } from '../data/types.ts';
import { setById } from '../data/library.ts';
import { applyAlg, equal, solved } from './cube.ts';
import { caseState, normalize } from './goals.ts';
import { invertAlg, simplify } from './moves.ts';
import { random2, solve2 } from './solve2.ts';
import { randomSolution, solve3x3 } from './solver.ts';

const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const AUF = ['', 'U', 'U2', "U'"];

/** Mouvements au hasard pour les grands cubes, sans répétition sur un même axe. */
export function randomMoves(n: number, length: number): string {
  const axes = [['R', 'L'], ['U', 'D'], ['F', 'B']], half = Math.floor(n / 2);
  const out: string[] = [];
  let axis = -1, used = new Set<string>();
  while (out.length < length) {
    const a = Math.floor(Math.random() * 3), face = pick(axes[a]);
    const depth = 1 + Math.floor(Math.random() * half);
    const base = depth === 1 ? face : `${depth > 2 ? depth : ''}${face}w`;
    if (a !== axis) { axis = a; used = new Set(); }
    // 4×4 : Rw et Lw font la même chose à une rotation près.
    if (used.has(base) || (n % 2 === 0 && depth === half && 'LDB'.includes(face))) continue;
    used.add(base);
    out.push(base + pick(['', "'", '2']));
  }
  return out.join(' ');
}

export async function scrambleCube(n: number): Promise<string> {
  if (n === 2) return random2();
  if (n === 3) return invertAlg(await randomSolution());
  return randomMoves(n, { 4: 40, 5: 60, 6: 80, 7: 100 }[n] ?? 40);
}

/** Ce qui reste après l'algo doit varier, sinon on reconnaît le mélange au lieu du cas. */
function leftover(set: AlgSet): string {
  const from = (id: string) => {
    const alg = pick(pick(setById.get(id)!.cases).algs).alg;
    // Un mouvement large du 3×3 laisse une seule couche : en 4×4, il en prend trois.
    return set.n === 4 ? alg.replace(/([rludfb])w?|([RLUDFB])w/g, (_, a, b) => `3${(a ?? b).toUpperCase()}w`) : alg;
  };
  if (set.n === 2) return set.goal === 'face2' ? `${from('pbl2')} ${pick(AUF)}` : pick(AUF);
  if (set.n !== 3 && set.n !== 4) return '';
  switch (set.goal) {
    case 'oll': return `${pick(AUF)} ${from('pll')} ${pick(AUF)}`;
    case 'vls': return `${from('pll')} ${pick(AUF)}`;
    case 'coll': return `${pick(['', 'M2 U M2 U2 M2 U M2', "R U' R U R U R U' R' U' R2", "R2 U R U R' U' R' U' R' U R'"])} ${pick(AUF)}`;
    case 'f2l': return `${from('oll')} ${pick(AUF)} ${from('pll')} ${pick(AUF)}`;
    default: return pick(AUF);
  }
}

const TURNS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap((a) => ['', 'y', 'y2', "y'"].map((b) => `${a} ${b}`.trim()));
/** Certains algos finissent avec le cube tourné : rotation qui remet le jaune en haut et le bleu devant. */
function straighten(alg: string, n: number): string {
  const end = applyAlg(caseState(alg, n), alg, n), goal = solved(n);
  return TURNS.find((r) => equal(applyAlg(end, r, n), goal)) ?? '';
}

/** Mélange qui mène au cas, à faire cube résolu, jaune en haut et bleu devant. */
export async function scrambleCase(set: AlgSet, alg: Alg): Promise<string> {
  const text = alg.alg;
  const setup = `${invertAlg(leftover(set))} ${invertAlg(straighten(text, set.n))} ${invertAlg(text)}`;
  if (set.n > 3) return simplify(setup);
  const auf = ['ll', 'oll', 'coll', 'face2'].includes(set.goal) ? pick(AUF) : '';
  const state = normalize(applyAlg(solved(set.n), `${setup} ${auf}`, set.n), set.n);
  const solution = set.n === 2 ? solve2(state) : await solve3x3(state);
  return invertAlg(solution ?? '');
}
