import type { GoalId, Slot } from '../cube/goals.ts';

export type Alg = { alg: string; slot?: Slot };
export type Case = { id: string; name: string; group: string; algs: Alg[] };
export type Level = 'Intermédiaire' | 'Avancé' | 'Expert';
export type AlgSet = {
  id: string;
  /** taille du cube */
  n: number;
  name: string;
  short: string;
  level: Level;
  about: string;
  goal: GoalId;
  /** regroupe plusieurs sets dans la liste (ZBLL) */
  family?: string;
  groups: string[];
  cases: Case[];
};
