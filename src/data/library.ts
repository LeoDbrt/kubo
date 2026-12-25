import raw from './algs.json' with { type: 'json' };
import type { AlgSet, Case } from './types.ts';

export const SETS = raw as AlgSet[];
export const setById = new Map(SETS.map((s) => [s.id, s]));
export const caseById = new Map<string, { set: AlgSet; case: Case }>(
  SETS.flatMap((set) => set.cases.map((c) => [c.id, { set, case: c }] as const)),
);
