import { random3, solve3, warmUp } from './solve3.ts';

export type SolverRequest = { id: number; kind: 'solve'; state: number[] } | { id: number; kind: 'random' };

self.onmessage = (e: MessageEvent<SolverRequest>) => {
  const { id } = e.data;
  try {
    const state = e.data.kind === 'random' ? random3() : e.data.state;
    self.postMessage({ id, alg: solve3(state) });
  } catch (err) {
    self.postMessage({ id, error: String(err) });
  }
};
warmUp();
