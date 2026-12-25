import { useEffect, useState } from 'preact/hooks';
import type { Slot } from '../cube/goals.ts';
import type { Solve } from './stats.ts';

export type Status = 'learning' | 'learned';
export type Palette = { white: string; yellow: string; red: string; orange: string; green: string; blue: string };
export type Video = { id: string; title: string; set: string; at: number; length: number };
export type SavedCube = { id: string; name: string; n: number; state: string; d: number };
export type CustomAlg = { alg: string; slot?: Slot };

export type Data = {
  settings: {
    theme: 'auto' | 'light' | 'dark'; palette: Palette; speed: number; inspection: boolean; hideTime: boolean; timerCube: number;
    practice: { groups: string[]; filter: 'all' | 'learning' | 'known'; slots: Slot[]; hint: boolean };
  };
  /** absent = non appris */
  progress: Record<string, Status>;
  /** algo choisi, par cas (et par position pour F2L) */
  preferred: Record<string, string>;
  custom: Record<string, CustomAlg[]>;
  solves: Solve[];
  videos: Video[];
  cubes: SavedCube[];
  /** leçons sur les mouvements : meilleures étoiles, et réponses justes / fausses par mouvement */
  learn: { stars: Record<string, 1 | 2 | 3>; moves: Record<string, [good: number, bad: number]> };
};

export const DEFAULT_PALETTE: Palette = {
  white: '#f4f5f7', yellow: '#ffd500', red: '#d3182d', orange: '#ff7a1a', green: '#0a9d50', blue: '#1463d8',
};

export const defaults = (): Data => ({
  settings: {
    theme: 'auto', palette: { ...DEFAULT_PALETTE }, speed: 1, inspection: false, hideTime: false, timerCube: 3,
    practice: { groups: [], filter: 'all', slots: ['FR', 'FL', 'BR', 'BL'], hint: false },
  },
  progress: {}, preferred: {}, custom: {}, solves: [], videos: [], cubes: [], learn: { stars: {}, moves: {} },
});

const PREFIX = 'cube.';
const disk: Pick<Storage, 'getItem' | 'setItem'> | null = typeof localStorage === 'undefined' ? null : localStorage;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const goodLearn = (v: unknown): v is Data['learn'] => isObject(v) && isObject(v.stars) && isObject(v.moves)
  && Object.values(v.stars).every((s) => s === 1 || s === 2 || s === 3)
  && Object.values(v.moves).every((m) => Array.isArray(m) && m.length === 2 && m.every((x) => Number.isInteger(x) && x >= 0));

function load(): Data {
  const d = defaults();
  for (const k of Object.keys(d) as (keyof Data)[]) {
    try {
      const raw = disk?.getItem(PREFIX + k);
      if (!raw) continue;
      const v = JSON.parse(raw);
      if (k === 'settings') {
        d.settings = { ...d.settings, ...v, palette: { ...d.settings.palette, ...v.palette }, practice: { ...d.settings.practice, ...v.practice } };
      } else if (k === 'learn') {
        if (goodLearn(v)) d.learn = v;
      } else (d as Record<string, unknown>)[k] = v;
    } catch { /* donnée illisible : on repart de la valeur par défaut */ }
  }
  return d;
}

let data = load();
const listeners = new Set<() => void>();
export const get = () => data;

/** Les écritures ont-elles échoué (stockage plein ou bloqué) ? */
export let storageFailed = false;

function save(next: Data) {
  const old = data;
  data = next;
  for (const k of Object.keys(next) as (keyof Data)[]) {
    if (old[k] === next[k]) continue;
    try { disk?.setItem(PREFIX + k, JSON.stringify(next[k])); } catch { storageFailed = true; }
  }
  listeners.forEach((f) => f());
}

export const update = (fn: (d: Data) => Partial<Data>) => save({ ...data, ...fn(data) });
export const setSettings = (patch: Partial<Data['settings']>) => update((d) => ({ settings: { ...d.settings, ...patch } }));

export function useStore<T>(select: (d: Data) => T): T {
  const [value, setValue] = useState(() => select(data));
  useEffect(() => {
    const check = () => setValue(() => select(data));
    check();
    listeners.add(check);
    return () => void listeners.delete(check);
  }, []);
  return value;
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export const exportBackup = () => JSON.stringify({ app: 'cube', version: 1, date: new Date().toISOString(), data });

/** Remplace les données par une sauvegarde. En cas d'erreur, rien n'est modifié. */
export function importBackup(json: string): { ok: boolean; error?: string } {
  let raw: unknown;
  try { raw = JSON.parse(json); } catch { return { ok: false, error: 'Ce fichier est abîmé ou n’est pas une sauvegarde.' }; }
  if (!isObject(raw) || raw.app !== 'cube' || !isObject(raw.data)) return { ok: false, error: 'Ce fichier n’est pas une sauvegarde de cette app.' };
  const d = raw.data as Partial<Data>, base = defaults();
  const good =
    isObject(d.settings) && isObject(d.progress) && isObject(d.preferred) && isObject(d.custom)
    && Array.isArray(d.solves) && Array.isArray(d.videos) && Array.isArray(d.cubes)
    && Object.values(d.progress).every((v) => v === 'learning' || v === 'learned')
    && Object.values(d.preferred).every((v) => typeof v === 'string')
    && Object.values(d.custom).every((v) => Array.isArray(v) && v.every((a) => isObject(a) && typeof a.alg === 'string'))
    && d.solves.every((s) => isObject(s) && typeof s.k === 'string' && Number.isFinite(s.t) && [0, 2, -1].includes(s.p) && Number.isFinite(s.d))
    && d.cubes.every((c) => isObject(c) && typeof c.state === 'string' && c.state.length === 6 * c.n * c.n)
    && (d.learn === undefined || goodLearn(d.learn));
  if (!good) return { ok: false, error: 'Cette sauvegarde est incomplète ou abîmée.' };
  const s = d.settings!;
  save({
    ...base, ...(d as Data),
    settings: { ...base.settings, ...s, palette: { ...base.settings.palette, ...s.palette }, practice: { ...base.settings.practice, ...s.practice } },
  });
  return { ok: true };
}

export const resetAll = () => save(defaults());
