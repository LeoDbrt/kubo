import { describe, expect, it } from 'vitest';
import { algKey, caseState, heldKey, toFrontRight } from '../src/cube/goals.ts';
import data from '../src/data/algs.json';
import type { AlgSet } from '../src/data/types.ts';

const sets = data as AlgSet[];
/** Nombres donnés par l'utilisateur. */
const EXPECTED: Record<string, number> = {
  oll2: 7, pbl2: 6, cll2: 40, f2l: 41, oll2look: 10, pll2look: 6, oll: 57, pll: 21, coll: 40, wv: 27, sv: 27,
  'zbll-t': 72, 'zbll-u': 72, 'zbll-l': 72, 'zbll-h': 40, 'zbll-pi': 72, 'zbll-s': 72, 'zbll-as': 72,
  oll4: 27, pll4: 22, l2c5: 18, l2e5: 13, par5: 1, ollpar6: 3, pllpar6: 3, par7: 3,
};

describe('bibliothèque', () => {
  it('contient tous les sets avec le bon nombre de cas', () => {
    expect(Object.fromEntries(sets.map((s) => [s.id, s.cases.length]))).toEqual(EXPECTED);
  });
  it.each(sets.map((s) => [s.id, s] as const))('%s : chaque algo résout son cas, sans doublon', (_, s) => {
    const keys = new Set<string>();
    for (const c of s.cases) {
      const key = algKey(s.goal, c.algs[0].alg, s.n, c.algs[0].slot);
      expect(key, c.name).not.toBeNull();
      expect(keys.has(key!), `${c.name} en double`).toBe(false);
      keys.add(key!);
      const held = (a: (typeof c.algs)[0]) => heldKey(s.goal, caseState(toFrontRight(a.alg, a.slot), s.n), s.n);
      for (const a of c.algs) {
        expect(algKey(s.goal, a.alg, s.n, a.slot), `${c.name} : ${a.alg}`).toBe(key);
        expect(held(a), `${c.name} : ${a.alg} tenu autrement`).toBe(held(c.algs[0]));
      }
    }
  });
  it('F2L : les quatre positions existent pour chaque cas', () => {
    for (const c of sets.find((s) => s.id === 'f2l')!.cases)
      expect(new Set(c.algs.map((a) => a.slot)).size, c.name).toBe(4);
  });
});
