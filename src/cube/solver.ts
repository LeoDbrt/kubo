import type { SolverRequest } from './solver.worker.ts';

type Pending = { ok: (alg: string) => void; ko: (e: Error) => void };
let worker: Worker | null = null;
let next = 1;
const pending = new Map<number, Pending>();

function ask(req: { kind: 'solve'; state: number[] } | { kind: 'random' }): Promise<string> {
  if (typeof Worker === 'undefined') {
    // Tests et navigateurs sans worker : calcul direct.
    return import('./solve3.ts').then((m) => m.solve3(req.kind === 'random' ? m.random3() : req.state));
  }
  if (!worker) {
    worker = new Worker(new URL('./solver.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; alg?: string; error?: string }>) => {
      const p = pending.get(e.data.id);
      pending.delete(e.data.id);
      if (e.data.error) p?.ko(new Error(e.data.error));
      else p?.ok(e.data.alg!);
    };
    worker.onerror = () => {
      pending.forEach((p) => p.ko(new Error('Le solveur ne démarre pas')));
      pending.clear();
      worker = null;
    };
  }
  const id = next++;
  return new Promise((ok, ko) => {
    pending.set(id, { ok, ko });
    worker!.postMessage({ id, ...req } as SolverRequest);
  });
}

export const solve3x3 = (state: ArrayLike<number>) => ask({ kind: 'solve', state: Array.from(state) });
/** Solution d'un cube tiré au hasard : son inverse est un mélange. */
export const randomSolution = () => ask({ kind: 'random' });
