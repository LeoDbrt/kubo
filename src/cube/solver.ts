import type { SolverRequest } from './solver.worker.ts';
// Intégré à l'app : chargé à part, ce fichier échouait parfois au démarrage.
import SolverWorker from './solver.worker.ts?worker&inline';

type Request = { kind: 'solve'; state: number[] } | { kind: 'random' };
type Pending = { ok: (alg: string) => void; ko: (e: Error) => void };
let worker: Worker | null = null;
let next = 1;
const pending = new Map<number, Pending>();

/** Démarre le solveur à l'avance : sa préparation prend quelques secondes. */
export function prepareSolver() {
  if (typeof Worker !== 'undefined') start();
}

function start(): Worker {
  if (worker) return worker;
  const w = worker = new SolverWorker();
  w.onmessage = (e: MessageEvent<{ id: number; alg?: string; error?: string }>) => {
    const p = pending.get(e.data.id);
    pending.delete(e.data.id);
    if (e.data.error) p?.ko(new Error(e.data.error));
    else p?.ok(e.data.alg!);
  };
  w.onerror = () => {
    w.terminate();
    worker = null;
    const lost = [...pending.values()];
    pending.clear();
    lost.forEach((p) => p.ko(new StartError('Le solveur ne démarre pas')));
  };
  return w;
}
class StartError extends Error {}

/** Un démarrage raté (téléphone occupé, réseau) mérite un second essai. */
const ask = (req: Request) => once(req).catch((e) => { if (e instanceof StartError) return once(req); throw e; });

function once(req: Request): Promise<string> {
  if (typeof Worker === 'undefined') {
    // Tests et navigateurs sans worker : calcul direct.
    return import('./solve3.ts').then((m) => m.solve3(req.kind === 'random' ? m.random3() : req.state));
  }
  const id = next++;
  return new Promise((ok, ko) => {
    pending.set(id, { ok, ko });
    start().postMessage({ id, ...req } as SolverRequest);
  });
}

export const solve3x3 = (state: ArrayLike<number>) => ask({ kind: 'solve', state: Array.from(state) });
/** Solution d'un cube tiré au hasard : son inverse est un mélange. */
export const randomSolution = () => ask({ kind: 'random' });
