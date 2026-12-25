import { SETS } from '../data/library.ts';
import type { AlgSet, Case } from '../data/types.ts';
import { applyAlg, isSolved, type State } from './cube.ts';
import { algKey, caseKey, inDomain, normalize } from './goals.ts';

export type Match = { set: AlgSet; case: Case; /** rotation à faire pour voir le cas */ rotation: string; state: State };

let index: Map<string, { set: AlgSet; case: Case }> | null = null;
function cases() {
  if (index) return index;
  index = new Map();
  for (const set of SETS)
    for (const c of set.cases) index.set(`${set.n}|${set.goal}|${set.family ?? set.id}|${algKey(set.goal, c.algs[0].alg, set.n, c.algs[0].slot)}`, { set, case: c });
  return index;
}

const TILTS = ['', 'x', "x'", 'x2', 'z', "z'"];
const SPINS = ['', 'y', "y'", 'y2'];

/** Cherche tous les cas connus que montre ce cube, quel que soit le côté pris en main. */
export function recognise(state: State, n: number): Match[] {
  if (isSolved(state, n)) return [];
  const out = new Map<string, Match>();
  const groups = [...new Map(SETS.filter((s) => s.n === n).map((s) => [s.family ?? s.id, s])).entries()];
  for (const tilt of TILTS)
    for (const spin of SPINS) {
      const rotation = `${tilt} ${spin}`.trim();
      const s = normalize(applyAlg(state, rotation, n), n);
      for (const [name, set] of groups) {
        if (!inDomain(set.goal, s, n)) continue;
        const hit = cases().get(`${n}|${set.goal}|${name}|${caseKey(set.goal, s, n)}`);
        if (hit && !out.has(hit.case.id)) out.set(hit.case.id, { ...hit, rotation, state: s });
      }
    }
  return [...out.values()];
}
